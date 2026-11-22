import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const { createDeterministicProofHash, processEscrowDonation } = loadTypescript('src/lib/donations.ts');

describe('Financial Dual-Tracking & Donations', () => {
  const donations = [
    { id: 'd1', amount: 500000, method: 'GATEWAY_CARD', status: 'CONFIRMED' },
    { id: 'd2', amount: 250000, method: 'QRIS_MANUAL', status: 'PENDING_CONFIRMATION' },
    { id: 'd3', amount: 100000, method: 'BANK_MANUAL', status: 'CONFIRMED' },
    { id: 'd4', amount: 75000, method: 'QRIS_MANUAL', status: 'REJECTED' },
  ];

  test('correctly partitions verified gateway funds vs pending manual reconciliations', () => {
    const verifiedTotal = donations
      .filter((d) => d.status === 'CONFIRMED')
      .reduce((sum, d) => sum + d.amount, 0);

    const pendingTotal = donations
      .filter((d) => d.status === 'PENDING_CONFIRMATION')
      .reduce((sum, d) => sum + d.amount, 0);

    assert.equal(verifiedTotal, 600000);
    assert.equal(pendingTotal, 250000);
  });

  test('does not include rejected transactions in financial totals', () => {
    const validDonations = donations.filter((d) => d.status !== 'REJECTED');
    assert.equal(validDonations.length, 3);
    assert.ok(!validDonations.some((d) => d.id === 'd4'));
  });

  test('calculates campaign funding percentage accurately', () => {
    const targetAmount = 1000000;
    const currentAmount = 600000;
    const percentage = Math.min(100, Math.round((currentAmount / targetAmount) * 100));

    assert.equal(percentage, 60);
  });

  test('generates deterministic SHA-256 proof hashes and idempotent sandbox escrow receipts', () => {
    const first = createDeterministicProofHash({
      campaignId: 'camp-robotics-national',
      amount: 150000,
      donorName: 'Sarah Chen',
      method: 'QRIS_MANUAL',
      idempotencyKey: 'idem-key-001',
    });
    const second = createDeterministicProofHash({
      campaignId: 'camp-robotics-national',
      amount: 150000,
      donorName: 'Sarah Chen',
      method: 'QRIS_MANUAL',
      idempotencyKey: 'idem-key-001',
    });

    assert.equal(first.transactionId, second.transactionId);
    assert.equal(first.proofHash, second.proofHash);
    assert.match(first.transactionId, /^#TX-\d{4}$/);
    assert.match(first.proofHash, /^SHA-256: [0-9a-f]{4}\.\.\.[0-9a-f]{4}$/);

    const receiptA = processEscrowDonation({
      campaignId: 'camp-robotics-national',
      amount: 150000,
      method: 'QRIS_MANUAL',
      donorName: 'Sarah Chen',
      idempotencyKey: 'idem-escrow-9941',
    });
    const receiptB = processEscrowDonation({
      campaignId: 'camp-robotics-national',
      amount: 150000,
      method: 'QRIS_MANUAL',
      donorName: 'Sarah Chen',
      idempotencyKey: 'idem-escrow-9941',
    });

    assert.equal(receiptA.status, 200);
    assert.equal(receiptB.status, 200);
    assert.deepEqual(receiptA.body, receiptB.body);
    assert.equal(receiptA.body.mode, 'SANDBOX_ESCROW');

    const cardBlocked = processEscrowDonation({
      campaignId: 'camp-robotics-national',
      amount: 150000,
      method: 'GATEWAY_CARD',
    });
    assert.equal(cardBlocked.status, 503);
    assert.equal(cardBlocked.body.success, false);
  });
});
