import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Re-export tag normalization and taxonomy helpers for clean global imports
export {
  normalizeTag,
  isValidTag,
  checkDuplicateTag,
  findDomainForSubcategory,
  formatTagDisplay,
  formatTagTitle,
  extractHashtags,
  STANDARDIZED_CATEGORIES,
  CATEGORY_DOMAINS,
  getTagHubContent,
} from './tags';

export type { TagHubAggregation } from './tags';
