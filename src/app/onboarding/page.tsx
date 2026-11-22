import { redirect } from 'next/navigation';
import { getDataMode } from '@/lib/auth/config';
import DemoOnboarding from '@/components/profile/DemoOnboarding';

export default function OnboardingPage() {
  if (getDataMode() === 'live') redirect('/settings?setup=true');
  return <DemoOnboarding/>;
}
