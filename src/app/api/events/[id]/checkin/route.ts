import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
  uuidSchema,
} from '@/lib/server/mutations';

const rotateSchema = z.object({ open: z.boolean().default(true) }).strict();
const checkinSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{6}$/, 'Enter the 6-character check-in code.'),
  })
  .strict();

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  const identity = await getVerifiedIdentity();
  if (!identity) return apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.');

  try {
    const { data, error } = await identity.client.rpc('get_event_checkin_session', {
      target_event: id.data,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { session: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  const body = await readMutationBody(request, rotateSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('rotate_event_checkin_code', {
      target_event: id.data,
      make_open: body.data.open,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { session: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  const body = await readMutationBody(request, checkinSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('self_checkin_event', {
      target_event: id.data,
      supplied_code: body.data.code,
    });
    if (error) {
      if (error.code === '22023') {
        return apiError(400, 'INVALID_CHECKIN_CODE', 'The check-in code is invalid or check-in is closed.');
      }
      if (error.code === '23514') {
        return apiError(409, 'CHECKIN_NOT_OPEN', 'Attendance check-in opens once the event starts.');
      }
      return databaseMutationError(error);
    }
    if (!data) return databaseMutationError({});
    return NextResponse.json(
      { registration: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
