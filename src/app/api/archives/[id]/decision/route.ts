import { NextResponse, type NextRequest } from 'next/server';
import { archiveReviewSchema } from '@/lib/archives';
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
    return apiError(400, 'INVALID_ID', 'Choose a valid archive document.');
  }
  const body = await readMutationBody(request, archiveReviewSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('review_archive_document', {
      doc_id: id,
      decision: body.data.decision,
      notes: body.data.notes,
      expected_revision: body.data.expectedRevision,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { document: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
