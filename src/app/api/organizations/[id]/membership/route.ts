import { NextResponse, type NextRequest } from 'next/server';
import { membershipActionSchema, membershipReviewSchema } from '@/lib/organizations';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request); if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id); if (!id.success) return apiError(400, 'INVALID_INPUT', 'Choose a valid organization.');
  const body = await readMutationBody(request, membershipActionSchema); if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('change_own_membership', { target_organization: id.data, membership_action: body.data.action });
    if (error?.code === '23514') return apiError(409, 'MEMBERSHIP_CONFLICT', 'This membership action is unavailable. Check recruitment and your current membership. Owners must assign another active owner before leaving.');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ membership: { id: data.id, role: data.role, status: data.status, revision: data.revision } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request); if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id); if (!id.success) return apiError(400, 'INVALID_INPUT', 'Choose a valid organization.');
  const body = await readMutationBody(request, membershipReviewSchema); if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('review_organization_membership', { target_organization: id.data, membership: body.data.membershipId,
      review_action: body.data.action, expected_revision: body.data.expectedRevision, ...(body.data.role ? { new_role: body.data.role } : {}) });
    if (error?.code === '40001') return apiError(409, 'MEMBERSHIP_CHANGED', 'This membership changed. Reload the roster before reviewing it again.');
    if (error?.code === '23514') return apiError(409, 'MEMBERSHIP_CONFLICT', 'This action no longer matches the membership. The last active owner cannot be removed.');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ membership: { id: data.id, role: data.role, status: data.status, revision: data.revision } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
