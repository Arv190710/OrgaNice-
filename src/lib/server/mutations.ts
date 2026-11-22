import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerAuthClient } from '../auth/server';
import { getAppOrigin } from '../auth/config';

export const uuidSchema = z.string().uuid();
export function apiError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function authorizedMutation(request: NextRequest) {
  const client = await getServerAuthClient();
  if (!client) return { response: apiError(503, 'LIVE_UNAVAILABLE', 'The live workspace service is not configured.') };
  // These routes use cookie sessions, so mutations must originate from this app.
  const origin = getAppOrigin();
  if (!origin || request.headers.get('origin') !== origin) return { response: apiError(403, 'ORIGIN_DENIED', 'Open this action from Organice.') };
  try {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return { response: apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.') };
    return { client, userId: user.id };
  } catch { return { response: apiError(503, 'AUTH_UNAVAILABLE', 'The account service is unavailable. Please try again.') }; }
}

export async function readMutationBody<T>(request: NextRequest, schema: z.ZodType<T>, maxBytes = 8192) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return { response: apiError(415, 'JSON_REQUIRED', 'Send a JSON request.') };
  const reader = request.body?.getReader();
  if (!reader) return { response: apiError(400, 'INVALID_INPUT', 'A request body is required.') };
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { response: apiError(413, 'BODY_TOO_LARGE', 'This request is too large.') };
      }
      chunks.push(value);
    }
    const buffer = new Uint8Array(size);
    let offset = 0;
    chunks.forEach((chunk) => { buffer.set(chunk, offset); offset += chunk.byteLength; });
    const parsed = schema.safeParse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer)));
    return parsed.success ? { data: parsed.data } : { response: apiError(400, 'INVALID_INPUT', parsed.error.issues[0]?.message || 'Check your input.') };
  } catch { return { response: apiError(400, 'INVALID_INPUT', 'Send valid JSON input.') }; }
  finally { reader.releaseLock(); }
}

export function databaseMutationError(error: { code?: string }) {
  const status = ({ '42501': 403, '22023': 400, '23514': 409, '23505': 409, '40001': 409, 'P0002': 404 } as Record<string, number>)[error.code || ''] || 503;
  const message = ({ 400: 'Check the supplied details.', 403: 'You do not have permission for this action.', 404: 'The requested record was not found.', 409: 'This action conflicts with the current record. Refresh and try again.', 503: 'The change could not be saved. Please try again.' } as Record<number,string>)[status];
  return apiError(status, status === 503 ? 'SAVE_UNAVAILABLE' : 'CHANGE_REJECTED', message);
}
