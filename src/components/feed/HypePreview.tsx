'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Eye, Flame, Heart, Pause, Play, Users } from 'lucide-react';
import { MediaImage } from '@/components/ui/MediaImage';
import type { HypeSlideItem } from '@/lib/ranking/hype';

const motionQuery = '(prefers-reduced-motion: reduce)';
function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}
const reducedMotion = () => window.matchMedia(motionQuery).matches;
const previewDuration = 4000;
function subscribeVisibility(callback: () => void) { document.addEventListener('visibilitychange', callback); return () => document.removeEventListener('visibilitychange', callback); }
const pageVisible = () => document.visibilityState === 'visible';

export function HypePreview({slides,ready=true,onSelectTag,compact=false,live=false}:{slides:HypeSlideItem[];ready?:boolean;onSelectTag?:(tag:string)=>void;compact?:boolean;live?:boolean}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true);
  const [previousId, setPreviousId] = useState<string | null>(null);
  const [direction, setDirection] = useState<'next' | 'previous'>('next');
  const [inView, setInView] = useState(true);
  const section = useRef<HTMLElement>(null);
  const pointerIntent = useRef(false);
  const visible = useSyncExternalStore(subscribeVisibility, pageVisible, () => true);
  const [hovered, setHovered] = useState(false);
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  const panelId = useId();
  const index = Math.max(0, slides.findIndex(slide => slide.id === selectedId));
  const current = slides[index];

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.1 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!ready || !playing || hovered || reduce || !visible || !inView || slides.length < 2) return;
    const timer = window.setTimeout(() => {
      setPreviousId(slides[index].id);
      setDirection('next');
      setSelectedId(slides[(index + 1) % slides.length].id);
    }, previewDuration);
    return () => window.clearTimeout(timer);
  }, [ready, playing, hovered, reduce, visible, inView, slides, index]);

  const move = (offset: number) => {
    if (!current || slides.length < 2) return;
    setPlaying(false);
    setPreviousId(current.id);
    setDirection(offset > 0 ? 'next' : 'previous');
    setSelectedId(slides[(index + offset + slides.length) % slides.length].id);
  };
  const outgoing = slides.find(slide => slide.id === previousId && slide.id !== current?.id);
  const renderSlide = (slide: HypeSlideItem, exiting = false) => (<article key={`${slide.id}:${exiting ? 'out' : 'in'}`} inert={exiting} aria-hidden={exiting || undefined} data-highlight-id={slide.id} role="group" aria-roledescription="slide" aria-label={`${slide.rank} of ${slides.length}`} data-direction={direction} onAnimationEnd={event => { if (!exiting && event.target === event.currentTarget) setPreviousId(null); }} className={`hype-slide grid min-w-0 gap-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.44fr)] sm:items-center ${exiting ? 'hype-slide-exit pointer-events-none absolute inset-0' : previousId ? 'hype-slide-enter relative' : 'relative'}`}>
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold"><span className="text-amber-800">#{slide.rank} · {slide.hypeScore.toLocaleString()} hype</span><span className="text-slate-600">{slide.badgeLabel}</span></div>
            <h3 className="line-clamp-2 min-h-[3.5rem] break-words text-lg font-bold leading-7 text-slate-900">{slide.title}</h3>
            <p className="truncate text-sm text-slate-600">{slide.organizerOrAuthor}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1"><Eye className="h-4 w-4" aria-hidden="true"/>{slide.views.toLocaleString()} recorded views</span>
              <span className="inline-flex items-center gap-1">{slide.kind === 'EVENT' ? <Users className="h-4 w-4" aria-hidden="true"/> : <Heart className="h-4 w-4" aria-hidden="true"/>}{slide.likes.toLocaleString()} {slide.kind === 'EVENT' ? 'registrations' : 'likes'}</span>
            </div>
            <div className="flex flex-wrap gap-1">{slide.tags.map(tag => onSelectTag ? <button key={tag} type="button" onClick={() => onSelectTag(tag)} className="min-h-11 max-w-full break-all rounded-lg px-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">#{tag}</button> : <Link key={tag} href={live?`/feed?tag=${encodeURIComponent(tag)}`:`/tags/${encodeURIComponent(tag)}`} className="inline-flex min-h-11 max-w-full items-center break-all rounded-lg px-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">#{tag}</Link>)}</div>
            <a href={slide.href} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900">{slide.kind === 'EVENT' ? 'View event' : 'View post'}<ArrowRight className="h-4 w-4" aria-hidden="true"/></a>
          </div>
          <a href={slide.href} tabIndex={-1} aria-hidden="true" className="hidden aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 sm:block"><MediaImage src={slide.imageUrl} alt="" className="h-full w-full object-cover"/></a>
        </article>);

  return <section ref={section} aria-label="Campus hype highlights" aria-roledescription="carousel"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setPlaying(false)}
    onKeyDown={event => {
      if (slides.length < 2) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}
    className={`hype-dashboard min-w-0 rounded-2xl border border-slate-200 bg-white ${compact ? 'p-4' : 'p-4 sm:p-5'}`}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div><h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Flame className="h-5 w-5 text-amber-700" aria-hidden="true"/>Campus in focus</h2>
        <p className="mt-1 text-xs text-slate-600">Top {Math.min(5, slides.length)} by hype · {live?'Recorded campus activity':'Sample campus activity'}</p></div>
      {current && <div className="flex items-center gap-1">
        <button type="button" aria-label={playing && !reduce ? 'Pause highlights' : 'Play highlights'} disabled={reduce || slides.length < 2} title={reduce ? 'Automatic rotation is disabled by your reduced motion preference.' : undefined} onPointerDown={() => { pointerIntent.current = !playing; }} onClick={event => setPlaying(event.detail ? pointerIntent.current : !playing)} className="order-first flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40">{playing && !reduce ? <Pause className="h-4 w-4"/> : <Play className="h-4 w-4"/>}</button>
        <button type="button" aria-label="Previous hype slide" aria-controls={panelId} disabled={slides.length < 2} onClick={() => move(-1)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ArrowLeft className="h-4 w-4"/></button>
        <button type="button" aria-label="Next hype slide" aria-controls={panelId} disabled={slides.length < 2} onClick={() => move(1)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ArrowRight className="h-4 w-4"/></button>
      </div>}
    </div>
    {!ready ? <p role="status" className="py-6 text-sm text-slate-600">Loading campus highlights…</p> : !current ? <p className="py-6 text-sm text-slate-600">No public highlights yet. <Link href="/feed#compose" className="font-semibold text-emerald-800 underline">Share a campus update.</Link></p> : <>
      <div id={panelId} aria-live={playing && !reduce ? 'off' : 'polite'} aria-atomic="true" className="relative isolate overflow-hidden">
        {outgoing && !reduce && renderSlide(outgoing, true)}
        {renderSlide(current)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-600">Highlight {index + 1} of {slides.length} · {playing && !reduce ? 'Advances every 4 seconds' : 'Rotation paused'}</p>
        <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline underline-offset-4">Explore events</Link>
      </div>
    </>}
    <details className="mt-2 text-xs text-slate-600"><summary className="flex min-h-11 cursor-pointer items-center font-medium">How hype is ranked</summary><p className="max-w-prose pb-2 leading-relaxed">Posts: recorded views + 5 × likes + 8 × comments + 10 × shares. Events: recorded views + 5 × registrations. Missing counts start at zero. {live?'Views and shares count once per signed-in account. Event likes are registrations. Counts use recorded interactions; anonymous views are not counted.':'Opening an item records one view per person in this tab session. This demo uses browser-local activity; these are not live platform analytics.'}</p></details>
  </section>;
}
