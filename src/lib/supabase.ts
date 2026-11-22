import { getDataMode, getPublicSupabaseConfig } from './auth/config';

export const isLiveSupabaseConfigured = (): boolean => {
  return Boolean(getPublicSupabaseConfig());
};

export const getSupabaseConfigStatus = () => {
  const isConfigured = isLiveSupabaseConfigured();
  return {
    isConfigured,
    mode: getDataMode() === 'live' ? 'LIVE_ACCOUNT_SERVICE' : 'INTERACTIVE_DEMO_STORE',
    message: getDataMode() === 'demo'
      ? 'Interactive demo: sample data and changes are stored in this browser.'
      : isConfigured
        ? 'Live account service configured. Community workspace integration is incomplete.'
        : 'Live account service unavailable: valid public database settings are required.',
  };
};
