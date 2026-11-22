import Link from 'next/link';
import { MediaImage } from '@/components/ui/MediaImage';
import { isPublicJournalUrl,type VisibleJournal } from '@/lib/journals';

export function JournalArticle({journal:source,preview=false}:{journal:VisibleJournal;preview?:boolean}) {
  // Preview can contain unfinished inputs; only safe public URLs become links
  // or image requests, just as in the validated saved document.
  const journal = {...source,coverUrl:isPublicJournalUrl(source.coverUrl)?source.coverUrl:'',
    galleryUrls:source.galleryUrls.filter(isPublicJournalUrl),
    sponsors:source.sponsors.map(sponsor=>({...sponsor,
      logo:sponsor.logo&&isPublicJournalUrl(sponsor.logo)?sponsor.logo:undefined,
      websiteUrl:sponsor.websiteUrl&&isPublicJournalUrl(sponsor.websiteUrl)?sponsor.websiteUrl:undefined,
    })),
  };
  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs [overflow-wrap:anywhere]">
    {isPublicJournalUrl(journal.coverUrl) && <MediaImage src={journal.coverUrl} fallbackSrc="/images/event-unavailable.svg" alt="" className="aspect-[16/7] w-full bg-slate-100 object-cover"/>}
    <div className="space-y-7 p-5 sm:p-8">
      <header className="space-y-3"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">{preview?'Unsaved preview':journal.status==='PUBLISHED'?'Published retrospective':journal.status}</p>
        {preview?<h2 className="break-words text-2xl font-bold text-slate-900">{journal.title || 'Untitled journal'}</h2>:<h1 className="break-words text-2xl font-bold text-slate-900 sm:text-3xl">{journal.title}</h1>}
        <p className="text-sm font-semibold text-slate-700">{journal.organizationName}</p><p className="text-sm text-slate-600">{journal.organizerVerified?'Verified institutional representation.':'Organization representation has not been verified.'} Results are reported by the organizer; verification does not audit these claims.</p>
        {!preview && journal.publishedAt && <p className="text-xs text-slate-500">Published <time dateTime={journal.publishedAt}>{new Date(journal.publishedAt).toLocaleDateString('en-GB',{timeZone:'Asia/Jakarta'})}</time></p>}
      </header>
      <p className="whitespace-pre-wrap break-words text-lg leading-relaxed text-slate-800">{journal.summary}</p>
      <div className="whitespace-pre-wrap break-words leading-relaxed text-slate-700">{journal.content}</div>
      {journal.metrics.length>0 && <section className="space-y-3"><h2 className="text-lg font-semibold text-slate-900">Reported impact</h2><dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{journal.metrics.map((metric,index) => <div key={index} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><dt className="break-words text-sm text-slate-600">{metric.label}</dt><dd className="mt-1 break-words text-xl font-semibold text-slate-900">{metric.value}</dd>{metric.change && <dd className="mt-1 text-sm text-slate-600">{metric.change}</dd>}</div>)}</dl></section>}
      {journal.milestones.length>0 && <section className="space-y-3"><h2 className="text-lg font-semibold text-slate-900">Milestones</h2><ol className="space-y-3">{journal.milestones.map((milestone,index) => <li key={index} className="rounded-xl border border-slate-200 p-4"><h3 className="break-words font-semibold text-slate-900">{milestone.title}</h3><p className="mt-1 text-xs font-medium text-emerald-800">{milestone.achieved?'Completed':'Planned'}{milestone.date?` · ${milestone.date}`:''}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{milestone.description}</p></li>)}</ol></section>}
      {journal.galleryUrls.length>0 && <section className="space-y-3"><h2 className="text-lg font-semibold text-slate-900">Gallery</h2><div className="grid gap-3 sm:grid-cols-2">{journal.galleryUrls.map((url,index) => <MediaImage key={`${url}:${index}`} src={url} fallbackSrc="/images/event-unavailable.svg" alt={`Event gallery image ${index+1}`} loading="lazy" className="aspect-[4/3] w-full rounded-xl bg-slate-100 object-cover"/>)}</div></section>}
      {journal.sponsors.length>0 && <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Organizer acknowledgements</h2>
        <p className="text-sm text-slate-600">These acknowledgements are entered by the organizer and do not establish partner confirmation.</p>
        <ul className="grid gap-3 sm:grid-cols-2">{journal.sponsors.map((sponsor,index) => <li key={index} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-4">
          {sponsor.logo && <MediaImage src={sponsor.logo} alt="" className="size-12 shrink-0 rounded-lg object-contain"/>}
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {sponsor.websiteUrl?<a href={sponsor.websiteUrl} rel="noopener noreferrer" target="_blank" className="block min-h-11 py-2 font-semibold text-emerald-800 underline">{sponsor.name}<span className="sr-only"> (opens in a new tab)</span></a>:<p className="font-semibold text-slate-900">{sponsor.name}</p>}
            {sponsor.tier && <p className="text-xs text-slate-500">{sponsor.tier}</p>}
          </div>
        </li>)}</ul>
      </section>}
      {journal.lessonsLearned.length>0 && <section className="space-y-3"><h2 className="text-lg font-semibold text-slate-900">Lessons learned</h2><ul className="list-disc space-y-2 pl-5 text-slate-700">{journal.lessonsLearned.map((lesson,index) => <li key={index} className="whitespace-pre-wrap break-words text-sm leading-relaxed">{lesson}</li>)}</ul></section>}
      {!preview && <footer className="flex flex-wrap gap-4 border-t border-slate-200 pt-5">
        <Link href={`/events/${journal.eventId}`} className="block min-h-11 min-w-0 max-w-full py-2 font-semibold text-emerald-800 underline">Back to {journal.eventTitle}</Link>
        {journal.canManage && <Link href={`/events/${journal.eventId}/journal?journal=${journal.id}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Edit journal</Link>}
      </footer>}
    </div>
  </article>;
}
