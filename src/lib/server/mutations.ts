import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerAuthClient } from '../auth/server';
import { resolveVercelRequestOrigin } from '../auth/config';
import { checkRateLimit, getClientIdentifier } from './rate-limit';

export const uuidSchema = z.string().uuid();
export function apiError(status: number, code: string, message: string, extraHeaders?: Record<string, string>) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { 'Cache-Control': 'private, no-store', ...extraHeaders } }
  );
}

export async function authorizedMutation(request: NextRequest) {
  const clientIp = getClientIdentifier(request.headers);
  const ipLimit = checkRateLimit('mutation:ip', clientIp, 300, 60_000);
  if (!ipLimit.allowed) {
    return {
      response: apiError(
        429,
        'RATE_LIMITED',
        'Too many requests. Please wait before trying again.',
        { 'Retry-After': String(ipLimit.retryAfterSeconds) }
      ),
    };
  }

  const client = await getServerAuthClient();
  if (!client) return { response: apiError(503, 'LIVE_UNAVAILABLE', 'The workspace service is not configured.') };

  // These routes use cookie sessions, so mutations must originate from this app.
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return { response: apiError(403, 'ORIGIN_DENIED', 'Cross-site requests are not allowed.') };
  }
  const requestOrigin = request.headers.get('origin');
  const origin = resolveVercelRequestOrigin(request.headers);
  if (!origin || requestOrigin !== origin) {
    return { response: apiError(403, 'ORIGIN_DENIED', 'Open this action from OrgaNice.') };
  }

  try {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return { response: apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.') };

    const userLimit = checkRateLimit('mutation:user', `${user.id}:${clientIp}`, 180, 60_000);
    if (!userLimit.allowed) {
      return {
        response: apiError(
          429,
          'RATE_LIMITED',
          'Too many requests from your account. Please wait before trying again.',
          { 'Retry-After': String(userLimit.retryAfterSeconds) }
        ),
      };
    }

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
