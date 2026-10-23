import { CampaignItem, DonationRecord } from '@/lib/types';

export type { CampaignItem, DonationRecord };
export type FundraisingCampaign = CampaignItem;
export type Donation = DonationRecord;

export class CampaignService {
  static calculateProgress(current: number, target: number): number {
    if (target <= 0) return 0;
    return Math.min(100, Math.round((current / target) * 100));
  }

  static getConfirmedDonations(donations: DonationRecord[]): DonationRecord[] {
    return donations.filter((d) => d.status === 'CONFIRMED');
  }

  static getPendingDonations(donations: DonationRecord[]): DonationRecord[] {
    return donations.filter((d) => d.status === 'PENDING_CONFIRMATION');
  }

  static calculateTotals(donations: DonationRecord[]): { confirmed: number; pending: number } {
    return donations.reduce(
      (acc, d) => {
        if (d.status === 'CONFIRMED') {
          acc.confirmed += d.amount;
        } else if (d.status === 'PENDING_CONFIRMATION') {
          acc.pending += d.amount;
        }
        return acc;
      },
      { confirmed: 0, pending: 0 }
    );
  }
}
