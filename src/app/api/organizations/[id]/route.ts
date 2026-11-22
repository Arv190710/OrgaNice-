import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

const schema = z.object({ isPublic: z.boolean() }).strict();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_INPUT', 'Choose a valid organization.');
  const body = await readMutationBody(request, schema);
  if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('set_organization_visibility', {
      target_organization: id.data, make_public: body.data.isPublic,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ organization: { id: data.id, isPublic: data.is_public || data.verified_status === 'VERIFIED' } }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch { return databaseMutationError({}); }
}
