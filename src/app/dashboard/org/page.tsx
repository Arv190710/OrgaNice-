import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getDataMode } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { listAccountOrganizations } from '@/lib/server/organizations';
import DemoOrganizationDashboard from '@/components/organizations/DemoOrganizationDashboard';

export const metadata:Metadata={title:'Organization workspaces',robots:{index:false,follow:false}};
export default async function OrganizationDashboard({searchParams}:{searchParams:Promise<{organization?:string|string[]}>}) {
  if(getDataMode()==='demo')return <DemoOrganizationDashboard/>;
  const identity=await getVerifiedIdentity();if(!identity)redirect('/login?next=%2Fdashboard%2Forg');
  const organizations=(await listAccountOrganizations(identity.client,identity.userId)).filter(organization=>organization.membershipStatus==='ACTIVE'&&['ORG_OWNER','ORG_ADMIN'].includes(organization.membershipRole));
  const selected=(await searchParams).organization;
  if(selected){if(typeof selected!=='string'||!organizations.some(organization=>organization.id===selected))notFound();redirect(`/org/${selected}/manage`);}
  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6"><h1 className="text-2xl font-bold">Organization workspaces</h1><p className="text-sm text-slate-600">Choose an organization you actively manage. Each workspace applies its own membership and privacy rules.</p>{organizations.length ? <><form action="/dashboard/org" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><label className="block text-sm font-semibold">Organization workspace<select name="organization" className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{organizations.map(organization=><option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label><button type="submit" className="min-h-11 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">Open workspace</button></form><ul className="space-y-3">{organizations.map(organization=><li key={organization.id} className="rounded-xl border border-slate-200 bg-white p-4"><Link href={`/org/${organization.id}/manage`} className="inline-flex min-h-11 items-center break-words text-base font-semibold text-emerald-800 underline">{organization.name}</Link><p className="text-sm text-slate-600">{organization.membershipRole.replaceAll('_',' ')} · {organization.isPublic?'Public':'Private'}</p></li>)}</ul></> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">You have no organization management role yet. Create an organization or ask an owner to assign a scoped role.</p>}<Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Create or view your organizations</Link></div>;
}
