import { NextResponse, type NextRequest } from 'next/server';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
  uuidSchema,
} from '@/lib/server/mutations';
import { partnerInvitationSchema } from '@/lib/partners';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  }
  const body = await readMutationBody(request, partnerInvitationSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('invite_event_partner', {
      target_event: id,
      target_organization: body.data.organizationId || null,
      partner_name: body.data.partnerName,
      partner_type: body.data.partnerType,
      partner_notes: body.data.notes || null,
      partner_contact: body.data.contactEmail || null,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { invitation: data },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
