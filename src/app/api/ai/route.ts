import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || !('prompt' in body) ||
      typeof body.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 8000) {
      return NextResponse.json({ success: false, error: 'Enter a prompt of 1–8,000 characters.' }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON request.' }, { status: 400 });
  }

  return NextResponse.json({
    success: false,
    error: 'AI generation is not connected. No financial records or receipts have been audited.',
  }, { status: 503 });
}
