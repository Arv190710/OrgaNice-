import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getPublicSupabaseConfig} from '@/lib/auth/config';
import {getVerifiedIdentity} from '@/lib/auth/identity';
import {getCommunityPost,getCommunityComments,decodeCommentCursor} from '@/lib/server/community';
import {CommunityPostCard} from '@/components/feed/CommunityPostCard';
import {CommunityComments} from '@/components/feed/CommunityComments';
import {CommunityView} from '@/components/feed/CommunityView';
import {FeedText} from '@/components/feed/FeedText';
type Props={params:Promise<{id:string}>;searchParams:Promise<{comments?:string|string[]}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  if(!getPublicSupabaseConfig())return {title:'Community post',robots:{index:false,follow:false}};
  const post=await getCommunityPost((await params).id);if(!post)return {title:'Post unavailable',robots:{index:false,follow:false}};
  // Restricted content never enters Open Graph or page-description fields.
  return {title:post.audience==='CAMPUS'?'Campus update':'Community post',robots:{index:false,follow:false}};
}
export default async function PostPage({params,searchParams}:Props) {
  if(!getPublicSupabaseConfig())return <p className="p-8 text-sm text-slate-600"><FeedText k="postPageFlow.unconfigured"/></p>;
  const post=await getCommunityPost((await params).id);if(!post)notFound();
  const value=(await searchParams).comments;
  try{if(Array.isArray(value))throw new Error('Invalid');decodeCommentCursor(value);}catch{return <div className="p-8"><h1 className="text-xl font-semibold"><FeedText k="postPageFlow.invalidCommentPage"/></h1><Link href={`/posts/${post.id}`} className="inline-flex min-h-11 items-center underline"><FeedText k="postPageFlow.resetComments"/></Link></div>;}
  const [identity,page]=await Promise.all([getVerifiedIdentity(),getCommunityComments(post.id,value as string|undefined)]);
  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6"><Link href="/feed" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="postPageFlow.backToFeed"/></Link><h1 className="text-2xl font-bold"><FeedText k="postPageFlow.campusUpdateTitle"/></h1><CommunityPostCard post={post} signedIn={Boolean(identity)} detail/><CommunityComments postId={post.id} comments={page.comments} nextCursor={page.nextCursor} signedIn={Boolean(identity)}/>{identity&&<CommunityView id={post.id} kind="POST"/>}</div>;
}
