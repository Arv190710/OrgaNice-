import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDataMode,getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVisibleJournal } from '@/lib/server/journals';
import { JournalArticle } from '@/components/journals/JournalArticle';
import DemoJournalDetail from '@/components/journals/DemoJournalDetail';

type Props={params:Promise<{id:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  if(getDataMode()==='demo'||!getPublicSupabaseConfig())return {title:'Event journal'};
  const journal=await getVisibleJournal((await params).id);
  if(!journal)notFound();
  return {title:journal.title,description:journal.summary.slice(0,160),robots:{index:journal.isPublic&&journal.status==='PUBLISHED',follow:journal.isPublic&&journal.status==='PUBLISHED'},openGraph:{title:journal.title,description:journal.summary.slice(0,160),type:'article'}};
}
export default async function JournalDetailPage({params}:Props){
  if(getDataMode()==='demo')return <DemoJournalDetail/>;
  if(!getPublicSupabaseConfig())return <p className="p-8">Live journals are not configured.</p>;
  const journal=await getVisibleJournal((await params).id);
  if(!journal)notFound();
  return <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><JournalArticle journal={journal}/></div>;
}
