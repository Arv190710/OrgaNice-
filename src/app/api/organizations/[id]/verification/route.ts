import { NextResponse, type NextRequest } from 'next/server';
import { orgVerificationSubmitSchema } from '@/lib/platform-admin';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
  uuidSchema,
} from '@/lib/server/mutations';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid organization.');

  const body = await readMutationBody(request, orgVerificationSubmitSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('submit_org_verification', {
      target_organization: id.data,
      rep_name: body.data.representativeName,
      rep_role: body.data.representativeRole,
      official_email: body.data.officialEmail,
      official_phone: body.data.officialPhone,
      doc_url: body.data.letterheadDocumentUrl,
      doc_file_name: body.data.letterheadFileName,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { application: data },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
