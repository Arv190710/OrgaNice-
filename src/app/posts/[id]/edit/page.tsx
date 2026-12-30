import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {getVerifiedIdentity} from '@/lib/auth/identity';
import {getCommunityPost} from '@/lib/server/community';
import {listAccountOrganizations} from '@/lib/server/organizations';
import {listVisibleEvents} from '@/lib/server/events';
import {eventFiltersSchema} from '@/lib/events';
import {CommunityComposer} from '@/components/feed/CommunityComposer';
import {FeedText} from '@/components/feed/FeedText';
export const metadata={title:'Edit post',robots:{index:false,follow:false}};
export default async function EditPostPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const identity=await getVerifiedIdentity();if(!identity)redirect(`/login?next=${encodeURIComponent(`/posts/${id}/edit`)}`);
  const post=await getCommunityPost(id);if(!post?.canEdit)notFound();
  const [organizations,events]=await Promise.all([listAccountOrganizations(identity.client,identity.userId),listVisibleEvents(eventFiltersSchema.parse({period:'ALL'}))]);
  return <div className="mx-auto max-w-3xl space-y-5 px-4 py-8"><Link href={`/posts/${id}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="postPageFlow.backToPost"/></Link><h1 className="text-2xl font-bold"><FeedText k="postPageFlow.editUpdateTitle"/></h1><CommunityComposer viewerId={identity.userId} organizations={organizations.filter(org=>org.membershipStatus==='ACTIVE'&&['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(org.membershipRole))} events={events.events} post={post}/></div>;
}
