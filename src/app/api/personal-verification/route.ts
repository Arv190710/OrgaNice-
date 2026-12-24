import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import {
  ALLOWED_VERIFICATION_MIME_TYPES,
  detectVerificationFileSignature,
  MAX_VERIFICATION_FILE_BYTES,
  MAX_VERIFICATION_FILES,
  personalVerificationSubmitSchema,
  sanitizeVerificationFilename,
} from '@/lib/personal-verification';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { apiError, authorizedMutation, databaseMutationError } from '@/lib/server/mutations';

export async function GET() {
  const identity = await getVerifiedIdentity();
  if (!identity) return apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.');
  try {
    const { data, error } = await identity.client.rpc('own_personal_verification');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return databaseMutationError({});
  }
}

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return apiError(415, 'MULTIPART_REQUIRED', 'Upload private evidence using multipart form data.');
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, 'INVALID_INPUT', 'Could not read the uploaded evidence form.');
  }

  const parsedFields = personalVerificationSubmitSchema.safeParse({
    legalName: String(formData.get('legalName') || ''),
    affiliationLabel: String(formData.get('affiliationLabel') || ''),
    affiliationRole: String(formData.get('affiliationRole') || ''),
    evidenceSummary: String(formData.get('evidenceSummary') || ''),
  });

  if (!parsedFields.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      parsedFields.error.issues[0]?.message || 'Check your identity and affiliation details.'
    );
  }

  const rawFiles = formData.getAll('documents').filter((item): item is File => item instanceof File && item.size > 0);
  if (rawFiles.length < 1 || rawFiles.length > MAX_VERIFICATION_FILES) {
    return apiError(400, 'INVALID_FILES', 'Attach between 1 and 3 private evidence documents (PDF, PNG, JPEG, or WebP).');
  }

  const encodedDocuments: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentBase64: string;
    sha256Hex: string;
  }> = [];

  for (const file of rawFiles) {
    if (file.size > MAX_VERIFICATION_FILE_BYTES) {
      return apiError(413, 'FILE_TOO_LARGE', 'Each private verification file must be 2 MB or smaller.');
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectVerificationFileSignature(buffer);
    if (!detectedMime || !ALLOWED_VERIFICATION_MIME_TYPES.includes(detectedMime)) {
      return apiError(400, 'UNSUPPORTED_FILE', 'Only valid PDF, PNG, JPEG, or WebP files are accepted.');
    }
    const sha256Hex = crypto.createHash('sha256').update(buffer).digest('hex');
    encodedDocuments.push({
      fileName: sanitizeVerificationFilename(file.name),
      mimeType: detectedMime,
      sizeBytes: buffer.byteLength,
      contentBase64: buffer.toString('base64'),
      sha256Hex,
    });
  }

  try {
    const { data, error } = await context.client.rpc('submit_personal_verification', {
      legal_name: parsedFields.data.legalName,
      affiliation_label: parsedFields.data.affiliationLabel,
      affiliation_role: parsedFields.data.affiliationRole,
      evidence_summary: parsedFields.data.evidenceSummary,
      documents: encodedDocuments,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(data, {
      status: 201,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return databaseMutationError({});
  }
}
