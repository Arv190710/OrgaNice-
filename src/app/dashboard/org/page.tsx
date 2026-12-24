import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { listAccountOrganizations } from '@/lib/server/organizations';

export const dynamic = 'force-dynamic';
export const metadata:Metadata={title:'Organization workspaces',robots:{index:false,follow:false}};
export default async function OrganizationDashboard({searchParams}:{searchParams:Promise<{organization?:string|string[]}>}) {
  const identity=await getVerifiedIdentity();if(!identity)redirect('/login?next=%2Fdashboard%2Forg');
  const organizations=(await listAccountOrganizations(identity.client,identity.userId)).filter(organization=>organization.membershipStatus==='ACTIVE'&&(organization.permissions?.manageMembersAndRoles||organization.permissions?.editOrganization||['ORG_OWNER','ORG_ADMIN'].includes(organization.membershipRole)));
  const selected=(await searchParams).organization;
  if(selected){if(typeof selected!=='string'||!organizations.some(organization=>organization.id===selected))notFound();redirect(`/org/${selected}/manage`);}
  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6"><h1 className="text-2xl font-bold text-[#0F1F18] sm:text-3xl">Organization workspaces</h1><p className="text-sm text-[#475B50]">Choose an organization you actively manage. Each workspace applies its own membership and privacy rules.</p>{organizations.length ? <><form action="/dashboard/org" className="editorial-surface space-y-4 rounded-2xl p-5"><label className="block text-sm font-semibold text-[#0F1F18]">Organization workspace<select name="organization" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white">{organizations.map(organization=><option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label><button type="submit" className="btn-tactile min-h-11 rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927]">Open workspace</button></form><ul className="space-y-3">{organizations.map(organization=><li key={organization.id} className="editorial-card rounded-2xl p-4"><Link href={`/org/${organization.id}/manage`} className="inline-flex min-h-11 items-center break-words text-base font-bold text-[#064E3B] hover:underline">{organization.name}</Link><p className="text-sm text-[#475B50]">{organization.membershipRole.replaceAll('_',' ')} · {organization.isPublic?'Public':'Private'}</p></li>)}</ul></> : <p className="editorial-surface rounded-2xl p-5 text-sm text-[#475B50]">You have no organization management role yet. Create an organization or ask an owner to assign a scoped role.</p>}<Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] hover:underline">Create or view your organizations</Link></div>;
}
