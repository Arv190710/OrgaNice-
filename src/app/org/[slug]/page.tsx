import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getVisibleOrganization, listOrganizationEvents } from '@/lib/server/organizations';
import { decodeEventCursor } from '@/lib/server/events';
import { isProfileHttpUrl } from '@/lib/profiles';
import { OrganizationMembership } from '@/components/organizations/OrganizationMembership';
import { MediaImage } from '@/components/ui/MediaImage';
import { LiveEventCard } from '@/components/events/LiveEvents';
import { LiveFollowButton } from '@/components/profile/LiveFollowButton';
import { buildOrganizationJsonLd, serializeJsonLd } from '@/lib/structured-data';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ events?: string|string[] }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!getPublicSupabaseConfig()) return { title: 'Organization profile' };
  const organization = await getVisibleOrganization((await params).slug);
  if (!organization) return { title: 'Organization unavailable', robots: { index: false, follow: false } };
  const image = organization.coverUrl || organization.logoUrl;
  return { title: organization.name, description: (organization.mission || organization.description).slice(0,160), robots: { index: organization.isPublic, follow: organization.isPublic },
    openGraph: { title: organization.name, description: (organization.mission || organization.description).slice(0,160), type: 'website', ...(isProfileHttpUrl(image) ? { images: [image] } : {}) } };
}
export default async function OrganizationPage({ params, searchParams }: Props) {
  if (!getPublicSupabaseConfig()) return <p className="p-8 text-sm text-slate-600">Organizations are not configured.</p>;
  const organization = await getVisibleOrganization((await params).slug); if (!organization) notFound();
  const cursor = (await searchParams).events;
  try { if (Array.isArray(cursor)) throw new Error('Invalid'); decodeEventCursor(cursor); }
  catch { return <div className="space-y-4 p-8"><h1 className="text-xl font-bold">Invalid organization event page</h1><Link href={`/org/${organization.id}`} className="inline-flex min-h-11 items-center text-emerald-800 underline">Return to organization</Link></div>; }
  const [viewer, eventPage] = await Promise.all([getVerifiedIdentity(), listOrganizationEvents(organization.id, cursor)]);
  const follow=viewer?await viewer.client.rpc('network_organization_follow',{target_organization:organization.id}):null;
  if(follow?.error)throw new Error('Your organization follow could not be loaded. Please try again.');
  return <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">{organization.isPublic && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildOrganizationJsonLd(organization)) }} />}<Link href="/organizations" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Back to organizations</Link><article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    {organization.coverUrl ? <MediaImage src={organization.coverUrl} alt="" className="h-40 w-full object-cover sm:h-56"/> : <div className="h-24 border-b border-slate-200 bg-emerald-50"/>}
    <div className="space-y-5 p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-start gap-4"><MediaImage src={organization.logoUrl || undefined} alt="" className="size-16 shrink-0 rounded-xl border border-slate-200 object-cover"/><div className="min-w-0"><h1 className="break-words text-2xl font-bold">{organization.name}</h1><p className="mt-2 break-words text-sm text-slate-600">{organization.category}</p></div></div>{organization.canManage && <Link href={`/org/${organization.id}/manage`} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900">Manage organization</Link>}</div>
      <div className="flex flex-wrap gap-3 text-sm text-slate-700"><span>{organization.memberCount} active members</span><span>{organization.openRecruitment && organization.isPublic ? 'Recruitment open' : organization.openRecruitment ? 'Recruitment awaits public visibility' : 'Recruitment closed'}</span>{!organization.isPublic && <span>Private organization</span>}</div>
      <p className="text-sm text-slate-600">{organization.verifiedStatus === 'VERIFIED' ? 'Verified institutional representation.' : 'Institutional representation has not been verified.'} Verification does not audit finances or guarantee event quality.</p>
      {organization.institutionAffiliation && <p className="break-words text-sm text-slate-700">Institution: {organization.institutionAffiliation}</p>}
      {(['mission','vision','description'] as const).map(field => organization[field] ? <section key={field} className="space-y-2"><h2 className="text-lg font-bold">{field[0].toUpperCase()+field.slice(1)}</h2><p className="max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-slate-700">{organization[field]}</p></section> : null)}
      {isProfileHttpUrl(organization.websiteUrl) && <a href={organization.websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Visit organization website</a>}
    </div>
  </article>{viewer&&<section aria-label="Organization updates" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">Follow this organization</h2><p className="text-sm text-slate-600">Keep this organization in your private followed list. Following is separate from membership.</p><LiveFollowButton targetId={organization.id} kind="ORGANIZATION" following={Boolean(follow?.data)}/></section>}<OrganizationMembership key={`${organization.id}:${viewer?.userId || 'anonymous'}`} organization={organization} signedIn={Boolean(viewer)}/>
    <section aria-labelledby="organization-events-heading" className="space-y-4"><h2 id="organization-events-heading" className="text-xl font-bold">Events and history</h2>{eventPage.events.length ? <div className="grid gap-4 sm:grid-cols-2">{eventPage.events.map(event => <LiveEventCard key={event.id} event={event}/>)}</div> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No events to show yet. <Link href="/events" className="font-semibold text-emerald-800 underline">Explore events.</Link></p>}{eventPage.nextCursor && <Link href={`/org/${organization.id}?events=${encodeURIComponent(eventPage.nextCursor)}`} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-emerald-900">Next organization events</Link>}</section>
  </div>;
}
