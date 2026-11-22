'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { canPublishAsOrganization } from '@/lib/relationships';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  BookOpen,
  Sparkles,
  Award,
  ExternalLink,
  Lightbulb,
  Building2,
} from 'lucide-react';

export default function DemoJournalDetail() {
  const ready = useOrganiceStore(state => state._hasHydrated);
  if (!ready) return <p role="status" className="p-8 text-sm text-slate-600">Loading journal details…</p>;
  return <JournalContent/>;
}

function JournalContent() {
  const params = useParams<{ id: string }>();
  const { journals, events, organizations, activePersona, memberships } = useOrganiceStore();
  const visibleJournals = journals.filter((item) => item.status === 'PUBLISHED' || item.author?.id === activePersona.id || canPublishAsOrganization(activePersona, memberships, item.organizationId));

  const journal =
    visibleJournals.find((j) => j.id === params.id) ||
    visibleJournals.find((j) => j.eventId === params.id);

  if (!journal) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-10 shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Retrospective Journal Not Found</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            No published retrospective journal matches ID{' '}
            <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">{params.id}</span>.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/events"
              className="px-5 py-2.5 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-xs font-semibold transition-colors"
            >
              Browse Events
            </Link>
            <Link
              href="/search?tab=Journals"
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              Search All Journals
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const event = events.find((e) => e.id === journal.eventId);
  const org = organizations.find((o) => o.id === journal.organizationId);
  const metricsList: Array<{ label: string; value: string | number; change?: string }> =
    Array.isArray(journal.metrics)
      ? journal.metrics
      : Object.entries(journal.metrics || {}).map(([label, value]) => ({
          label,
          value: String(value),
        }));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={event ? `/events/${event.id}` : '/events'}
          className="inline-flex items-center space-x-2 text-sm font-semibold text-slate-600 hover:text-emerald-950 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{event ? `Back to ${event.title}` : 'Back to Events'}</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
            {journal.status === 'PUBLISHED' ? 'Published Retrospective' : journal.status}
          </span>
          {journal.publishedAt && (
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Published {journal.publishedAt}</span>
            </span>
          )}
        </div>
      </div>

      {/* Editorial Cover & Headline */}
      <article className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {journal.coverUrl && (
          <div className="h-64 sm:h-80 w-full bg-slate-900 relative overflow-hidden">
            { }
            <MediaImage
              src={journal.coverUrl}
              alt={journal.title}
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300 mb-1">
                  Post-Event Results & Retrospective
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  {journal.title}
                </h1>
              </div>
            </div>
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-8">
          {!journal.coverUrl && <h1 className="break-words text-2xl font-bold text-slate-900">{journal.title}</h1>}
          {/* Author & Host Organization Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              {journal.author ? (
                <>
                  { }
                  <MediaImage
                    src={journal.author.avatar}
                    alt={journal.author.name}
                    className="w-11 h-11 rounded-full object-cover border border-slate-200"
                  />
                  <div>
                    <Link
                      href={`/profile/${journal.author.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-emerald-800 transition-colors"
                    >
                      {journal.author.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {journal.author.role}
                      {org ? ` · ${org.name}` : ''}
                    </p>
                  </div>
                </>
              ) : org ? (
                <div className="flex items-center gap-3">
                  { }
                  <MediaImage
                    src={org.logo}
                    alt={org.name}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900">{org.name}</p>
                    <p className="text-xs text-slate-500">Host Organization</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {org && (
                <Link
                  href={`/org/${org.slug}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>View organization</span>
                </Link>
              )}
              {event && (
                <Link
                  href={`/events/${event.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-xs font-semibold transition-colors"
                >
                  <span>View event page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Summary & Narrative */}
          <div className="space-y-4">
            <p className="text-base sm:text-lg font-medium text-slate-800 leading-relaxed">
              {journal.summary}
            </p>
            <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line space-y-3">
              {journal.content}
            </div>
          </div>

          {/* Verified Impact Metrics */}
          {metricsList.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Recorded Event Outcomes
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {metricsList.map((metric, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#F9FAF8] border border-slate-200/80"
                  >
                    <p className="text-xs text-slate-500 font-medium">{metric.label}</p>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-xl font-extrabold text-slate-900">
                        {metric.value}
                      </span>
                      {'change' in metric && metric.change && (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {metric.change}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Milestones & Lessons Learned */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {journal.milestones && journal.milestones.length > 0 && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Execution Milestones</span>
                </h3>
                <div className="space-y-3">
                  {journal.milestones.map((ms, idx) => (
                    <div key={idx} className="bg-white p-3.5 rounded-xl border border-slate-200/70">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900">{ms.title}</p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            ms.achieved
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {ms.achieved ? 'Achieved' : 'In Progress'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{ms.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {journal.lessonsLearned && journal.lessonsLearned.length > 0 && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  <span>Committee Lessons Learned</span>
                </h3>
                <ul className="space-y-2.5">
                  {journal.lessonsLearned.map((lesson, idx) => (
                    <li
                      key={idx}
                      className="bg-white p-3.5 rounded-xl border border-slate-200/70 text-xs text-slate-700 leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="w-5 h-5 rounded-full bg-amber-50 text-amber-800 font-bold text-[11px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span>{lesson}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* AI Recap Synthesis */}
          {journal.aiRecap && (
            <div className="p-5 rounded-2xl bg-emerald-950 text-white space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-bold">Executive Retrospective Summary</h3>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-900 text-emerald-200 border border-emerald-800">
                  Sample Sentiment Score: {journal.aiRecap.sentimentScore}/100
                </span>
              </div>
              <p className="text-xs text-emerald-100">Sample recap from the local demo, not a live analysis or financial audit.</p>
              <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                {journal.aiRecap.executiveSummary}
              </p>
              {journal.aiRecap.highlights.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {journal.aiRecap.highlights.map((hl, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-emerald-100 leading-relaxed"
                    >
                      {hl}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Gallery */}
          {journal.galleryUrls && journal.galleryUrls.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Documentation Gallery
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {journal.galleryUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="h-44 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                  >
                    { }
                    <MediaImage
                      src={url}
                      alt={`${journal.title} documentation ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sponsors */}
          {journal.sponsors && journal.sponsors.length > 0 && (
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Award className="w-4 h-4 text-emerald-700" />
                <span>Recognized Event Partners & Sponsors</span>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                {journal.sponsors.map((sp, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
                  >
                    {sp.logo && (
                       
                      <MediaImage
                        src={sp.logo}
                        alt={sp.name}
                        className="w-4 h-4 rounded-full object-cover"
                      />
                    )}
                    <span>{sp.name}</span>
                    {sp.tier && (
                      <span className="text-[10px] font-bold uppercase text-emerald-700">
                        {sp.tier}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
