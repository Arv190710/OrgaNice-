import { NextResponse, type NextRequest } from 'next/server';
import { saveProfileSchema, profileDocumentFromRow } from '@/lib/profiles';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody } from '@/lib/server/mutations';

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, saveProfileSchema, 16384);
  if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('save_profile_settings', { document: body.data.document, expected_revision: body.data.expectedRevision });
    if (error?.code === '40001') return apiError(409, 'PROFILE_CHANGED', 'Your profile changed in another tab. Download your unsaved settings before reloading the latest version.');
    if (error?.code === '23505') return apiError(409, 'HANDLE_TAKEN', 'That handle is already in use. Choose a different one.');
    if (error || !data || data.id !== context.userId) return databaseMutationError(error || {});
    return NextResponse.json({ document: profileDocumentFromRow(data), revision: data.profile_revision }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
