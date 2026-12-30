import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  activePromotionOrgSchema,
  createPromotionOrgSchema,
  promoterStatusSchema,
} from '@/lib/partners';
import {
  apiError,
  authorizedMutation,
  databaseMutationError,
  readMutationBody,
} from '@/lib/server/mutations';

const patchPromoterSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('toggle'), ...promoterStatusSchema.shape }).strict(),
  z.object({ mode: z.literal('selectOrg'), ...activePromotionOrgSchema.shape }).strict(),
]);

export async function PATCH(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, patchPromoterSchema);
  if (body.response) return body.response;

  try {
    if (body.data.mode === 'toggle') {
      const { data, error } = await context.client.rpc('set_promoter_status', {
        enable: body.data.enable,
      });
      if (error || !data) return databaseMutationError(error || {});
      return NextResponse.json(
        { promoter: data },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    const { data, error } = await context.client.rpc('set_active_promotion_organization', {
      target_organization: body.data.organizationId,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { promoter: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, createPromotionOrgSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('create_promotion_organization', {
      org_name: body.data.name,
      org_slug: body.data.slug,
      org_category: body.data.category,
    });
    if (error?.code === '23505') {
      return apiError(409, 'ADDRESS_TAKEN', 'That promotion organization address is already in use.');
    }
    if (error || !data) return databaseMutationError(error || {});

    const hasProfileDetails = Boolean(
      body.data.mission ||
        body.data.description ||
        body.data.institutionAffiliation ||
        body.data.websiteUrl
    );
    if (hasProfileDetails) {
      await context.client.rpc('save_organization_profile', {
        target_organization: data.id,
        document: {
          name: body.data.name,
          category: body.data.category,
          mission: body.data.mission,
          vision: '',
          description: body.data.description,
          institutionAffiliation: body.data.institutionAffiliation,
          logoUrl: '',
          coverUrl: '',
          websiteUrl: body.data.websiteUrl,
          openRecruitment: true,
        },
        expected_revision: 1,
      });
    }

    return NextResponse.json(
      {
        organization: {
          id: data.id,
          name: data.name,
          slug: data.slug,
          orgType: data.org_type,
        },
      },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
