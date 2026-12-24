import { NextResponse, type NextRequest } from 'next/server';
import { collaborationRequestSchema } from '@/lib/partners';
import {
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
} from '@/lib/server/mutations';

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, collaborationRequestSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('send_collaboration_request', {
      target_organization: body.data.targetOrganizationId,
      target_member: body.data.targetMemberUserId || null,
      proposal_title: body.data.title,
      proposal_type: body.data.proposalType,
      proposal_message: body.data.message,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { request: { id: data.id, status: data.status, revision: data.revision } },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
