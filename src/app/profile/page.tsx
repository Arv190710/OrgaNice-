import { redirect } from 'next/navigation';
import { getDataMode } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import DemoProfileRedirect from '@/components/profile/DemoProfileRedirect';

export default async function ProfilePage() {
  if (getDataMode() === 'demo') return <DemoProfileRedirect/>;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fprofile');
  redirect(`/profile/${identity.userId}`);
}
