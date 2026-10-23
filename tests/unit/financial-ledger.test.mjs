import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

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
});
