import 'server-only';
import { cache } from 'react';
import { getValidatedAuthClient } from './server';

export const getVerifiedIdentity = cache(async () => {
  const context = await getValidatedAuthClient();
  if (!context) return null;
  const { client, user } = context;
  // getUser validates against Auth and detects revoked sessions. Browser state,
  // getSession().user and user-editable metadata never establish privileges.
  let { data: profile, error: profileError } = await client.from('profiles').select('*').eq('id', user.id).single();
  if (profileError?.code === 'PGRST116') {
    const { error: provisionError } = await client.rpc('ensure_profile');
    if (provisionError) throw new Error('Your account profile could not be loaded. Please try again.');
    ({ data:profile,error:profileError } = await client.from('profiles').select('*').eq('id', user.id).single());
  }
  if (profileError || !profile || profile.id !== user.id) throw new Error('Your account profile could not be loaded. Please try again.');
  return { client, userId: user.id, profile };
});
