import type { Metadata } from 'next';
import { AuthenticationForm } from '@/components/auth/AuthenticationForm';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false, follow: false } };
export default function RegisterPage() { return <AuthenticationForm registering />; }
