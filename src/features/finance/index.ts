import { FinancialRecord } from '@/lib/types';

export type { FinancialRecord };

export class FinanceService {
  static calculateNetBalance(records: FinancialRecord[]): {
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
  } {
    let totalIncome = 0;
    let totalExpense = 0;

    for (const record of records) {
      if (record.type === 'INCOME') {
        totalIncome += record.amount;
      } else if (record.type === 'EXPENSE') {
        totalExpense += record.amount;
      }
    }

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
    };
  }

  static filterByCategory(records: FinancialRecord[], category: string): FinancialRecord[] {
    if (!category || category === 'ALL') return records;
    return records.filter((r) => r.category === category);
  }
}
