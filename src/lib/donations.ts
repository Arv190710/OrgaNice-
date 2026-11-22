import { z } from 'zod';
import type { DonationMethod } from './types';
import { computeDeterministicProofHash } from './seed-fixtures';

export type DonationRequest = {
  campaignId: string;
  amount: number;
  method: DonationMethod;
  donorName?: string;
  donorEmail?: string;
  idempotencyKey?: string;
  campaignTitle?: string;
};

export interface EscrowDonationReceipt {
  success: true;
  mode: 'SANDBOX_ESCROW';
  status: 'PENDING_CONFIRMATION';
  transactionId: string;
  proofHash: string;
  fullHash: string;
  idempotencyKey: string;
  recordedAt: string;
  receipt: {
    campaignId: string;
    campaignTitle?: string;
    amount: number;
    method: DonationMethod;
    donorName: string;
    donorEmail?: string;
    referenceCode: string;
  };
}

export const DonationSchema = z.object({
  campaignId: z.string().trim().min(1, 'A valid campaign is required.').max(200),
  amount: z
    .number()
    .int('Enter a whole Rupiah amount between 1 and 1,000,000,000.')
    .min(1, 'Enter a whole Rupiah amount between 1 and 1,000,000,000.')
    .max(1_000_000_000, 'Enter a whole Rupiah amount between 1 and 1,000,000,000.'),
  method: z.enum(['QRIS_MANUAL', 'BANK_MANUAL', 'GATEWAY_CARD']),
  donorName: z.string().trim().max(120).optional(),
  donorEmail: z.string().trim().email().max(160).optional(),
  idempotencyKey: z.string().trim().min(4).max(160).optional(),
  campaignTitle: z.string().trim().max(240).optional(),
});

const escrowReceiptCache = new Map<string, EscrowDonationReceipt>();

export function hasCampaignDeadlinePassed(deadline: string, now = Date.now()) {
  const date = deadline.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) return true;
  const todayInJakarta = new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return date < todayInJakarta;
}

export function validateDonationRequest(input: unknown): DonationRequest {
  if (!input || typeof input !== 'object') throw new Error('A donation request is required.');
  const body = input as Record<string, unknown>;
  if (typeof body.campaignId !== 'string' || !body.campaignId.trim() || body.campaignId.length > 200) {
    throw new Error('A valid campaign is required.');
  }
  if (
    typeof body.amount !== 'number' ||
    !Number.isSafeInteger(body.amount) ||
    body.amount < 1 ||
    body.amount > 1_000_000_000
  ) {
    throw new Error('Enter a whole Rupiah amount between 1 and 1,000,000,000.');
  }
  if (body.method !== 'QRIS_MANUAL' && body.method !== 'BANK_MANUAL' && body.method !== 'GATEWAY_CARD') {
    throw new Error('Choose a supported payment method.');
  }
  const parsed = DonationSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid donation request.');
  }
  return parsed.data;
}

export function createDeterministicProofHash(input: {
  campaignId: string;
  amount: number;
  donorName?: string;
  method: string;
  idempotencyKey?: string;
}): { transactionId: string; proofHash: string; fullHash: string } {
  const seed = [
    input.campaignId,
    String(input.amount),
    input.method,
    input.donorName || 'anonymous',
    input.idempotencyKey || 'default-key',
  ].join(':');
  const digest = computeDeterministicProofHash(seed);
  const numericSuffix = (parseInt(digest.fullHash.slice(0, 6), 16) % 9000) + 1000;
  return {
    transactionId: `#TX-${numericSuffix}`,
    proofHash: `SHA-256: ${digest.shortHash}`,
    fullHash: digest.fullHash,
  };
}

export function getDonationServiceUnavailableResponse() {
  return {
    success: false,
    status: 'UNAVAILABLE' as const,
    error: 'Online card gateway processing is not connected. Use Manual QRIS / Bank Escrow instead.',
  };
}

export function processEscrowDonation(
  request: DonationRequest
):
  | { status: 503; body: ReturnType<typeof getDonationServiceUnavailableResponse> }
  | { status: 200; body: EscrowDonationReceipt } {
  if (request.method === 'GATEWAY_CARD') {
    return {
      status: 503,
      body: getDonationServiceUnavailableResponse(),
    };
  }

  const key =
    request.idempotencyKey ||
    `${request.campaignId}:${request.amount}:${request.method}:${request.donorEmail || request.donorName || 'guest'}`;

  const existing = escrowReceiptCache.get(key);
  if (existing) {
    return { status: 200, body: existing };
  }

  const proof = createDeterministicProofHash({
    campaignId: request.campaignId,
    amount: request.amount,
    donorName: request.donorName,
    method: request.method,
    idempotencyKey: key,
  });

  const receipt: EscrowDonationReceipt = {
    success: true,
    mode: 'SANDBOX_ESCROW',
    status: 'PENDING_CONFIRMATION',
    transactionId: proof.transactionId,
    proofHash: proof.proofHash,
    fullHash: proof.fullHash,
    idempotencyKey: key,
    recordedAt: new Date().toISOString(),
    receipt: {
      campaignId: request.campaignId,
      campaignTitle: request.campaignTitle,
      amount: request.amount,
      method: request.method,
      donorName: request.donorName || 'Supporter',
      donorEmail: request.donorEmail,
      referenceCode: `ESCROW-${proof.transactionId.replace('#', '')}`,
    },
  };

  escrowReceiptCache.set(key, receipt);
  return { status: 200, body: receipt };
}
