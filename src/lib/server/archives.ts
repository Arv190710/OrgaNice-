import 'server-only';
import { getServerReadClient } from '../auth/server';
import type { ArchiveDocCategory, ArchiveDocumentItem } from '../archives';

export async function listVisibleArchiveDocuments(options: {
  organizationId?: string | null;
  category?: ArchiveDocCategory | 'ALL';
  search?: string;
  includePending?: boolean;
  pageSize?: number;
} = {}): Promise<ArchiveDocumentItem[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  const { data, error } = await client.rpc('visible_archive_documents', {
    org_filter: options.organizationId || null,
    category_filter: options.category || 'ALL',
    search_text: options.search || '',
    include_pending: Boolean(options.includePending),
    page_size: options.pageSize ?? 40,
  });
  if (error) {
    return [];
  }
  return (data || []) as ArchiveDocumentItem[];
}
