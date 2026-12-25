import { NextResponse, type NextRequest } from 'next/server';
import { discoveryPreferencesSchema } from '@/lib/profiles';
import { authorizedMutation, databaseMutationError, readMutationBody } from '@/lib/server/mutations';

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, discoveryPreferencesSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('save_discovery_preferences', {
      location_text: body.data.preferredLocation,
      priorities: body.data.interestPriorities,
      notify_tags: body.data.notifyFollowedTags,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ preferences: data }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return databaseMutationError({});
  }
}
