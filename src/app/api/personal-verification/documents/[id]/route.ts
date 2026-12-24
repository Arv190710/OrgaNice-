import { NextResponse, type NextRequest } from 'next/server';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { apiError, databaseMutationError, uuidSchema } from '@/lib/server/mutations';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const identity = await getVerifiedIdentity();
  if (!identity) return apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to view private evidence.');
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, 'INVALID_ID', 'Choose a valid document.');
  }

  try {
    const { data, error } = await identity.client.rpc('personal_verification_document', {
      document_id: id,
    });
    if (error || !data) return databaseMutationError(error || {});
    const bytes = Buffer.from(data.contentBase64, 'base64');
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': data.mimeType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${data.fileName.replace(/"/g, '')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch {
    return databaseMutationError({});
  }
}
