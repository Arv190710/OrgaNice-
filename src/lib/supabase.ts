import { getPublicSupabaseConfig } from './auth/config';

export const isLiveSupabaseConfigured = (): boolean => {
  return Boolean(getPublicSupabaseConfig());
};

export const getSupabaseConfigStatus = () => {
  const isConfigured = isLiveSupabaseConfigured();
  return {
    isConfigured,
    mode: 'LIVE_ACCOUNT_SERVICE' as const,
    message: isConfigured
      ? 'Live database and account services are configured.'
      : 'Live service unavailable: valid Supabase environment configuration is required.',
  };
};
