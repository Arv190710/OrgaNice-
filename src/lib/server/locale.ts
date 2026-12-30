import 'server-only';
import { cookies } from 'next/headers';
import type { Locale } from '../translations';

export async function getServerLocale(): Promise<Locale> {
  try {
    const value = (await cookies()).get('organice-locale')?.value;
    return value === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}
