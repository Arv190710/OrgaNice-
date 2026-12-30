import { NextResponse } from 'next/server';
import { getServerReadClient } from '@/lib/auth/server';
import { apiError, uuidSchema } from '@/lib/server/mutations';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, 'INVALID_ID', 'Choose a valid document.');
  }
  const client = await getServerReadClient();
  if (!client) {
    return apiError(503, 'ARCHIVE_UNAVAILABLE', 'Archive service is not configured.');
  }

  try {
    const { data, error } = await client.rpc('download_archive_document', {
      doc_id: id,
    });
    if (error || !data) {
      return apiError(404, 'NOT_FOUND', 'Document not found.');
    }
    const bytes = Buffer.from(data.contentBase64, 'base64');
    const safeName = data.fileName.replace(/["\r\n]/g, '_');
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': data.mimeType,
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return apiError(404, 'NOT_FOUND', 'Document not found.');
  }
}
