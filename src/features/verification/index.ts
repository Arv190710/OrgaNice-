import { VerificationApplication, VerificationStatus } from '@/lib/types';

export type { VerificationApplication, VerificationStatus };

export class VerificationService {
  static getBadgeColor(status: VerificationStatus): string {
    switch (status) {
      case 'VERIFIED':
        return 'emerald';
      case 'PENDING':
        return 'amber';
      case 'NEEDS_INFO':
        return 'sky';
      case 'REJECTED':
        return 'rose';
      default:
        return 'slate';
    }
  }

  static canSubmitVerification(status: VerificationStatus): boolean {
    return status === 'NOT_VERIFIED' || status === 'REJECTED' || status === 'NEEDS_INFO';
  }
}
