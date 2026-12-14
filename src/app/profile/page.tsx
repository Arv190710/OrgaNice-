import { redirect } from 'next/navigation';
import { getVerifiedIdentity } from '@/lib/auth/identity';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fprofile');
  redirect(`/profile/${identity.userId}`);
}
