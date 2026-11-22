import Link from 'next/link';
import {getDataMode,getPublicSupabaseConfig} from '@/lib/auth/config';
import {getVerifiedIdentity} from '@/lib/auth/identity';
import {communityFiltersSchema} from '@/lib/community';
import {decodeCommunityCursor,listCommunityPosts,getCommunityHype} from '@/lib/server/community';
import {listVisibleEvents} from '@/lib/server/events';
import {eventFiltersSchema} from '@/lib/events';
import {listAccountOrganizations,listVisibleOrganizations} from '@/lib/server/organizations';
import {organizationFiltersSchema} from '@/lib/organizations';
import {HypePreview} from '@/components/feed/HypePreview';
import {CommunityComposer} from '@/components/feed/CommunityComposer';
import {CommunityPostCard} from '@/components/feed/CommunityPostCard';
import {ContextInspector} from '@/components/layout/ContextInspector';
import DemoFeed from '@/components/feed/DemoFeed';
import type {HypeSlideItem} from '@/lib/ranking/hype';

export default async function FeedPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  if(getDataMode()==='demo')return <DemoFeed/>;
  if(!getPublicSupabaseConfig())return <p className="p-8">The live community workspace is not configured. <Link href="/login" className="underline">Sign in</Link></p>;
  const parsed=communityFiltersSchema.safeParse(await searchParams);
  try{if(!parsed.success)throw new Error('Invalid');decodeCommunityCursor(parsed.data.cursor);}catch{return <div className="p-8"><h1 className="text-2xl font-bold">Invalid feed filters</h1><Link href="/feed" className="inline-flex min-h-11 items-center text-emerald-800 underline">Reset feed filters</Link></div>;}
  if(!parsed.success)return null;
  const filters=parsed.data,identity=await getVerifiedIdentity();
  const [page,hype,eventPage,organizationPage,accountOrganizations]=await Promise.all([listCommunityPosts(filters),getCommunityHype(),listVisibleEvents(eventFiltersSchema.parse({period:'UPCOMING'})),listVisibleOrganizations(organizationFiltersSchema.parse({})),identity?listAccountOrganizations(identity.client,identity.userId):Promise.resolve([])]);
  const slides:HypeSlideItem[]=hype.map((item,index)=>({id:`hype-${item.kind.toLowerCase()}-${item.id}`,entityId:item.id,kind:item.kind,rank:index+1,title:item.title,subtitle:'',organizerOrAuthor:item.name,avatarUrl:'',imageUrl:item.image||'/images/event-unavailable.svg',isVerified:false,views:item.views,likes:item.likes,commentsCount:item.comments,sharesCount:item.shares,hypeScore:item.score,tags:item.tags,href:item.href,badgeLabel:item.kind==='EVENT'?'Event':'Campus post'}));
  const allowed=accountOrganizations.filter(org=>org.membershipStatus==='ACTIVE'&&['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(org.membershipRole));
  const href=(view:string,cursor?:string)=>`/feed?${new URLSearchParams({view,...(filters.tag?{tag:filters.tag}:{}),...(cursor?{cursor}:{})})}`;
  return <div className="mx-auto grid w-full max-w-7xl gap-5 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-0">
    <section aria-label="Campus feed" tabIndex={0} className="min-w-0 space-y-5 p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 sm:p-6 lg:min-h-0 lg:overflow-y-auto">
      <div><h1 className="text-2xl font-bold text-slate-900">Your campus community</h1><p className="mt-2 text-base text-slate-600">Updates, opportunities and recaps from your community.</p></div><HypePreview slides={slides} live/>
      {identity?<CommunityComposer key={identity.userId} viewerId={identity.userId} organizations={allowed} events={eventPage.events}/>:<Link href="/login?next=%2Ffeed%23compose" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Sign in to share an update</Link>}
      <nav aria-label="Feed views" className="flex flex-wrap gap-2">{[['FOR_YOU','For you'],['FOLLOWING','Following'],['SAVED','Saved posts']].map(([value,label])=><Link key={value} href={href(value)} aria-current={filters.view===value?'page':undefined} className={`inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-sm font-semibold ${filters.view===value?'border-emerald-800 bg-emerald-800 text-white':'border-slate-300 bg-white text-slate-700'}`}>{label}</Link>)}</nav>
      <form action="/feed" aria-label="Filter feed by topic" className="flex flex-wrap items-end gap-3"><input type="hidden" name="view" value={filters.view}/><label className="min-w-0 flex-1 text-sm font-medium">Topic tag<input name="tag" defaultValue={filters.tag} maxLength={100} placeholder="#robotics" className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"/></label><button type="submit" className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold">Filter topic</button>{filters.tag&&<Link href={`/feed?view=${filters.view}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Clear topic</Link>}</form>
      {filters.view==='FOR_YOU'&&<details className="text-sm text-slate-600"><summary className="flex min-h-11 cursor-pointer items-center font-medium">Why these posts appear</summary><p>Audience access comes first. Ranking combines your follows, saved topics/skills, freshness, recorded engagement and institutional representation, with a penalty for opened posts. Activity can change rank between pages. Following is chronological. Representation is not a quality or finance audit.</p></details>}
      {page.posts.length?page.posts.map(post=><CommunityPostCard key={post.id} post={post} signedIn={Boolean(identity)}/>):<div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-semibold">{filters.view==='FOLLOWING'?'No updates from your follows yet':filters.view==='SAVED'?'No saved posts on this page':'No matching campus updates yet'}</h2><p className="text-base text-slate-600">{filters.view==='FOLLOWING'?'Follow people or organizations from Connections, then return here.':filters.view==='SAVED'?'Save an update you can access. Saved content still follows its current audience permissions.':'Share an update or clear the topic filter to explore more.'}</p><Link href={filters.view==='FOLLOWING'?'/connections':'/feed#compose'} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">{filters.view==='FOLLOWING'?'Find your community':'Share an update'}</Link>{!identity&&<Link href="/login?next=%2Ffeed" className="ml-4 inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Sign in</Link>}</div>}
      {page.nextCursor&&<Link href={href(filters.view,page.nextCursor)} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">More posts</Link>}
    </section>
    <aside aria-label="Campus opportunities" className="space-y-6 border-[rgba(4,57,39,0.12)] px-4 pb-6 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:py-6">
      <ContextInspector mode="ranking" embedded />
      <section aria-labelledby="live-upcoming"><h2 id="live-upcoming" className="text-lg font-semibold">Upcoming events</h2><ul className="mt-3 space-y-3">{eventPage.events.filter(event=>!event.cancelled_at).slice(0,3).map(event=><li key={event.id} className="rounded-lg border border-slate-200 bg-white p-4"><Link href={`/events/${event.id}`} className="break-words font-semibold text-emerald-900">{event.title}</Link><p className="mt-2 text-sm text-slate-600">{event.event_date} · {event.organization_name}</p></li>)}</ul>{!eventPage.events.length&&<p className="mt-3 text-sm text-slate-600">No upcoming events on this discovery page.</p>}<Link href="/events" className="mt-2 inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Explore events</Link></section>
      <section aria-labelledby="live-recommended"><h2 id="live-recommended" className="text-lg font-semibold">Recommended organizations</h2><p className="mt-2 text-sm text-slate-600">Suggestions from organizations visible to you.</p><ul className="mt-3 space-y-3">{organizationPage.organizations.slice(0,3).map(org=><li key={org.id} className="rounded-lg border border-slate-200 bg-white p-4"><Link href={`/org/${org.slug}`} className="break-words font-semibold text-emerald-900">{org.name}</Link><p className="mt-2 text-sm text-slate-600">{org.category}</p></li>)}</ul>{!organizationPage.organizations.length&&<p className="mt-3 text-sm text-slate-600">The directory has no visible suggestions yet.</p>}<Link href="/organizations" className="mt-2 inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Explore organizations</Link></section>
    </aside>
  </div>;
}
