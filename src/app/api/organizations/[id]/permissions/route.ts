import { NextResponse, type NextRequest } from 'next/server';
import { setOrgRolePermissionSchema } from '@/lib/organizations';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
  uuidSchema,
} from '@/lib/server/mutations';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_INPUT', 'Choose a valid organization.');
  const body = await readMutationBody(request, setOrgRolePermissionSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('set_org_role_permission', {
      target_organization: id.data,
      target_role: body.data.role,
      can_manage_members: body.data.manageMembersAndRoles,
      can_edit_org: body.data.editOrganization,
      can_publish: body.data.publishEventsAndPosts,
      can_view_finance: body.data.viewFinance,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { permissions: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
