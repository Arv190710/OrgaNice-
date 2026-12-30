'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckSquare,
  Download,
  FileArchive,
  FileText,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { MeetingMinutesRecord, NotulaActionItem } from '@/lib/notula';
import type { AccountOrganization } from '@/lib/organizations';
import type { VisibleEvent } from '@/lib/events';

const control =
  'mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white';

export function NotulaWorkspace({
  organizations,
  events,
  initialMinutes,
  geminiConfigured,
}: {
  organizations: AccountOrganization[];
  events: VisibleEvent[];
  initialMinutes: MeetingMinutesRecord[];
  geminiConfigured: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [minutesId, setMinutesId] = useState<string | undefined>(undefined);
  const [revision, setRevision] = useState<number>(0);
  const [organizationId, setOrganizationId] = useState(organizations[0]?.id || '');
  const [eventId, setEventId] = useState('');
  const [title, setTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  );
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [rawNotes, setRawNotes] = useState('');
  const [summary, setSummary] = useState('');
  const [decisions, setDecisions] = useState<string[]>([]);
  const [actionItems, setActionItems] = useState<NotulaActionItem[]>([]);
  const [generatedBy, setGeneratedBy] = useState<'GEMINI_AI' | 'TEMPLATE' | 'MANUAL'>('MANUAL');
  const [status, setStatus] = useState<'DRAFT' | 'FINAL'>('DRAFT');

  const [drafting, setDrafting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [needsFallbackOffer, setNeedsFallbackOffer] = useState(!geminiConfigured);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const orgEvents = events.filter((e) => e.organization_id === organizationId);
  const selectedOrg = organizations.find((o) => o.id === organizationId);

  function loadRecord(record: MeetingMinutesRecord) {
    setMinutesId(record.id);
    setRevision(record.revision);
    setOrganizationId(record.organizationId);
    setEventId(record.eventId || '');
    setTitle(record.title);
    setMeetingDate(record.meetingDate);
    setRawNotes(record.rawNotes);
    setSummary(record.summary);
    setDecisions(record.decisions || []);
    setActionItems(record.actionItems || []);
    setGeneratedBy(record.generatedBy);
    setStatus(record.status);
    setError('');
    setMessage(`Loaded "${record.title}" (revision ${record.revision}).`);
  }

  function resetEditor() {
    setMinutesId(undefined);
    setRevision(0);
    setEventId('');
    setTitle('');
    setRawNotes('');
    setSummary('');
    setDecisions([]);
    setActionItems([]);
    setGeneratedBy('MANUAL');
    setStatus('DRAFT');
    setError('');
    setMessage('');
  }

  async function draftWithAi(allowTemplateFallback: boolean) {
    if (drafting) return;
    setError('');
    setMessage('');

    if (title.trim().length < 2) {
      setError('Enter a meeting title before generating a draft.');
      return;
    }
    if (rawNotes.trim().length < 15) {
      setError('Enter at least 15 characters of raw meeting notes first.');
      return;
    }

    setDrafting(true);
    try {
      const response = await fetch('/api/notula/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          meetingDate,
          organizationName: selectedOrg?.name || '',
          rawNotes,
          language,
          allowTemplateFallback,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.error?.code === 'AI_NOT_CONFIGURED') {
          setNeedsFallbackOffer(true);
        }
        setError(result.error?.message || 'Could not draft meeting minutes.');
        return;
      }
      setSummary(result.draft.summary || '');
      setDecisions(result.draft.decisions || []);
      setActionItems(result.draft.actionItems || []);
      setGeneratedBy(result.draft.generatedBy);
      setMessage(
        result.draft.generatedBy === 'GEMINI_AI'
          ? `Draft generated with Gemini (${result.draft.modelName}). Review and edit before saving.`
          : 'Structured template draft generated from your raw notes. Review before saving.'
      );
    } catch {
      setError('Notula drafting service is unavailable right now.');
    } finally {
      setDrafting(false);
    }
  }

  async function saveMinutes(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setError('');
    setMessage('');

    if (!organizationId) {
      setError('Select an organization.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/notula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId,
          ...(minutesId ? { minutesId } : {}),
          expectedRevision: revision,
          document: {
            eventId: eventId || null,
            title,
            meetingDate,
            rawNotes,
            summary,
            decisions: decisions.map((d) => d.trim()).filter(Boolean),
            actionItems: actionItems.filter((a) => a.task.trim().length > 0),
            generatedBy,
            status,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.minutes?.id) {
        setError(result.error?.message || 'Meeting minutes could not be saved.');
        return;
      }
      setMinutesId(result.minutes.id);
      setRevision(result.minutes.revision);
      setMessage('Meeting minutes saved.');
      startTransition(() => router.refresh());
    } catch {
      setError('Unable to reach meeting minutes service.');
    } finally {
      setSaving(false);
    }
  }

  function buildMarkdownDocument(): string {
    const lines = [
      `# ${title || 'Notula Rapat'}`,
      ``,
      `- **Organization**: ${selectedOrg?.name || '-'}`,
      `- **Date**: ${meetingDate}`,
      `- **Status**: ${status}`,
      `- **Draft Source**: ${generatedBy}`,
      ``,
      `## Ringkasan / Summary`,
      summary,
      ``,
      `## Keputusan / Decisions`,
      ...(decisions.length > 0 ? decisions.map((d) => `- ${d}`) : ['- (No decisions recorded)']),
      ``,
      `## Tindak Lanjut / Action Items`,
      ...(actionItems.length > 0
        ? actionItems.map((a) => `- [ ] ${a.task} (PIC: ${a.owner || 'Unassigned'}, Due: ${a.dueDate || 'TBD'})`)
        : ['- (No action items recorded)']),
      ``,
    ];
    return lines.join('\n');
  }

  function downloadMarkdown() {
    const content = buildMarkdownDocument();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `notula-${(title || 'meeting').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function publishToArchive() {
    if (archiving || !organizationId || !summary.trim()) return;
    setArchiving(true);
    setError('');
    setMessage('');
    try {
      const md = buildMarkdownDocument();
      const file = new File([md], `notula-${meetingDate}.md`, { type: 'text/markdown' });
      const body = new FormData();
      body.set('organizationId', organizationId);
      if (eventId) body.set('eventId', eventId);
      body.set('title', `Notula: ${title || 'Meeting Minutes'}`.slice(0, 150));
      body.set('description', summary.slice(0, 400));
      body.set('docCategory', 'MINUTES');
      body.set('visibility', 'ORG_MEMBERS');
      body.set('file', file);

      const response = await fetch('/api/archives', { method: 'POST', body });
      const result = await response.json();
      if (!response.ok || !result.document?.id) {
        setError(result.error?.message || 'Could not save Notula to archive.');
        return;
      }
      setMessage('Notula saved to Document Archive under Meeting Minutes.');
      startTransition(() => router.refresh());
    } catch {
      setError('Archive service is unavailable right now.');
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Main Notula Editor */}
      <form
        onSubmit={saveMinutes}
        aria-label="Meeting minutes editor"
        className="space-y-5 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF2EE] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F1F18]">
              {minutesId ? 'Edit Meeting Minutes' : 'New AI Meeting Minutes (Notula)'}
            </h2>
            <p className="text-xs text-[#475B50]">
              {geminiConfigured
                ? 'Gemini AI is enabled on this server to structure raw meeting notes.'
                : 'GEMINI_API_KEY is currently a placeholder. Set a live key in .env / Vercel or use the structured template helper.'}
            </p>
          </div>
          {minutesId && (
            <button
              type="button"
              onClick={resetEditor}
              className="min-h-10 rounded-lg border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              Start new Notula
            </button>
          )}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#475B50]">
            Organization
            <select
              value={organizationId}
              disabled={Boolean(minutesId)}
              onChange={(e) => {
                setOrganizationId(e.target.value);
                setEventId('');
              }}
              className={control}
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-[#475B50]">
            Related event (optional)
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className={control}
            >
              <option value="">General organization meeting</option>
              {orgEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-[#475B50]">
            Meeting title
            <input
              type="text"
              required
              minLength={2}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Rapat Koordinasi Panitia Pekan Kreatif"
              className={control}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-[#475B50]">
              Meeting date
              <input
                type="date"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className={control}
              />
            </label>

            <label className="block text-xs font-semibold text-[#475B50]">
              Draft language
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'id' | 'en')}
                className={control}
              >
                <option value="id">Indonesian</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] p-4">
          <label htmlFor="notula-raw-notes" className="block text-xs font-semibold text-[#0F1F18]">
            Raw meeting notes / transcript
          </label>
          <textarea
            id="notula-raw-notes"
            rows={5}
            maxLength={25000}
            value={rawNotes}
            onChange={(e) => setRawNotes(e.target.value)}
            placeholder="Paste rough bullet points, attendance notes, decisions (prefix with 'Keputusan:' or 'Decision:'), and action items ('Todo:' or 'PIC:')..."
            className={control}
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={drafting}
              onClick={() => void draftWithAi(false)}
              className="btn-tactile inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>{drafting ? 'Generating draft…' : 'Generate AI Draft (Gemini)'}</span>
            </button>
            {needsFallbackOffer && (
              <button
                type="button"
                disabled={drafting}
                onClick={() => void draftWithAi(true)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0] disabled:opacity-50"
              >
                <FileText className="size-3.5" aria-hidden="true" />
                <span>Use structured template fallback</span>
              </button>
            )}
          </div>
        </div>

        <label className="block text-xs font-semibold text-[#475B50]">
          Structured Summary (Ringkasan)
          <textarea
            required
            rows={5}
            maxLength={6000}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Key discussion summary..."
            className={control}
          />
        </label>

        {/* Decisions */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0F1F18]">Key Decisions (Keputusan)</span>
            <button
              type="button"
              onClick={() => setDecisions((curr) => [...curr, ''])}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add decision</span>
            </button>
          </div>
          {decisions.map((decision, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={500}
                aria-label={`Decision ${idx + 1}`}
                value={decision}
                onChange={(e) =>
                  setDecisions((curr) => curr.map((item, i) => (i === idx ? e.target.value : item)))
                }
                className="min-h-10 flex-1 rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 text-sm text-[#0F1F18]"
              />
              <button
                type="button"
                aria-label={`Remove decision ${idx + 1}`}
                onClick={() => setDecisions((curr) => curr.filter((_, i) => i !== idx))}
                className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg border border-[#DFE7E0] text-[#475B50] hover:bg-rose-50 hover:text-rose-800"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {/* Action Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1F18]">
              <CheckSquare className="size-3.5 text-[#047857]" aria-hidden="true" />
              <span>Action Items (Tindak Lanjut)</span>
            </span>
            <button
              type="button"
              onClick={() =>
                setActionItems((curr) => [...curr, { task: '', owner: 'Unassigned', dueDate: 'TBD' }])
              }
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add action item</span>
            </button>
          </div>
          {actionItems.map((item, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-3 sm:grid-cols-12">
              <input
                type="text"
                maxLength={300}
                aria-label={`Action task ${idx + 1}`}
                placeholder="Task description"
                value={item.task}
                onChange={(e) =>
                  setActionItems((curr) =>
                    curr.map((a, i) => (i === idx ? { ...a, task: e.target.value } : a))
                  )
                }
                className="min-h-10 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-sm sm:col-span-6"
              />
              <input
                type="text"
                maxLength={120}
                aria-label={`Action owner ${idx + 1}`}
                placeholder="PIC / Owner"
                value={item.owner}
                onChange={(e) =>
                  setActionItems((curr) =>
                    curr.map((a, i) => (i === idx ? { ...a, owner: e.target.value } : a))
                  )
                }
                className="min-h-10 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-sm sm:col-span-3"
              />
              <div className="flex items-center gap-1.5 sm:col-span-3">
                <input
                  type="text"
                  maxLength={40}
                  aria-label={`Action due date ${idx + 1}`}
                  placeholder="Due date"
                  value={item.dueDate}
                  onChange={(e) =>
                    setActionItems((curr) =>
                      curr.map((a, i) => (i === idx ? { ...a, dueDate: e.target.value } : a))
                    )
                  }
                  className="min-h-10 min-w-0 flex-1 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-sm"
                />
                <button
                  type="button"
                  aria-label={`Remove action item ${idx + 1}`}
                  onClick={() => setActionItems((curr) => curr.filter((_, i) => i !== idx))}
                  className="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DFE7E0] bg-white text-[#475B50] hover:bg-rose-50 hover:text-rose-800"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF2EE] pt-4">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#475B50]">
            <span>Minutes status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'FINAL')}
              className="min-h-10 rounded-lg border border-[#DFE7E0] bg-[#FAFBF8] px-3 text-xs font-semibold text-[#0F1F18]"
            >
              <option value="DRAFT">Draft</option>
              <option value="FINAL">Finalized</option>
            </select>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadMarkdown}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-4 text-xs font-semibold text-[#0F1F18] hover:bg-[#EEF5F0]"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Export .md</span>
            </button>
            <button
              type="button"
              disabled={archiving || !summary.trim()}
              onClick={() => void publishToArchive()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFE0D4] bg-[#EEF5F0] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#E1EDE4] disabled:opacity-50"
            >
              <FileArchive className="size-3.5" aria-hidden="true" />
              <span>{archiving ? 'Archiving…' : 'Send to Archive'}</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-tactile inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
            >
              <Save className="size-4" aria-hidden="true" />
              <span>{saving ? 'Saving…' : minutesId ? 'Update minutes' : 'Save minutes'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Saved Meeting Minutes Sidebar */}
      <aside
        aria-labelledby="saved-minutes-heading"
        className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] lg:col-span-4"
      >
        <div className="border-b border-[#EDF2EE] pb-3">
          <h2 id="saved-minutes-heading" className="text-base font-bold text-[#0F1F18]">
            Saved Organization Minutes
          </h2>
          <p className="text-xs text-[#475B50]">
            Select any draft or finalized record to review or update.
          </p>
        </div>

        {initialMinutes.length > 0 ? (
          <ul className="space-y-2.5">
            {initialMinutes.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => loadRecord(item)}
                  className={`w-full cursor-pointer rounded-xl border p-3.5 text-left transition-colors ${
                    minutesId === item.id
                      ? 'border-[#064E3B] bg-[#EEF5F0]'
                      : 'border-[#DFE7E0] bg-[#FAFBF8] hover:border-[#047857]/50 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-[#064E3B]">{item.organizationName}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[#475B50] border border-[#DFE7E0]">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#0F1F18] [overflow-wrap:anywhere]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-[#475B50]">
                    {item.meetingDate} · {item.generatedBy}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[#475B50]">
            No saved meeting minutes yet. Paste raw notes on the left to draft your first Notula.
          </p>
        )}
      </aside>
    </div>
  );
}
