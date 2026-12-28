'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Eye, Flame, Heart, Pause, Play, Users } from 'lucide-react';
import { MediaImage } from '@/components/ui/MediaImage';
import type { HypeSlideItem } from '@/lib/ranking/hype';
import { useI18n } from '@/lib/i18n';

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
  const { t } = useI18n();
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
  const renderSlide = (slide: HypeSlideItem, exiting = false) => (<article key={`${slide.id}:${exiting ? 'out' : 'in'}`} inert={exiting} aria-hidden={exiting || undefined} data-highlight-id={slide.id} role="group" aria-roledescription="slide" aria-label={`${slide.rank} ${t('feed.hype.of')} ${slides.length}`} data-direction={direction} onAnimationEnd={event => { if (!exiting && event.target === event.currentTarget) setPreviousId(null); }} className={`hype-slide grid min-w-0 gap-4 py-3 ${slide.imageUrl ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,0.42fr)] sm:items-center' : ''} ${exiting ? 'hype-slide-exit pointer-events-none absolute inset-0' : previousId ? 'hype-slide-enter relative' : 'relative'}`}>
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold"><span className="rounded-full bg-[#EEF5F0] px-2.5 py-0.5 text-[#064E3B]">#{slide.rank} · {slide.hypeScore.toLocaleString()} {t('feed.hype.hypeUnit')}</span><span className="text-[#475B50]">{slide.badgeLabel}</span></div>
            <h3 className="line-clamp-2 break-words text-base font-bold leading-snug text-[#0F1F18] sm:text-lg">{slide.title}</h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475B50]">
              <span className="font-semibold text-[#0F1F18]">{slide.organizerOrAuthor}</span>
              <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" aria-hidden="true"/>{slide.views.toLocaleString()} {t('feed.hype.recordedViews')}</span>
              <span className="inline-flex items-center gap-1">{slide.kind === 'EVENT' ? <Users className="h-3.5 w-3.5" aria-hidden="true"/> : <Heart className="h-3.5 w-3.5" aria-hidden="true"/>}{slide.likes.toLocaleString()} {slide.kind === 'EVENT' ? t('feed.hype.registrations') : t('feed.hype.likes')}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap gap-1">{slide.tags.map(tag => onSelectTag ? <button key={tag} type="button" onClick={() => onSelectTag(tag)} className="min-h-10 max-w-full break-all rounded-full px-2.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]">#{tag}</button> : <Link key={tag} href={`/feed?tag=${encodeURIComponent(tag)}`} className="inline-flex min-h-10 max-w-full items-center break-all rounded-full px-2.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]">#{tag}</Link>)}</div>
              <a href={slide.href} className="btn-tactile inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#064E3B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#043927]">{slide.kind === 'EVENT' ? t('feed.hype.viewEvent') : t('feed.hype.viewPost')}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true"/></a>
            </div>
          </div>
          {slide.imageUrl && (
            <a href={slide.href} tabIndex={-1} aria-hidden="true" className="hidden aspect-[4/3] overflow-hidden rounded-xl border border-[#DFE7E0] bg-[#EEF5F0] sm:block"><MediaImage src={slide.imageUrl} alt="" className="h-full w-full object-cover"/></a>
          )}
        </article>);

  return <section ref={section} aria-label={t('feed.hype.carouselAria')} aria-roledescription="carousel"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setPlaying(false)}
    onKeyDown={event => {
      if (slides.length < 2) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}
    className={`hype-dashboard editorial-surface min-w-0 rounded-2xl ${compact ? 'p-4' : 'p-4 sm:p-5'}`}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div><h2 className="flex items-center gap-2 text-base font-bold text-[#0F1F18]"><Flame className="h-5 w-5 text-amber-700" aria-hidden="true"/>{t('feed.hype.heading')}</h2>
        <p className="mt-1 text-xs text-[#475B50]">{slides.length > 0 ? `${t('feed.hype.topPrefix')} ${Math.min(5, slides.length)} ${t('feed.hype.topSuffix')}` : t('feed.hype.featuredActivity')}</p></div>
      {current && <div className="flex items-center gap-1">
        <button type="button" aria-label={playing && !reduce ? t('feed.hype.pauseHighlights') : t('feed.hype.playHighlights')} disabled={reduce || slides.length < 2} title={reduce ? t('feed.hype.reducedMotionTitle') : undefined} onPointerDown={() => { pointerIntent.current = !playing; }} onClick={event => setPlaying(event.detail ? pointerIntent.current : !playing)} className="order-first flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40">{playing && !reduce ? <Pause className="h-4 w-4"/> : <Play className="h-4 w-4"/>}</button>
        <button type="button" aria-label={t('feed.hype.prevSlide')} aria-controls={panelId} disabled={slides.length < 2} onClick={() => move(-1)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ArrowLeft className="h-4 w-4"/></button>
        <button type="button" aria-label={t('feed.hype.nextSlide')} aria-controls={panelId} disabled={slides.length < 2} onClick={() => move(1)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ArrowRight className="h-4 w-4"/></button>
      </div>}
    </div>
    {!ready ? <p role="status" className="py-6 text-sm text-slate-600">{t('feed.hype.loading')}</p> : !current ? <p className="py-6 text-sm text-slate-600">{t('feed.hype.empty')} <Link href="/feed#compose" className="font-semibold text-emerald-800 underline">{t('feed.hype.shareUpdate')}</Link></p> : <>
      <div id={panelId} aria-live={playing && !reduce ? 'off' : 'polite'} aria-atomic="true" className="relative isolate overflow-hidden">
        {outgoing && !reduce && renderSlide(outgoing, true)}
        {renderSlide(current)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-600">{t('feed.hype.highlightLabel')} {index + 1} {t('feed.hype.of')} {slides.length} · {playing && !reduce ? t('feed.hype.autoAdvance') : t('feed.hype.paused')}</p>
        <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline underline-offset-4">{t('feed.hype.exploreEvents')}</Link>
      </div>
    </>}
    <details className="mt-2 text-xs text-slate-600"><summary className="flex min-h-11 cursor-pointer items-center font-medium">{t('feed.hype.howRanked')}</summary><p className="max-w-prose pb-2 leading-relaxed">{t('feed.hype.howRankedDesc')}</p></details>
  </section>;
}
