import { NextResponse, type NextRequest } from 'next/server';
import { getServerReadClient } from '@/lib/auth/server';
import { uuidSchema } from '@/lib/server/mutations';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return new NextResponse('Not found', { status: 404 });
  }

  const client = await getServerReadClient();
  if (!client) {
    return new NextResponse('Unavailable', { status: 503 });
  }

  try {
    const { data, error } = await client.rpc('get_profile_avatar', { avatar_id: id });
    if (error || !data || !data.contentBase64) {
      return new NextResponse('Not found', { status: 404 });
    }
    const bytes = Buffer.from(data.contentBase64, 'base64');
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': data.mimeType || 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
