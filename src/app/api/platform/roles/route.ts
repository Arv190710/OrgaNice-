import { NextResponse, type NextRequest } from 'next/server';
import { platformAssignRolesSchema } from '@/lib/platform-admin';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
} from '@/lib/server/mutations';

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const body = await readMutationBody(request, platformAssignRolesSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('platform_assign_user_roles', {
      target_user_id: body.data.targetUserId,
      make_promoter: body.data.makePromoter,
      target_promotion_org_id: body.data.targetPromotionOrgId,
      target_org_id: body.data.targetOrgId,
      make_org_leader: body.data.makeOrgLeader,
      next_platform_role: body.data.nextPlatformRole,
    });
    if (error || !data) {
      if (error?.code === '42501') {
        return apiError(403, 'FORBIDDEN', 'Platform administrator permission is required.');
      }
      return databaseMutationError(error || {});
    }
    return NextResponse.json(
      { user: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
