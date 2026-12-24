import { NextResponse, type NextRequest } from 'next/server';
import { personalVerificationReviewSchema } from '@/lib/personal-verification';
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
  const { id } = await params;
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, 'INVALID_ID', 'Choose a valid verification application.');
  }
  const body = await readMutationBody(request, personalVerificationReviewSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('review_personal_verification', {
      application_id: id,
      decision: body.data.decision,
      notes: body.data.notes,
      expected_revision: body.data.expectedRevision,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { application: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
