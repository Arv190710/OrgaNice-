import { NextResponse, type NextRequest } from 'next/server';
import { saveOrganizationSchema } from '@/lib/organizations';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request); if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id); if (!id.success) return apiError(400, 'INVALID_INPUT', 'Choose a valid organization.');
  const body = await readMutationBody(request, saveOrganizationSchema, 24576); if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('save_organization_profile', { target_organization: id.data, document: body.data.document, expected_revision: body.data.expectedRevision });
    if (error?.code === '40001') return apiError(409, 'ORGANIZATION_CHANGED', 'This organization changed in another tab. Download your draft before reloading the latest version.');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ organization: { id: data.id, revision: data.revision } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
