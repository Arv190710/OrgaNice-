import { NextResponse, type NextRequest } from 'next/server';
import { saveJournalSchema } from '@/lib/journals';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400,'INVALID_ID','Choose a valid event.');
  const body = await readMutationBody(request,saveJournalSchema,65536);
  if (body.response) return body.response;
  try {
    const { data,error } = await context.client.rpc('save_event_journal',{target_event:id.data,document:body.data.document,expected_revision:body.data.expectedRevision,...(body.data.journalId?{target_journal:body.data.journalId}:{})});
    if (error?.code === '40001' || error?.code === '23505') return apiError(409,'JOURNAL_CHANGED','This journal changed. Download your draft before reloading and merging the changes.');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({journal:{id:data.id,status:data.status,revision:data.revision}},{headers:{'Cache-Control':'private, no-store'}});
  } catch { return databaseMutationError({}); }
}
