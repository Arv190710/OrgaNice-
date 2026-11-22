import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getDataMode} from '@/lib/auth/config';
import {getVerifiedIdentity} from '@/lib/auth/identity';
import {getCommunityPost,getCommunityComments,decodeCommentCursor} from '@/lib/server/community';
import {CommunityPostCard} from '@/components/feed/CommunityPostCard';
import {CommunityComments} from '@/components/feed/CommunityComments';
import {CommunityView} from '@/components/feed/CommunityView';
type Props={params:Promise<{id:string}>;searchParams:Promise<{comments?:string|string[]}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  if(getDataMode()==='demo')return {title:'Campus post',robots:{index:false,follow:false}};
  const post=await getCommunityPost((await params).id);if(!post)return {title:'Post unavailable',robots:{index:false,follow:false}};
  // Restricted content never enters Open Graph or page-description fields.
  return {title:post.audience==='CAMPUS'?'Campus update':'Community post',robots:{index:false,follow:false}};
}
export default async function PostPage({params,searchParams}:Props) {
  if(getDataMode()==='demo')return <div className="p-8"><h1 className="text-2xl font-bold">Campus post</h1><Link href="/feed" className="inline-flex min-h-11 items-center text-emerald-800 underline">Open the demo feed</Link></div>;
  const post=await getCommunityPost((await params).id);if(!post)notFound();
  const value=(await searchParams).comments;
  try{if(Array.isArray(value))throw new Error('Invalid');decodeCommentCursor(value);}catch{return <div className="p-8"><h1 className="text-xl font-semibold">Invalid comment page</h1><Link href={`/posts/${post.id}`} className="inline-flex min-h-11 items-center underline">Reset comments</Link></div>;}
  const [identity,page]=await Promise.all([getVerifiedIdentity(),getCommunityComments(post.id,value as string|undefined)]);
  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6"><Link href="/feed" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Back to feed</Link><h1 className="text-2xl font-bold">Campus update</h1><CommunityPostCard post={post} signedIn={Boolean(identity)} detail/><CommunityComments postId={post.id} comments={page.comments} nextCursor={page.nextCursor} signedIn={Boolean(identity)}/>{identity&&<CommunityView id={post.id} kind="POST"/>}</div>;
}
