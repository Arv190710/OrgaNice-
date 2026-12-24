import { NextResponse, type NextRequest } from 'next/server';
import {
  collaborationReviewSchema,
  collaborationWithdrawSchema,
} from '@/lib/partners';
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
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid collaboration request.');
  const body = await readMutationBody(request, collaborationWithdrawSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('withdraw_collaboration_request', {
      request_id: id.data,
      expected_revision: body.data.expectedRevision,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { request: { id: data.id, status: data.status, revision: data.revision } },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid collaboration request.');
  const body = await readMutationBody(request, collaborationReviewSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('review_collaboration_request', {
      request_id: id.data,
      decision: body.data.decision,
      notes: body.data.notes,
      expected_revision: body.data.expectedRevision,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { request: { id: data.id, status: data.status, revision: data.revision } },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
