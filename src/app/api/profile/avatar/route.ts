import { NextResponse, type NextRequest } from 'next/server';
import { detectVerificationFileSignature } from '@/lib/personal-verification';
import { apiError, authorizedMutation, databaseMutationError } from '@/lib/server/mutations';
import { checkRateLimit } from '@/lib/server/rate-limit';

const ALLOWED_AVATAR_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const limit = checkRateLimit('profile-avatar-upload', context.userId, 20, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'Please wait a moment before uploading another photo.' } },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds), 'Cache-Control': 'no-store' } }
    );
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return apiError(415, 'MULTIPART_REQUIRED', 'Upload a PNG, JPEG, or WebP image file.');
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, 'INVALID_INPUT', 'Could not read the uploaded image file.');
  }

  const rawFile = formData.get('file');
  if (!(rawFile instanceof File) || rawFile.size <= 0) {
    return apiError(400, 'MISSING_FILE', 'Choose an image file to upload.');
  }
  if (rawFile.size > MAX_AVATAR_BYTES) {
    return apiError(413, 'FILE_TOO_LARGE', 'Profile image must be 2 MB or smaller.');
  }

  const buffer = Buffer.from(await rawFile.arrayBuffer());
  const detectedMime = detectVerificationFileSignature(buffer);
  if (!detectedMime || !ALLOWED_AVATAR_MIMES.includes(detectedMime as (typeof ALLOWED_AVATAR_MIMES)[number])) {
    return apiError(400, 'UNSUPPORTED_FILE', 'Only PNG, JPEG, or WebP image files are accepted.');
  }

  try {
    const { data, error } = await context.client.rpc('upload_profile_avatar', {
      p_mime_type: detectedMime,
      p_content_base64: buffer.toString('base64'),
      p_size_bytes: buffer.byteLength,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { id: data, url: `/api/profile/avatar/${data}` },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
