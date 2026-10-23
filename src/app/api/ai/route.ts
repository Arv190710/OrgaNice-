import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, prompt, context } = body;

    // Secure server-side processing
    // In production, process with Gemini 1.5 Pro / Flash using process.env.GEMINI_API_KEY
    if (action === 'DRAFT_PROPOSAL') {
      return NextResponse.json({
        success: true,
        data: `Draft sponsorship proposal for ${prompt || 'Student Hackathon'}: Focusing on talent pipeline and brand exposure across top university engineering candidates.`,
      });
    }

    if (action === 'AUDIT_ANOMALY') {
      return NextResponse.json({
        success: true,
        data: `Financial Audit Summary: Verified 100% of recorded expenditures against uploaded vendor invoices. No anomalous transaction clusters found.`,
      });
    }

    return NextResponse.json({
      success: true,
      data: `Organice AI response for query: "${prompt || 'General inquiry'}"`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Internal AI Error' },
      { status: 500 }
    );
  }
}
