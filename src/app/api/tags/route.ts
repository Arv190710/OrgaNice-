import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody } from '@/lib/server/mutations';
import { getTrendingTags, searchTags } from '@/lib/server/tags';

const tagMutationSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    name: z.string().trim().min(2, 'Enter at least 2 characters.').max(60),
    categoryDomain: z.string().trim().max(60).optional(),
  }).strict(),
  z.object({
    action: z.literal('merge'),
    sourceSlug: z.string().trim().min(1).max(64),
    targetSlug: z.string().trim().min(1).max(64),
  }).strict(),
]);

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').slice(0, 60);
  const trending = url.searchParams.get('trending') === '1';
  const tags = trending && !query ? await getTrendingTags(15) : await searchTags(query, 24);
  return NextResponse.json({ tags }, { headers: { 'Cache-Control': 'public, max-age=30' } });
}

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const body = await readMutationBody(request, tagMutationSchema);
  if (body.response) return body.response;

  try {
    if (body.data.action === 'create') {
      const { data, error } = await context.client.rpc('create_or_find_tag', {
        tag_name: body.data.name,
        category_domain: body.data.categoryDomain || null,
      });
      if (error || !data) return databaseMutationError(error || {});
      return NextResponse.json({ tag: data }, { status: data.created ? 201 : 200, headers: { 'Cache-Control': 'private, no-store' } });
    }

    const { data, error } = await context.client.rpc('merge_tags', {
      source_slug: body.data.sourceSlug,
      target_slug: body.data.targetSlug,
    });
    if (error?.code === '42501') {
      return apiError(403, 'FORBIDDEN', 'Platform admin approval is required to merge tags.');
    }
    if (error?.code === 'P0002') {
      return apiError(404, 'NOT_FOUND', 'Choose two existing tags to merge.');
    }
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ merge: data }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return databaseMutationError({});
  }
}
