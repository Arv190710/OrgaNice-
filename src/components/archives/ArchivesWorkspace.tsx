'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileText,
  Lock,
  Megaphone,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  ARCHIVE_DOC_CATEGORIES,
  archiveApprovalLabel,
  archiveDocCategoryLabels,
  type ArchiveDocCategory,
  type ArchiveDocumentItem,
} from '@/lib/archives';
import type { CommunityPost } from '@/lib/community';
import type { AccountOrganization } from '@/lib/organizations';
import type { VisibleEvent } from '@/lib/events';
import { CommunityPostCard } from '@/components/feed/CommunityPostCard';

type ArchiveTab = 'ALL' | 'ANNOUNCEMENTS' | 'DOCUMENTS';

const control =
  'mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white';

export function ArchivesWorkspace({
  signedIn,
  isPlatformAdmin,
  initialTab = 'ALL',
  announcements,
  documents,
  publishableOrganizations,
  events,
}: {
  signedIn: boolean;
  isPlatformAdmin: boolean;
  initialTab?: ArchiveTab;
  announcements: CommunityPost[];
  documents: ArchiveDocumentItem[];
  publishableOrganizations: AccountOrganization[];
  events: VisibleEvent[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<ArchiveTab>(initialTab);

  // Filter state for documents
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ArchiveDocCategory | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'APPROVED' | 'PENDING' | 'REJECTED'>('ALL');

  // Upload form state
  const [showUpload, setShowUpload] = useState(false);
  const [orgId, setOrgId] = useState(publishableOrganizations[0]?.id || '');
  const [eventId, setEventId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [docCategory, setDocCategory] = useState<ArchiveDocCategory>('OFFICIAL');
  const [visibility, setVisibility] = useState<'ORG_MEMBERS' | 'PUBLIC'>('ORG_MEMBERS');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Review state
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const orgEvents = events.filter((e) => e.organization_id === orgId);

  const filteredDocuments = documents.filter((doc) => {
    if (categoryFilter !== 'ALL' && doc.docCategory !== categoryFilter) return false;
    if (statusFilter !== 'ALL' && doc.approvalStatus !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${doc.title} ${doc.description} ${doc.fileName} ${doc.organizationName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredAnnouncements = announcements.filter((post) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return `${post.content} ${post.authorName} ${post.organizationName || ''} ${post.tags.join(' ')}`
      .toLowerCase()
      .includes(q);
  });

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading) return;
    setError('');
    setMessage('');

    if (!orgId) {
      setError('Select an organization to archive this document.');
      return;
    }
    if (!file) {
      setError('Choose a PDF, DOCX, TXT, Markdown, or image file (max 3 MB).');
      return;
    }

    const body = new FormData();
    body.set('organizationId', orgId);
    if (eventId) body.set('eventId', eventId);
    body.set('title', title);
    body.set('description', description);
    body.set('docCategory', docCategory);
    body.set('visibility', visibility);
    body.set('file', file);

    setUploading(true);
    try {
      const response = await fetch('/api/archives', {
        method: 'POST',
        body,
      });
      const result = await response.json();
      if (!response.ok || !result.document?.id) {
        setError(result.error?.message || 'Document could not be uploaded.');
        return;
      }
      setTitle('');
      setDescription('');
      setEventId('');
      setFile(null);
      setShowUpload(false);
      setMessage(
        result.document.approvalStatus === 'APPROVED'
          ? 'Document uploaded and published to the archive.'
          : 'Document uploaded and queued for approval.'
      );
      startTransition(() => router.refresh());
    } catch {
      setError('Archive upload service is unavailable right now.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDecision(doc: ArchiveDocumentItem, decision: 'APPROVED' | 'REJECTED') {
    if (reviewingId) return;
    const notes = (reviewNotes[doc.id] || '').trim();
    if (!notes) {
      setError('Enter a review note before approving or rejecting this document.');
      return;
    }
    setReviewingId(doc.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/archives/${doc.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          notes,
          expectedRevision: doc.revision,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.document?.id) {
        setError(result.error?.message || 'Document decision could not be saved.');
        return;
      }
      setMessage(
        decision === 'APPROVED'
          ? `Approved "${doc.title}".`
          : `Rejected "${doc.title}".`
      );
      startTransition(() => router.refresh());
    } catch {
      setError('Document review service is unavailable right now.');
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Controls & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div
          className="inline-flex flex-wrap gap-1 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-1"
          role="group"
          aria-label="Announcements and archive sections"
        >
          {(
            [
              ['ALL', `All (${filteredAnnouncements.length + filteredDocuments.length})`],
              ['ANNOUNCEMENTS', `Announcements (${filteredAnnouncements.length})`],
              ['DOCUMENTS', `Document Archive (${filteredDocuments.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`min-h-10 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                activeTab === key ? 'bg-[#064E3B] text-white' : 'text-[#475B50] hover:text-[#0F1F18]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {signedIn && (
            <Link
              href="/feed#compose"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              <Megaphone className="size-3.5" aria-hidden="true" />
              <span>Post announcement</span>
            </Link>
          )}
          {publishableOrganizations.length > 0 && (
            <button
              type="button"
              aria-expanded={showUpload}
              onClick={() => setShowUpload((prev) => !prev)}
              className="btn-tactile inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              <Upload className="size-3.5" aria-hidden="true" />
              <span>{showUpload ? 'Close upload form' : 'Upload document'}</span>
            </button>
          )}
        </div>
      </div>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          {error}
        </p>
      )}

      {/* Upload Form */}
      {showUpload && publishableOrganizations.length > 0 && (
        <form
          onSubmit={handleUpload}
          aria-labelledby="upload-archive-heading"
          className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6 space-y-4"
        >
          <div>
            <h2 id="upload-archive-heading" className="text-lg font-bold text-[#0F1F18]">
              Upload Document to Archive
            </h2>
            <p className="mt-1 text-xs text-[#475B50]">
              {isPlatformAdmin
                ? 'Platform administrator uploads are approved immediately.'
                : 'Uploaded documents enter Pending Review until approved by a Platform Administrator (or Organization Owner for member-only documents).'}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#475B50]">
              Organization
              <select
                value={orgId}
                onChange={(e) => {
                  setOrgId(e.target.value);
                  setEventId('');
                }}
                className={control}
              >
                {publishableOrganizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[#475B50]">
              Linked event (optional)
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className={control}
              >
                <option value="">Organization-wide document</option>
                {orgEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[#475B50]">
              Document title
              <input
                type="text"
                required
                minLength={2}
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. SK Kepengurusan 2026 / Event Proposal"
                className={control}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#475B50]">
                Category
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as ArchiveDocCategory)}
                  className={control}
                >
                  {ARCHIVE_DOC_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {archiveDocCategoryLabels[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-[#475B50]">
                Visibility
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'ORG_MEMBERS' | 'PUBLIC')}
                  className={control}
                >
                  <option value="ORG_MEMBERS">Org members</option>
                  <option value="PUBLIC">Public</option>
                </select>
              </label>
            </div>
          </div>

          <label className="block text-xs font-semibold text-[#475B50]">
            Summary / Notes (optional)
            <textarea
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief explanation of this document or announcement context..."
              className={control}
            />
          </label>

          <label className="block text-xs font-semibold text-[#475B50]">
            Document file (PDF, DOCX, TXT, Markdown, PNG, JPEG, WebP up to 3 MB)
            <input
              type="file"
              required
              accept=".pdf,.docx,.txt,.md,.markdown,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="mt-1 block w-full rounded-xl border border-dashed border-[#DFE7E0] bg-[#FAFBF8] px-3 py-3 text-sm text-[#0F1F18]"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={uploading}
              className="btn-tactile min-h-11 cursor-pointer rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
            >
              {uploading ? 'Uploading…' : 'Submit to archive'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4 sm:grid-cols-12">
        <div className="flex min-h-11 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 sm:col-span-6">
          <Search className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
          <label htmlFor="archive-search-input" className="sr-only">
            Search announcements and documents
          </label>
          <input
            id="archive-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search announcements, document titles, filenames..."
            className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] focus:outline-none"
          />
        </div>

        <label className="block sm:col-span-3">
          <span className="sr-only">Filter document category</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ArchiveDocCategory | 'ALL')}
            className="min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-sm text-[#0F1F18]"
          >
            <option value="ALL">All categories</option>
            {ARCHIVE_DOC_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {archiveDocCategoryLabels[cat]}
              </option>
            ))}
          </select>
        </label>

        <label className="block sm:col-span-3">
          <span className="sr-only">Filter approval status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-sm text-[#0F1F18]"
          >
            <option value="ALL">All statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Pending review</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
      </div>

      {/* Section 1: Announcements */}
      {(activeTab === 'ALL' || activeTab === 'ANNOUNCEMENTS') && (
        <section aria-labelledby="announcements-section-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="announcements-section-heading" className="inline-flex items-center gap-2 text-lg font-bold text-[#0F1F18]">
                <Megaphone className="size-4 text-[#047857]" aria-hidden="true" />
                <span>Official Announcements (Pengumuman)</span>
              </h2>
              <p className="text-xs text-[#475B50]">
                Important updates published by organizations and event committees.
              </p>
            </div>
            <Link href="/feed" className="text-xs font-semibold text-[#064E3B] hover:underline">
              Open community feed
            </Link>
          </div>

          {filteredAnnouncements.length > 0 ? (
            <div className="space-y-4">
              {filteredAnnouncements.map((post) => (
                <CommunityPostCard key={post.id} post={post} signedIn={signedIn} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#DFE7E0] bg-white p-6 text-sm text-[#475B50]">
              No announcements match your search.
            </div>
          )}
        </section>
      )}

      {/* Section 2: Document Archive */}
      {(activeTab === 'ALL' || activeTab === 'DOCUMENTS') && (
        <section aria-labelledby="documents-archive-heading" className="space-y-4">
          <div>
            <h2 id="documents-archive-heading" className="inline-flex items-center gap-2 text-lg font-bold text-[#0F1F18]">
              <FileArchive className="size-4 text-[#047857]" aria-hidden="true" />
              <span>Document Archive (Arsip Dokumen)</span>
            </h2>
            <p className="text-xs text-[#475B50]">
              Verified PDFs, meeting minutes, proposals, official letters, and participant guides.
            </p>
          </div>

          {filteredDocuments.length > 0 ? (
            <ul className="space-y-3" aria-label="Archive documents">
              {filteredDocuments.map((doc) => {
                const isPending = doc.approvalStatus === 'PENDING';
                const busy = reviewingId === doc.id;
                return (
                  <li
                    key={doc.id}
                    className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#064E3B]">
                            <FileText className="size-3" aria-hidden="true" />
                            <span>{archiveDocCategoryLabels[doc.docCategory] || doc.docCategory}</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                              doc.approvalStatus === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                : doc.approvalStatus === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-900 border border-rose-200'
                                  : 'bg-amber-50 text-amber-950 border border-amber-200'
                            }`}
                          >
                            {archiveApprovalLabel(doc.approvalStatus)}
                          </span>
                          {doc.visibility === 'ORG_MEMBERS' && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#DFE7E0] bg-[#F9FAF8] px-2 py-0.5 text-[11px] font-medium text-[#475B50]">
                              <Lock className="size-3" aria-hidden="true" />
                              <span>Members only</span>
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-[#0F1F18] [overflow-wrap:anywhere]">
                          {doc.title}
                        </h3>
                        <p className="text-xs font-medium text-[#475B50]">
                          <Link href={`/org/${doc.organizationSlug}`} className="text-[#064E3B] hover:underline">
                            {doc.organizationName}
                          </Link>
                          {doc.eventTitle && doc.eventId ? (
                            <>
                              {' · '}
                              <Link href={`/events/${doc.eventId}`} className="hover:underline">
                                {doc.eventTitle}
                              </Link>
                            </>
                          ) : null}
                          {' · '}
                          Uploaded by {doc.uploadedByName} · {doc.fileName} (
                          {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB)
                        </p>
                      </div>

                      <a
                        href={`/api/archives/${doc.id}/download`}
                        className="btn-tactile inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[#CFE0D4] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </a>
                    </div>

                    {doc.description && (
                      <p className="text-sm leading-relaxed text-[#475B50] [overflow-wrap:anywhere]">
                        {doc.description}
                      </p>
                    )}

                    {doc.reviewerNotes && (
                      <p className="rounded-lg border border-[#EDF2EE] bg-[#F9FAF8] px-3 py-2 text-xs text-[#475B50]">
                        <strong className="text-[#0F1F18]">Review note:</strong> {doc.reviewerNotes}
                      </p>
                    )}

                    {isPending && doc.canReview && (
                      <div className="space-y-3 border-t border-[#EDF2EE] pt-3">
                        <label className="block text-xs font-semibold text-[#0F1F18]">
                          Approval note
                          <input
                            type="text"
                            maxLength={1000}
                            value={reviewNotes[doc.id] || ''}
                            onChange={(e) =>
                              setReviewNotes((curr) => ({ ...curr, [doc.id]: e.target.value }))
                            }
                            placeholder="Record verification or rejection reason..."
                            className={control}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDecision(doc, 'APPROVED')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
                          >
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            <span>Approve document</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDecision(doc, 'REJECTED')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="size-4" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-2xl border border-[#DFE7E0] bg-white p-6 text-sm text-[#475B50]">
              No documents match this filter yet.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
