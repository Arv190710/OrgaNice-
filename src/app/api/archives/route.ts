import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import {
  ARCHIVE_DOC_CATEGORIES,
  ALLOWED_ARCHIVE_MIME_TYPES,
  MAX_ARCHIVE_FILE_BYTES,
  archiveUploadMetadataSchema,
  detectArchiveFileSignature,
  sanitizeArchiveFilename,
  type ArchiveDocCategory,
} from '@/lib/archives';
import { listVisibleArchiveDocuments } from '@/lib/server/archives';
import { apiError, authorizedMutation, databaseMutationError, uuidSchema } from '@/lib/server/mutations';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const orgParam = searchParams.get('organizationId');
  const orgId = orgParam && uuidSchema.safeParse(orgParam).success ? orgParam : null;
  const rawCategory = searchParams.get('category') || 'ALL';
  const category = (ARCHIVE_DOC_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as ArchiveDocCategory)
    : 'ALL';
  const q = (searchParams.get('q') || '').slice(0, 100);
  const includePending = searchParams.get('pending') === 'true';

  try {
    const documents = await listVisibleArchiveDocuments({
      organizationId: orgId,
      category,
      search: q,
      includePending,
      pageSize: 40,
    });
    return NextResponse.json(
      { documents },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return apiError(503, 'ARCHIVE_UNAVAILABLE', 'Documents could not be loaded.');
  }
}

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return apiError(415, 'MULTIPART_REQUIRED', 'Upload documents using multipart form data.');
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, 'INVALID_INPUT', 'Could not read the uploaded form.');
  }

  const rawEventId = String(formData.get('eventId') || '').trim();
  const rawPostId = String(formData.get('postId') || '').trim();

  const parsedMeta = archiveUploadMetadataSchema.safeParse({
    organizationId: String(formData.get('organizationId') || '').trim(),
    eventId: rawEventId || null,
    postId: rawPostId || null,
    title: String(formData.get('title') || ''),
    description: String(formData.get('description') || ''),
    docCategory: String(formData.get('docCategory') || 'OFFICIAL'),
    visibility: String(formData.get('visibility') || 'ORG_MEMBERS'),
  });

  if (!parsedMeta.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      parsedMeta.error.issues[0]?.message || 'Check your document details.'
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size < 1) {
    return apiError(400, 'FILE_REQUIRED', 'Select a document file to upload.');
  }
  if (file.size > MAX_ARCHIVE_FILE_BYTES) {
    return apiError(413, 'FILE_TOO_LARGE', 'Archive files must be 3 MB or smaller.');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectArchiveFileSignature(buffer, file.type, file.name);
  if (!detectedMime || !ALLOWED_ARCHIVE_MIME_TYPES.includes(detectedMime)) {
    return apiError(
      400,
      'UNSUPPORTED_FILE',
      'Only PDF, DOCX, TXT, Markdown, PNG, JPEG, or WebP files are accepted.'
    );
  }

  const sha256Hex = crypto.createHash('sha256').update(buffer).digest('hex');

  try {
    const { data, error } = await context.client.rpc('upload_archive_document', {
      target_organization: parsedMeta.data.organizationId,
      doc_title: parsedMeta.data.title,
      doc_description: parsedMeta.data.description,
      doc_category: parsedMeta.data.docCategory,
      doc_visibility: parsedMeta.data.visibility,
      p_file_name: sanitizeArchiveFilename(file.name),
      p_mime_type: detectedMime,
      p_size_bytes: buffer.byteLength,
      p_content_base64: buffer.toString('base64'),
      p_sha256_hex: sha256Hex,
      target_event: parsedMeta.data.eventId,
      target_post: parsedMeta.data.postId,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(
      { document: data },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}
