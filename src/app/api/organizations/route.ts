import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody } from '@/lib/server/mutations';

const schema = z.object({ name: z.string().trim().min(2).max(100), slug: z.string().min(2).max(100).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/), category: z.string().trim().min(2).max(100) }).strict();
export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, schema);
  if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('create_organization', { org_name: body.data.name, org_slug: body.data.slug, org_category: body.data.category });
    if (error?.code === '23505') return apiError(409, 'ADDRESS_TAKEN', 'That organization address is already in use. Choose another one.');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ organization: { id: data.id, name: data.name, slug: data.slug, verifiedStatus: data.verified_status } }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
