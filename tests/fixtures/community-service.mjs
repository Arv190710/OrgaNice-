import {randomUUID} from 'node:crypto';

// HTTP/SDK wiring fixture. Actual authorization and ranking SQL run in PGlite.
const posts=[],comments=[],likes=[],saves=[],shares=[],views=[];
export function resetCommunity(){for(const rows of [posts,comments,likes,saves,shares,views])rows.length=0;}
const normalize=value=>value.trim().toLowerCase().replace(/^#+/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const tags=(content,explicit)=>[...new Set([...explicit,...Array.from(content.matchAll(/#([a-zA-Z0-9_-]+)/g),match=>match[1])].map(normalize).filter(value=>value&&value.length<=64))].sort().slice(0,12);
export async function handleCommunity(context){
  const {url,request,response,account,organizations,events,registrations,profiles,membershipFor,orgVisible,connected,visibleProfile,json,body}=context;
  const paths=['community_post','community_feed','community_hype','community_comments','save_community_post','change_community_post','record_community_view','add_community_comment','remove_community_comment'];
  const name=url.pathname.replace('/rest/v1/rpc/','');if(!paths.includes(name))return false;
  const input=await body(request),send=(status,value)=>{json(response,status,value);return true;};
  const own=(rows,postId)=>rows.some(row=>row.post_id===postId&&row.user_id===account?.id);
  const visible=post=>Boolean(post&&!post.deletedAt&&(post.authorId===account?.id||((!post.organizationId||orgVisible(organizations.find(org=>org.id===post.organizationId)))&&(post.audience==='CAMPUS'||(post.audience==='CONNECTIONS'&&connected(post.authorId))||(post.audience==='MEMBERS'&&membershipFor(post.organizationId))))));
  const eventVisible=event=>event&&orgVisible(organizations.find(org=>org.id===event.organization_id));
  const canEdit=post=>post&&post.authorId===account?.id&&(!post.organizationId||['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(membershipFor(post.organizationId)?.role));
  const projection=post=>{
    if(!visible(post))return null;
    const author=profiles.get(post.authorId),org=organizations.find(org=>org.id===post.organizationId),event=events.find(event=>event.id===post.eventId);
    return {id:post.id,content:post.content,audience:post.audience,type:post.type,tags:tags(post.content,post.tags),mediaUrls:post.mediaUrls,createdAt:post.createdAt,updatedAt:post.updatedAt,revision:post.revision,
      authorName:org?.name||author.full_name,authorAvatar:org?.logo_url||author.avatar_url,authorHref:!org&&visibleProfile(author.id)?`/profile/${author.id}`:null,organizationId:post.organizationId,organizationName:org?.name||null,organizationHref:org?`/org/${org.slug}`:null,
      verified:org?.verified_status==='VERIFIED',canEdit:Boolean(canEdit(post)),hasEvent:Boolean(post.eventId),event:eventVisible(event)?{id:event.id,title:event.title,date:event.event_date,cancelled:Boolean(event.cancelled_at)}:null,
      likes:likes.filter(row=>row.post_id===post.id).length,comments:comments.filter(row=>row.postId===post.id&&!row.deleted).length,shares:shares.filter(row=>row.post_id===post.id).length,views:views.filter(row=>row.kind==='POST'&&row.target_id===post.id).length,
      liked:own(likes,post.id),saved:own(saves,post.id),score:0,reason:'Latest community activity'};
  };
  if(name==='community_post')return send(200,projection(posts.find(post=>post.id===input.post_key)));
  if(name==='community_comments'){
    const post=posts.find(post=>post.id===input.target_post);if(!visible(post))return send(200,[]);
    return send(200,comments.filter(row=>row.postId===post.id&&(!input.after_id||row.createdAt>input.after_created||(row.createdAt===input.after_created&&row.id>input.after_id))).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)).slice(0,input.page_size||20).map(row=>{
      const author=profiles.get(row.authorId);return {id:row.id,parentId:row.parentId,content:row.deleted?'Comment removed':row.content,createdAt:row.createdAt,authorName:row.deleted?'Comment removed':author.full_name,authorAvatar:row.deleted?null:author.avatar_url,authorHref:!row.deleted&&visibleProfile(author.id)?`/profile/${author.id}`:null,canDelete:!row.deleted&&row.authorId===account?.id,deleted:Boolean(row.deleted)};
    }));
  }
  if(name==='community_feed'){
    const interests=tags('',[...(profiles.get(account?.id)?.event_preferences||[]),...(profiles.get(account?.id)?.skills||[])]),asOf=Date.parse(input.as_of||new Date().toISOString()),mode=input.view_filter||'FOR_YOU';
    const rows=posts.filter(visible).filter(post=>Date.parse(post.createdAt)<=asOf&&(!input.tag_filter||tags(post.content,post.tags).includes(input.tag_filter))).map(post=>{
      const value=projection(post),org=organizations.find(org=>org.id===post.organizationId);
      const followed=post.organizationId?context.organizationFollows.some(row=>row.user_id===account?.id&&row.organization_id===post.organizationId):context.personFollows.some(row=>row.user_id===account?.id&&row.target_user_id===post.authorId);
      const interest=value.tags.filter(tag=>interests.includes(tag)).length/Math.max(1,interests.length),n=value.views,s=Math.min(n,value.likes+4*value.comments+5*value.shares),p=n?s/n:0;
      const quality=n?(p+3.8416/(2*n)-1.96*Math.sqrt((p*(1-p)+3.8416/(4*n))/n))/(1+3.8416/n):0;
      value.score=mode==='FOR_YOU'?Number(((.30*(followed?.7:0)+.25*interest+.20*Math.pow(.5,Math.max(0,asOf-Date.parse(post.createdAt))/86400000)+.15*quality+.10*(org?.verified_status==='VERIFIED'?1:0))*(views.some(view=>view.user_id===account?.id&&view.kind==='POST'&&view.target_id===post.id)?.3:1)).toFixed(8)):0;
      value.reason=mode==='FOLLOWING'?'Latest from your follows':mode==='SAVED'?'Saved by you':followed?'Because you follow this author':interest?'Matches your saved topics or skills':'Recent community activity';
      return {value,followed};
    }).filter(({value,followed})=>(mode!=='FOLLOWING'||followed)&&(mode!=='SAVED'||value.saved)).map(row=>row.value)
      .filter(row=>!input.before_id||row.score<input.before_score||(row.score===input.before_score&&(row.createdAt<input.before_created||(row.createdAt===input.before_created&&row.id<input.before_id))))
      .sort((a,b)=>b.score-a.score||b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
    return send(200,rows.slice(0,input.page_size||12));
  }
  if(name==='community_hype'){
    const items=posts.filter(post=>visible(post)&&post.audience==='CAMPUS'&&(!post.organizationId||organizations.some(org=>org.id===post.organizationId&&(org.is_public||org.verified_status==='VERIFIED')))).map(post=>{
      const value=projection(post);return {id:post.id,kind:'POST',title:post.content.slice(0,150),name:value.authorName,image:post.mediaUrls[0]||null,href:`/posts/${post.id}`,views:value.views,likes:value.likes,comments:value.comments,shares:value.shares,score:value.views+5*value.likes+8*value.comments+10*value.shares,tags:value.tags};
    });
    for(const event of events.filter(event=>!event.cancelled_at&&organizations.some(org=>org.id===event.organization_id&&(org.is_public||org.verified_status==='VERIFIED')))){
      const count=registrations.filter(row=>row.event_id===event.id&&!['CANCELLED','WITHDRAWN'].includes(row.status)).length,impressions=views.filter(row=>row.kind==='EVENT'&&row.target_id===event.id).length;
      items.push({id:event.id,kind:'EVENT',title:event.title,name:organizations.find(org=>org.id===event.organization_id).name,image:event.poster_url||null,href:`/events/${event.id}`,views:impressions,likes:count,comments:0,shares:0,score:impressions+5*count,tags:[]});
    }
    return send(200,items.sort((a,b)=>b.score-a.score||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id)).slice(0,5));
  }
  if(!account)return send(401,{code:'42501'});
  if(name==='save_community_post'){
    const doc=input.document;if(doc.organizationId&&!['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(membershipFor(doc.organizationId)?.role))return send(403,{code:'42501'});
    if(doc.eventId&&!eventVisible(events.find(event=>event.id===doc.eventId)))return send(403,{code:'42501'});
    let post=posts.find(post=>post.id===input.target_post);
    if(input.target_post){if(!visible(post))return send(404,{code:'P0002'});if(!canEdit(post)||post.organizationId!==doc.organizationId)return send(403,{code:'42501'});if(post.revision!==input.expected_revision)return send(409,{code:'40001'});}
    else{
      const previous=posts.find(post=>post.authorId===account.id&&post.requestId===input.request_key);
      if(previous)return previous.requestDocument===JSON.stringify(doc)&&previous.revision===1&&!previous.deletedAt?send(200,projection(previous)):send(409,{code:'23505'});
      if(input.expected_revision!==0)return send(400,{code:'22023'});
      post={id:randomUUID(),authorId:account.id,organizationId:doc.organizationId,createdAt:new Date().toISOString(),revision:0,requestId:input.request_key,requestDocument:JSON.stringify(doc)};posts.push(post);
    }
    Object.assign(post,{content:doc.content,audience:doc.audience,type:doc.type,eventId:doc.eventId,tags:doc.tags,mediaUrls:doc.mediaUrls,updatedAt:new Date().toISOString(),revision:post.revision+1});return send(200,projection(post));
  }
  if(name==='record_community_view'){
    const allowed=input.target_kind==='POST'?visible(posts.find(post=>post.id===input.target_key)):input.target_kind==='EVENT'&&eventVisible(events.find(event=>event.id===input.target_key));
    if(!allowed)return send(404,{code:'P0002'});if(!views.some(view=>view.user_id===account.id&&view.kind===input.target_kind&&view.target_id===input.target_key))views.push({user_id:account.id,kind:input.target_kind,target_id:input.target_key});return send(200,null);
  }
  const post=posts.find(post=>post.id===input.target_post);if(!visible(post))return send(404,{code:'P0002'});
  if(name==='change_community_post'){
    if(input.post_action==='DELETE'){if(!canEdit(post))return send(403,{code:'42501'});if(post.revision!==input.expected_revision)return send(409,{code:'40001'});post.deletedAt=new Date().toISOString();post.revision++;return send(200,{id:post.id,deleted:true});}
    const rows=input.post_action==='LIKE'?likes:input.post_action==='SAVE'?saves:shares,index=rows.findIndex(row=>row.post_id===post.id&&row.user_id===account.id);
    if(input.post_action==='SHARE'||input.make_enabled){if(index<0)rows.push({post_id:post.id,user_id:account.id});}else if(index>=0)rows.splice(index,1);
    return send(200,projection(post));
  }
  if(name==='add_community_comment'){
    const previous=comments.find(row=>row.authorId===account.id&&row.requestId===input.request_key);
    if(previous)return previous.postId===post.id&&previous.parentId===(input.parent_comment||null)&&previous.content===input.comment_content&&!previous.deleted?send(200,previous.id):send(409,{code:'23505'});
    if(input.parent_comment&&!comments.some(row=>row.id===input.parent_comment&&row.postId===post.id&&!row.parentId))return send(409,{code:'23514'});
    const comment={id:randomUUID(),postId:post.id,parentId:input.parent_comment||null,authorId:account.id,content:input.comment_content,requestId:input.request_key,createdAt:new Date().toISOString()};comments.push(comment);return send(200,comment.id);
  }
  if(name==='remove_community_comment'){
    const comment=comments.find(row=>row.id===input.target_comment&&row.postId===post.id&&row.authorId===account.id);if(!comment)return send(403,{code:'42501'});comment.deleted=true;return send(200,null);
  }
  return false;
}
