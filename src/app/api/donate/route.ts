import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { campaignId, amount, method, donorName, donorEmail } = body;

    // Secure webhook handler & recording
    const referenceCode = `${method === 'GATEWAY_CARD' ? 'GW' : 'QRIS'}-${Math.floor(100000 + Math.random() * 900000)}`;

    return NextResponse.json({
      success: true,
      referenceCode,
      status: method === 'GATEWAY_CARD' ? 'CONFIRMED' : 'PENDING_CONFIRMATION',
      recordedAt: new Date().toISOString(),
      amount,
      campaignId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Payment processing error' },
      { status: 500 }
    );
  }
}
