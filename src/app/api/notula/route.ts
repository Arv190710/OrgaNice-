import { NextResponse, type NextRequest } from 'next/server';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { notulaSaveSchema } from '@/lib/notula';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
  uuidSchema,
} from '@/lib/server/mutations';
import { listOrganizationMeetingMinutes } from '@/lib/server/notula';

export async function GET(request: NextRequest) {
  const identity = await getVerifiedIdentity();
  if (!identity) return apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.');

  const orgParam = request.nextUrl.searchParams.get('organizationId');
  const eventParam = request.nextUrl.searchParams.get('eventId');
  const organizationId = orgParam && uuidSchema.safeParse(orgParam).success ? orgParam : null;
  const eventId = eventParam && uuidSchema.safeParse(eventParam).success ? eventParam : null;

  try {
    const minutes = await listOrganizationMeetingMinutes(identity.client, {
      organizationId,
      eventId,
      pageSize: 30,
    });
    return NextResponse.json(
      { minutes },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const body = await readMutationBody(request, notulaSaveSchema, 40960);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('save_meeting_minutes', {
      target_organization: body.data.organizationId,
      minutes_doc: body.data.document,
      expected_revision: body.data.expectedRevision,
      ...(body.data.minutesId ? { target_minutes: body.data.minutesId } : {}),
    });
    if (error?.code === '40001') {
      return apiError(409, 'MINUTES_CHANGED', 'These meeting minutes changed elsewhere. Reload before saving.');
    }
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { minutes: data },
      { status: body.data.minutesId ? 200 : 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
