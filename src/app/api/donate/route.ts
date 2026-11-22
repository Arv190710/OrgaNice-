import { NextResponse } from 'next/server';
import { processEscrowDonation, validateDonationRequest } from '@/lib/donations';

export async function POST(request: Request) {
  let validated;
  try {
    const rawBody = await request.json();
    const headerKey = request.headers.get('idempotency-key') || undefined;
    validated = validateDonationRequest(
      rawBody && typeof rawBody === 'object' && headerKey && !('idempotencyKey' in rawBody)
        ? { ...(rawBody as Record<string, unknown>), idempotencyKey: headerKey }
        : rawBody
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof SyntaxError
            ? 'Invalid JSON request.'
            : error instanceof Error
            ? error.message
            : 'Invalid donation request.',
      },
      { status: 400 }
    );
  }

  const outcome = processEscrowDonation(validated);
  return NextResponse.json(outcome.body, { status: outcome.status });
}
