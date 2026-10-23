// Supabase client helper with graceful fallback to interactive mock store

export const isLiveSupabaseConfigured = (): boolean => {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
};

export const getSupabaseConfigStatus = () => {
  const isConfigured = isLiveSupabaseConfigured();
  return {
    isConfigured,
    mode: isConfigured ? 'LIVE_DATABASE' : 'INTERACTIVE_DEMO_STORE',
    message: isConfigured
      ? 'Connected to live PostgreSQL database'
      : 'Running on high-fidelity interactive local data store with active persona RBAC',
  };
};
