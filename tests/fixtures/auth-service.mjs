import {handleCommunity,resetCommunity} from './community-service.mjs';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

// Protocol fixture only: real SQL authorization is tested independently in
// PGlite. This process is never part of the application or deployment bundle.
const id = '80000000-0000-4000-8000-000000000001';
const sessions = new Map();
const organizations = [];
const memberships = [];
const events = [];
const registrations = [];
const journals = [];
const reviews = [];
const membershipAudit = [];
const partnerInvitations = [];
const orgRolePermissions = new Map();
const collaborationRequests = [];
const personalVerificationApps = [];
const personalVerificationDocs = [];
const personalVerificationDecisions = [];
const checkinSessions = new Map();
const archiveDocuments = [];
const meetingMinutesList = [];
const orgVerifications = [];
const connections = [], personFollows = [], organizationFollows = [];
const tagDefinitions = [
  ['Environment', 'environment', 'Environment'], ['Sustainability', 'sustainability', 'Environment'],
  ['Climate Action', 'climate-action', 'Environment'], ['Recycling', 'recycling', 'Environment'],
  ['Urban Gardening', 'urban-gardening', 'Environment'], ['Conservation', 'conservation', 'Environment'],
  ['Education', 'education', 'Education'], ['Literacy', 'literacy', 'Education'], ['Mentoring', 'mentoring', 'Education'],
  ['Technology', 'technology', 'Technology'], ['AI', 'ai', 'Technology'], ['Programming', 'programming', 'Technology'],
  ['Robotics', 'robotics', 'Technology'], ['Innovation', 'innovation', 'Technology'], ['Startups', 'startups', 'Technology'],
  ['Sports', 'sports', 'Sports'], ['Running', 'running', 'Sports'], ['Social Impact', 'social-impact', 'Social Impact'],
  ['Arts & Culture', 'arts-culture', 'Arts & Culture'], ['Volunteering', 'volunteering', 'Volunteering'],
  ['Entrepreneurship', 'entrepreneurship', 'Entrepreneurship'], ['Health & Wellness', 'health-wellness', 'Health & Wellness'],
  ['Animal Welfare', 'animal-welfare', 'Animal Welfare'], ['Community Development', 'community-development', 'Community Development'],
  ['Community', 'community', 'Community Development'], ['Science', 'science', 'Science'],
  ['Music', 'music', 'Music'], ['Gaming', 'gaming', 'Gaming'], ['Workshops', 'workshops', 'Education'],
].map(([name, slug, category_domain]) => ({ id: randomUUID(), name, slug, category_domain, description: null, usage_count: 0, created_by: null }));
const tagAliases = new Map();
const tagRelations = [
  ['environment', 'sustainability'], ['environment', 'climate-action'], ['environment', 'recycling'], ['environment', 'urban-gardening'],
  ['environment', 'conservation'], ['technology', 'ai'], ['technology', 'programming'], ['technology', 'robotics'],
  ['technology', 'innovation'], ['technology', 'startups'], ['education', 'literacy'], ['education', 'mentoring'],
  ['volunteering', 'social-impact'], ['volunteering', 'community-development'], ['sports', 'running'], ['arts-culture', 'music'],
  ['entrepreneurship', 'startups'],
];
const entityTags = [];
const eventBookmarks = [];
const discoveryPreferences = new Map();
const profileAvatars = [];
function normalizeFixtureSlug(raw) {
  const clean = String(raw || '').trim().replace(/^#+/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  if (!clean) return '';
  return tagAliases.get(clean) || clean;
}
function upsertFixtureTag(rawName, categoryDomain = null, creator = null) {
  const cleanName = String(rawName || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 60);
  const slug = normalizeFixtureSlug(cleanName);
  if (!slug || cleanName.length < 2) return null;
  let existing = tagDefinitions.find((t) => t.slug === slug);
  if (!existing) {
    const display = cleanName === cleanName.toLowerCase()
      ? slug.split('-').filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ')
      : cleanName;
    existing = { id: randomUUID(), name: display, slug, category_domain: categoryDomain, description: null, usage_count: 0, created_by: creator };
    tagDefinitions.push(existing);
    return { tag: existing, created: true };
  }
  return { tag: existing, created: false };
}
let membershipAuditId = 0;
const authRevoked = new Set();
const user = { id, aud:'authenticated', role:'authenticated', email:'account@example.test', email_confirmed_at:'2026-01-01T00:00:00Z', created_at:'2026-01-01T00:00:00Z', app_metadata:{provider:'email'}, user_metadata:{full_name:'Real Account Fixture',role:'PLATFORM_ADMIN'}, identities:[] };
const profile = { id, email:user.email, full_name:'Real Account Fixture', handle:'account-fixture', role:'GENERAL_USER', is_promoter:false, promotion_org_id:null, is_personal_verified:false, personal_verified_at:null, avatar_url:null, cover_photo_url:null, bio:null, institution_affiliation:null, academic_year:null, skills:[], social_links:{}, event_preferences:[], is_institution_verified:false, is_discoverable:true, field_visibility:{email:'PRIVATE'}, created_at:user.created_at, updated_at:user.created_at };
const otherUser = { ...user, id:'80000000-0000-4000-8000-000000000002', email:'other@example.test', user_metadata:{full_name:'Other Account Fixture',role:'PLATFORM_ADMIN'} };
const adminUser = { ...user, id:'80000000-0000-4000-8000-000000000003', email:'admin@example.test', user_metadata:{full_name:'Platform Reviewer Fixture',role:'PLATFORM_ADMIN'} };
const profiles = new Map();
function resetProfiles(){
  profiles.clear();
  for(const account of [user,otherUser,adminUser]){
    profiles.set(account.id,{...profile,id:account.id,email:account.email,full_name:account.user_metadata.full_name,role:account.id===adminUser.id?'PLATFORM_ADMIN':'GENERAL_USER',handle:account.id===id?'account-fixture':account.id===otherUser.id?'other-fixture':'admin-fixture',role_title:'',email_notifications:true,profile_revision:1,skills:[],event_preferences:[],social_links:{},field_visibility:{email:'PRIVATE'}});
  }
}
resetProfiles();
const DEFAULT_ROLE_PERMS={ORG_OWNER:{manageMembersAndRoles:true,editOrganization:true,publishEventsAndPosts:true,viewFinance:true},ORG_ADMIN:{manageMembersAndRoles:true,editOrganization:true,publishEventsAndPosts:true,viewFinance:false},TREASURER:{manageMembersAndRoles:false,editOrganization:false,publishEventsAndPosts:false,viewFinance:true},EVENT_MANAGER:{manageMembersAndRoles:false,editOrganization:false,publishEventsAndPosts:true,viewFinance:false},INSTITUTION_ADMIN:{manageMembersAndRoles:false,editOrganization:false,publishEventsAndPosts:false,viewFinance:true},ORG_MEMBER:{manageMembersAndRoles:false,editOrganization:false,publishEventsAndPosts:false,viewFinance:false}};
function getRolePerms(orgId,role){return orgRolePermissions.get(`${orgId}:${role}`)||DEFAULT_ROLE_PERMS[role]||DEFAULT_ROLE_PERMS.ORG_MEMBER;}
function json(response,status,data){ response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(data)); }
async function body(request, maxBytes = 70000){ let result='';for await(const chunk of request){result+=chunk;if(result.length>maxBytes)throw new Error('Too large');}return result?JSON.parse(result):{}; }
const server = createServer(async(request,response)=>{
  try {
    const url=new URL(request.url,'http://127.0.0.1:54329');
    const token=request.headers.authorization?.replace(/^Bearer /,'');
    if(url.pathname==='/health')return json(response,200,{fixture:true});
    if(url.pathname==='/__test/revoke'&&request.method==='POST'){sessions.clear();return json(response,200,{revoked:true});}
    // Model Auth revocation while the old JWT still works at PostgREST.
    if(url.pathname==='/__test/revoke-auth-only'&&request.method==='POST'){for(const key of sessions.keys())authRevoked.add(key);return json(response,200,{revoked:true});}
    if(url.pathname==='/__test/finish-event'&&request.method==='POST'){const input=await body(request);const event=events.find(event=>event.id===input.id);if(!event)return json(response,404,{});event.event_date='2000-01-01';return json(response,200,{finished:true});}
    if(url.pathname==='/__test/reset-organizations'&&request.method==='POST'){resetCommunity();organizations.length=0;memberships.length=0;events.length=0;registrations.length=0;journals.length=0;reviews.length=0;membershipAudit.length=0;partnerInvitations.length=0;orgRolePermissions.clear();collaborationRequests.length=0;personalVerificationApps.length=0;personalVerificationDocs.length=0;personalVerificationDecisions.length=0;checkinSessions.clear();archiveDocuments.length=0;meetingMinutesList.length=0;orgVerifications.length=0;connections.length=0;personFollows.length=0;organizationFollows.length=0;entityTags.length=0;eventBookmarks.length=0;discoveryPreferences.clear();tagAliases.clear();profileAvatars.length=0;membershipAuditId=0;authRevoked.clear();resetProfiles();return json(response,200,{reset:true});}
    if(url.pathname==='/auth/v1/token'&&request.method==='POST'){
      const input=await body(request);
      const account=[user,otherUser,adminUser].find(candidate=>candidate.email===input.email);
      if(url.searchParams.get('grant_type')!=='password'||!account||input.password!=='fixture-password')return json(response,400,{code:'invalid_credentials',msg:'Invalid login credentials'});
      const exp=Math.floor(Date.now()/1000)+3600;
      const access_token=`eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({sub:account.id,role:'authenticated',exp,session_id:randomUUID()})).toString('base64url')}.local-test-signature`;
      sessions.set(access_token,account);
      return json(response,200,{access_token,refresh_token:randomUUID(),expires_in:3600,expires_at:exp,token_type:'bearer',user:account});
    }
    if(url.pathname==='/auth/v1/signup'&&request.method==='POST'){await body(request);return json(response,200,user);}
    const account=sessions.get(token);
    const connected=key=>connections.some(row=>row.status==='CONNECTED'&&((row.user_id===account?.id&&row.target_user_id===key)||(row.target_user_id===account?.id&&row.user_id===key)));
    const membershipFor=orgId=>memberships.find(membership=>membership.organization_id===orgId&&membership.user_id===account?.id&&membership.status==='ACTIVE');
    const orgVisible=org=>org&&(org.is_public||org.verified_status==='VERIFIED'||membershipFor(org.id));
    const visibleProfile=key=>{
      const row=profiles.get(key);if(!row||(!row.is_discoverable&&account?.id!==key&&!connected(key)))return null;
      const fieldVisible=(field,fallback='PUBLIC')=>account?.id===key||(row.field_visibility?.[field]||fallback)==='PUBLIC'||((row.field_visibility?.[field]||fallback)==='CONNECTIONS_ONLY'&&connected(key));
      const promoOrg=row.is_promoter&&row.promotion_org_id?organizations.find(o=>o.id===row.promotion_org_id&&orgVisible(o)):null;
      const prefs=discoveryPreferences.get(key)||{preferredLocation:'',interestPriorities:{},notifyFollowedTags:true};
      return {id:row.id,fullName:row.full_name,handle:row.handle,headline:row.role_title,bio:row.bio||'',avatarUrl:row.avatar_url,coverPhotoUrl:row.cover_photo_url,isInstitutionVerified:row.is_institution_verified,
        isPersonalVerified:Boolean(row.is_personal_verified),isPromoter:Boolean(row.is_promoter),
        promotionOrganization:promoOrg?{id:promoOrg.id,name:promoOrg.name,slug:promoOrg.slug}:null,
        institutionAffiliation:fieldVisible('institutionAffiliation')?row.institution_affiliation:null,
        preferredLocation:fieldVisible('institutionAffiliation')?prefs.preferredLocation:'',
        academicYear:fieldVisible('academicYear')?row.academic_year:null,email:fieldVisible('email','PRIVATE')?row.email:null,
        skills:fieldVisible('skills')?row.skills:[],eventPreferences:fieldVisible('eventPreferences')?row.event_preferences:[],
        interestPriorities:fieldVisible('eventPreferences')?prefs.interestPriorities:{},
        notifyFollowedTags:account?.id===key?prefs.notifyFollowedTags:null,
        socialLinks:fieldVisible('socialLinks')?row.social_links:{},canEdit:account?.id===key,isPublic:row.is_discoverable};
    };
    if(url.pathname==='/rest/v1/rpc/visible_profile'){const input=await body(request);return json(response,200,visibleProfile(input.profile_key));}
    const visible=event=>{const org=organizations.find(org=>org.id===event.organization_id);return Boolean(org&&(org.is_public||org.verified_status==='VERIFIED'||membershipFor(org.id)));};
    const canManage=event=>event&&getRolePerms(event.organization_id,membershipFor(event.organization_id)?.role).publishEventsAndPosts;
    const lifecycleEventProjection=(event,full=false)=>{
      const {cancelled_by,online_link,...publicEvent}=event;
      const org=organizations.find(org=>org.id===event.organization_id);
      const own=registrations.find(row=>row.event_id===event.id&&row.user_id===account?.id);
      return {...publicEvent,revision:event.revision||1,cancelled_at:event.cancelled_at||null,cancellation_reason:event.cancellation_reason||null,
        organization_name:org.name,organization_slug:org.slug,organizer_verified:org.verified_status==='VERIFIED',is_public:org.is_public||org.verified_status==='VERIFIED',
        description:full?event.description:event.description.slice(0,300),
        registered_count:registrations.filter(row=>row.event_id===event.id&&!['WITHDRAWN','CANCELLED'].includes(row.status)).length,
        viewer_role:own?.role||null,viewer_status:own?.status||null,can_manage:Boolean(canManage(event)),journal_id:journals.some(journal=>journal.id===event.journal_id&&journal.status==='PUBLISHED')?event.journal_id:null};
    };
    const canManageOrg=orgId=>{const r=membershipFor(orgId)?.role;if(!r)return false;const p=getRolePerms(orgId,r);return p.manageMembersAndRoles||p.editOrganization;};
    const canManageMembers=orgId=>Boolean(membershipFor(orgId)&&getRolePerms(orgId,membershipFor(orgId).role).manageMembersAndRoles);
    const canEditOrg=orgId=>Boolean(membershipFor(orgId)&&getRolePerms(orgId,membershipFor(orgId).role).editOrganization);
    if(await handleCommunity({url,request,response,account,organizations,events,registrations,profiles,membershipFor,orgVisible,connected,visibleProfile,json,body,organizationFollows,personFollows}))return;
    if(url.pathname==='/__test/seed-profile-participation'&&request.method==='POST'){
      const publicOrg={id:randomUUID(),name:'Timeline Public Club',slug:'timeline-public-club',category:'Campus',is_public:true,verified_status:'NOT_VERIFIED',created_by:otherUser.id,revision:1,open_recruitment:false};
      const privateOrg={...publicOrg,id:randomUUID(),name:'Hidden Timeline Organization Marker',slug:'timeline-private-club',is_public:false};organizations.push(publicOrg,privateOrg);
      for(const org of [publicOrg,privateOrg])memberships.push({id:randomUUID(),organization_id:org.id,user_id:otherUser.id,role:'ORG_OWNER',status:'ACTIVE',revision:1,joined_at:new Date().toISOString()});
      const statuses=['UPCOMING','ONGOING','COMPLETED','WITHDRAWN','CANCELLED','UPCOMING','COMPLETED','WITHDRAWN'],roles=['PARTICIPANT','VOLUNTEER','COMPETITOR','PARTICIPANT','PARTICIPANT','JUDGE','COMMITTEE_MEMBER','PROMOTER'];
      for(let index=0;index<18;index++){
        const event={id:`82000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,organization_id:index>=5&&index<=7?privateOrg.id:publicOrg.id,title:index===2?'T'.repeat(150):`Profile timeline event ${index+1}`,slug:`profile-timeline-${index+1}`,category:'WORKSHOP',description:'A recorded profile event',event_date:'2099-01-02',event_time:'09:00',location:'Campus',registration_deadline:'2099-01-01T12:00:00Z',fee:0,max_participants:100,registration_roles:['PARTICIPANT'],is_online:false};events.push(event);
        registrations.push({id:randomUUID(),event_id:event.id,user_id:id,role:roles[index]||'EVENT_ORGANIZER',status:statuses[index]||'UPCOMING',registered_at:null,completed_at:[2,6].includes(index)?'2026-02-01T12:00:00.000Z':null,completed_by:[2,6].includes(index)?otherUser.id:null});
      }
      return json(response,200,{seeded:18});
    }
    if(url.pathname==='/rest/v1/rpc/visible_profile_participation'){
      const input=await body(request),row=profiles.get(input.profile_key),own=account?.id===input.profile_key,sharing=row?.field_visibility?.registeredEvents||'CONNECTIONS_ONLY';
      if(!visibleProfile(input.profile_key)||!(own||sharing==='PUBLIC'||(sharing==='CONNECTIONS_ONLY'&&connected(input.profile_key))))return json(response,200,null);
      const finite=value=>value&&Number.isFinite(Date.parse(value))?value:null;
      const entries=registrations.filter(registration=>registration.user_id===input.profile_key).map(registration=>({registration,event:events.find(event=>event.id===registration.event_id),date:finite(registration.registered_at)})).filter(({event,registration,date})=>event&&(!input.status_filter||input.status_filter==='ALL'||registration.status===input.status_filter)&&(own||(['UPCOMING','ONGOING','COMPLETED'].includes(registration.status)&&visible(event)))&&(!input.before_event||(input.before_undated?!date&&event.id<input.before_event:!date||date<input.before_registered||(date===input.before_registered&&event.id<input.before_event))))
        .sort((a,b)=>(a.date?b.date?b.date.localeCompare(a.date):-1:b.date?1:0)||b.event.id.localeCompare(a.event.id)).slice(0,Math.min(25,Math.max(1,input.page_size??12))).map(({registration,event,date})=>({eventId:event.id,registeredAt:date,role:registration.role,status:registration.status,completedAt:finite(registration.completed_at),available:visible(event),title:visible(event)?event.title:'Private event',eventDate:visible(event)?finite(event.event_date):null,organizationName:visible(event)?organizations.find(org=>org.id===event.organization_id).name:null}));
      return json(response,200,{entries,visibility:own?sharing:null});
    }
    const relationFor=key=>connections.find(row=>(row.user_id===account?.id&&row.target_user_id===key)||(row.target_user_id===account?.id&&row.user_id===key));
    const networkRelationship=key=>{const relation=relationFor(key),available=Boolean(visibleProfile(key));return {targetId:key,state:relation?.status==='CONNECTED'?'CONNECTED':relation?.status==='REJECTED'?'DECLINED':relation?.status==='PENDING'?relation.user_id===account.id?'OUTGOING':'INCOMING':'NONE',connectionId:relation?.id||null,connectionStatus:relation?.status||null,following:personFollows.some(row=>row.user_id===account.id&&row.target_user_id===key),profileAvailable:available,canRequest:available&&key!==account.id&&!relation};};
    if(url.pathname==='/__test/seed-network'&&request.method==='POST'){
      for(let index=0;index<26;index++){const personId=`81000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`;profiles.set(personId,{...profiles.get(id),id:personId,full_name:`Campus Peer ${String(index).padStart(2,'0')}`,handle:`campus-peer-${index}`,email:`seed-peer-${index}@example.test`});}
      return json(response,200,{seeded:26});
    }
    if(['/rest/v1/rpc/network_relationship','/rest/v1/rpc/change_network_connection','/rest/v1/rpc/set_network_follow','/rest/v1/rpc/network_summary','/rest/v1/rpc/network_people','/rest/v1/rpc/network_organizations','/rest/v1/rpc/network_organization_follow'].includes(url.pathname)){
      if(!account)return json(response,401,{code:'42501'});const input=await body(request);
      if(url.pathname.endsWith('/network_relationship'))return json(response,200,networkRelationship(input.target_person));
      if(url.pathname.endsWith('/network_organization_follow'))return json(response,200,organizationFollows.some(row=>row.user_id===account.id&&row.organization_id===input.target_organization));
      if(url.pathname.endsWith('/network_summary'))return json(response,200,{connections:connections.filter(row=>row.status==='CONNECTED'&&[row.user_id,row.target_user_id].includes(account.id)).length,incoming:connections.filter(row=>row.status==='PENDING'&&row.target_user_id===account.id).length,outgoing:connections.filter(row=>row.status==='PENDING'&&row.user_id===account.id).length,followedPeople:personFollows.filter(row=>row.user_id===account.id).length,followedOrganizations:organizationFollows.filter(row=>row.user_id===account.id).length});
      if(url.pathname.endsWith('/change_network_connection')){
        const target=input.target_person,action=input.connection_action,row=relationFor(target);if(target===account.id)return json(response,403,{code:'42501'});
        if(action==='REQUEST'){if(row)return json(response,200,networkRelationship(target));if(!visibleProfile(target))return json(response,403,{code:'42501'});connections.push({id:randomUUID(),user_id:account.id,target_user_id:target,status:'PENDING'});}
        else{
          if(!row||row.id!==input.expected_connection||row.status!==input.expected_status)return json(response,409,{code:'40001'});
          if(['ACCEPT','DECLINE'].includes(action)&&row.status==='PENDING'&&row.target_user_id===account.id)row.status=action==='ACCEPT'?'CONNECTED':'REJECTED';
          else if((action==='CANCEL'&&row.status==='PENDING'&&row.user_id===account.id)||(action==='DISCONNECT'&&row.status==='CONNECTED')||(action==='CLEAR'&&row.status==='REJECTED'))connections.splice(connections.indexOf(row),1);
          else return json(response,403,{code:'42501'});
        }
        return json(response,200,networkRelationship(target));
      }
      if(url.pathname.endsWith('/set_network_follow')){
        const person=input.target_kind==='PERSON',rows=person?personFollows:organizationFollows,key=person?'target_user_id':'organization_id',existing=rows.find(row=>row.user_id===account.id&&row[key]===input.target_id);
        if(input.make_following){if(person?(input.target_id===account.id||!visibleProfile(input.target_id)):!orgVisible(organizations.find(org=>org.id===input.target_id)))return json(response,403,{code:'42501'});if(!existing)rows.push({id:randomUUID(),user_id:account.id,[key]:input.target_id});}
        else if(existing)rows.splice(rows.indexOf(existing),1);
        return json(response,200,input.make_following);
      }
      if(url.pathname.endsWith('/network_people')){
        const mode=input.view_filter||'DISCOVER',rows=[...profiles.values()].filter(row=>row.id!==account.id&&(!input.after_id||row.id>input.after_id)).filter(row=>{const relation=relationFor(row.id);return mode==='DISCOVER'?row.is_discoverable||relation?.status==='CONNECTED':mode==='CONNECTIONS'?relation?.status==='CONNECTED':mode==='FOLLOWING'?personFollows.some(follow=>follow.user_id===account.id&&follow.target_user_id===row.id):mode==='SENT'?relation?.status==='PENDING'&&relation?.user_id===account.id:(relation?.status==='PENDING'&&relation?.target_user_id===account.id)||relation?.status==='REJECTED';})
          .map(row=>{const visible=visibleProfile(row.id),relation=relationFor(row.id),basic=visible||relation?.status==='PENDING';return {id:row.id,name:basic?row.full_name:'Private person',handle:basic?row.handle:'',avatarUrl:basic?row.avatar_url:null,headline:visible?.headline||'',institution:visible?.institutionAffiliation||null,skills:visible?.skills||[],profileAvailable:Boolean(visible),requestIdentity:!visible&&relation?.status==='PENDING',relationship:networkRelationship(row.id)};})
          .filter(row=>(!input.search_text||`${row.name} ${row.handle} ${row.headline} ${row.institution||''} ${row.skills.join(' ')}`.toLowerCase().includes(input.search_text.toLowerCase()))&&(!input.institution_filter||row.institution===input.institution_filter)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,input.page_size||12);
        return json(response,200,rows);
      }
      const rows=organizations.map(org=>({id:org.id,name:orgVisible(org)?org.name:'Private organization',category:orgVisible(org)?org.category:'',mission:orgVisible(org)?(org.mission||'').slice(0,300):'',logoUrl:orgVisible(org)?org.logo_url:null,available:Boolean(orgVisible(org)),following:organizationFollows.some(row=>row.user_id===account.id&&row.organization_id===org.id),verified:Boolean(orgVisible(org)&&org.verified_status==='VERIFIED')}))
        .filter(row=>(row.available||row.following)&&(!input.following_only||row.following)&&(!input.after_id||row.id>input.after_id)&&(!input.search_text||`${row.name} ${row.category} ${row.mission}`.toLowerCase().includes(input.search_text.toLowerCase()))).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,input.page_size||12);
      return json(response,200,rows);
    }
    if(url.pathname==='/__test/seed-memberships'&&request.method==='POST'){
      const input=await body(request),org=organizations.find(org=>org.id===input.organizationId);if(!org)return json(response,404,{});
      for(let index=0;index<53;index++){
        const personId=randomUUID(),member={id:randomUUID(),organization_id:org.id,user_id:personId,role:'ORG_MEMBER',status:'PENDING',revision:1,joined_at:new Date().toISOString()};
        profiles.set(personId,{...profile,id:personId,email:`seed-${index}@example.test`,full_name:`Roster applicant ${String(index).padStart(2,'0')}`,handle:`seed-${personId}`,role_title:'',email_notifications:true,profile_revision:1});memberships.push(member);
        membershipAudit.push({id:String(++membershipAuditId),organization_id:org.id,member_id:personId,actor_id:personId,action:'INSERT',previousRole:null,previousStatus:null,role:'ORG_MEMBER',status:'PENDING',occurredAt:new Date().toISOString()});
      }
      return json(response,200,{seeded:53});
    }
    if(url.pathname==='/rest/v1/rpc/visible_organization_categories')return json(response,200,[...new Set(organizations.filter(orgVisible).map(org=>org.category))].sort().slice(0,100));
    const recordMembership=(row,previous=null,action='UPDATE')=>membershipAudit.push({id:String(++membershipAuditId),organization_id:row.organization_id,member_id:row.user_id,actor_id:account.id,action,previousRole:previous?.role||null,previousStatus:previous?.status||null,role:row.role,status:row.status,occurredAt:new Date().toISOString()});

    if(url.pathname==='/rest/v1/rpc/visible_organizations'){
      const input=await body(request),isUuid=value=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
      const rows=organizations.filter(orgVisible).filter(org=>(!input.organization_key||(isUuid(input.organization_key)?org.id===input.organization_key.toLowerCase():org.slug===input.organization_key))
        &&(!input.search_text||`${org.name} ${org.category} ${org.mission||''} ${org.description||''} ${org.institution_affiliation||''}`.toLowerCase().includes(input.search_text.toLowerCase()))
        &&(!input.category_filter||input.category_filter==='ALL'||org.category===input.category_filter)&&(!input.verified_only||org.verified_status==='VERIFIED')&&(!input.recruiting_only||(org.open_recruitment&&(org.is_public||org.verified_status==='VERIFIED')))
        &&(!input.after_name||org.name.toLowerCase().slice(0,100)>input.after_name.toLowerCase()||(org.name.toLowerCase().slice(0,100)===input.after_name.toLowerCase()&&org.id>input.after_id)))
        .sort((a,b)=>a.name.toLowerCase().slice(0,100).localeCompare(b.name.toLowerCase().slice(0,100))||a.id.localeCompare(b.id)).slice(0,input.page_size||12);
      return json(response,200,rows.map(org=>{const own=memberships.find(row=>row.organization_id===org.id&&row.user_id===account?.id),manage=canManageOrg(org.id),perms=own?.status==='ACTIVE'?getRolePerms(org.id,own.role):{manageMembersAndRoles:false,editOrganization:false,publishEventsAndPosts:false,viewFinance:false};return {
        id:org.id,slug:org.slug,name:org.name,category:org.category,orgType:org.org_type||'COMMUNITY',mission:org.mission||'',vision:org.vision||'',description:org.description||'',institutionAffiliation:org.institution_affiliation||'',logoUrl:org.logo_url||'',coverUrl:org.cover_url||'',websiteUrl:org.website_url||'',openRecruitment:org.open_recruitment,verifiedStatus:org.verified_status,isPublic:org.is_public||org.verified_status==='VERIFIED',memberCount:memberships.filter(row=>row.organization_id===org.id&&row.status==='ACTIVE').length,
        viewerRole:own?.role||null,viewerStatus:own?.status||null,viewerMembershipId:own?.id||null,viewerMembershipRevision:own?.revision||null,viewerPermissions:perms,canManage:manage,canManageRoles:membershipFor(org.id)?.role==='ORG_OWNER',revision:manage?org.revision:null,activeOwnerCount:canManageMembers(org.id)?memberships.filter(row=>row.organization_id===org.id&&row.status==='ACTIVE'&&row.role==='ORG_OWNER').length:null};}));
    }
    if(url.pathname==='/rest/v1/rpc/discoverable_promotion_organizations'){
      const input=await body(request);
      return json(response,200,organizations.filter(org=>org.org_type==='PROMOTION'&&orgVisible(org)&&(!input.search_text||org.name.toLowerCase().includes(input.search_text.toLowerCase()))).map(org=>{
        const own=memberships.find(row=>row.organization_id===org.id&&row.user_id===account?.id);
        return {id:org.id,slug:org.slug,name:org.name,category:org.category,mission:org.mission||'',openRecruitment:org.open_recruitment,isPublic:org.is_public||org.verified_status==='VERIFIED',verifiedStatus:org.verified_status,memberCount:memberships.filter(row=>row.organization_id===org.id&&row.status==='ACTIVE').length,viewerStatus:own?.status||null,viewerRole:own?.role||null,isActiveTag:Boolean(account&&profiles.get(account.id)?.promotion_org_id===org.id)};
      }));
    }
    if(url.pathname==='/rest/v1/rpc/visible_organization_events'){
      const input=await body(request);const rows=events.filter(event=>event.organization_id===input.target_organization&&visible(event)&&(!input.after_date||event.event_date>input.after_date||(event.event_date===input.after_date&&event.id>input.after_id))).sort((a,b)=>a.event_date.localeCompare(b.event_date)||a.id.localeCompare(b.id)).slice(0,input.page_size||12);
      return json(response,200,rows.map(event=>lifecycleEventProjection(event)));
    }
    if(url.pathname==='/rest/v1/rpc/event_reviews_page'){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event&&visible(event));
      if(!event)return json(response,200,null);
      const all=reviews.filter(review=>review.event_id===event.id);
      const rows=all.filter(review=>!input.before_created||review.created_at<input.before_created||(review.created_at===input.before_created&&review.id<input.before_id)).sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
      return json(response,200,{reviewCount:all.length,averageRating:all.length?all.reduce((sum,review)=>sum+review.rating,0)/all.length:null,
        hasReviewed:all.some(review=>review.user_id===account?.id),canReview:registrations.some(row=>row.event_id===event.id&&row.user_id===account?.id&&row.status==='COMPLETED'),
        reviews:rows.slice(0,input.page_size||10).map(review=>({id:review.id,rating:review.rating,comment:review.comment,createdAt:review.created_at,isOwn:review.user_id===account?.id,isVerifiedParticipant:true}))});
    }
    if(url.pathname==='/rest/v1/rpc/visible_journal'){
      const input=await body(request);const journal=journals.find(journal=>journal.id===input.journal_key);
      const event=events.find(event=>event.id===journal?.event_id);
      if(!journal||!event||!((journal.status==='PUBLISHED'&&visible(event))||canManage(event)))return json(response,200,null);
      const org=organizations.find(org=>org.id===event.organization_id);
      return json(response,200,{id:journal.id,eventId:event.id,eventTitle:event.title,organizationId:org.id,organizationName:org.name,isPublic:org.is_public||org.verified_status==='VERIFIED',organizerVerified:org.verified_status==='VERIFIED',
        title:journal.title,summary:journal.summary,content:journal.content,coverUrl:journal.cover_url,galleryUrls:journal.gallery_urls,metrics:journal.metrics,milestones:journal.milestones,sponsors:journal.sponsors,lessonsLearned:journal.lessons_learned,status:journal.status,publishedAt:journal.published_at,updatedAt:journal.updated_at,revision:journal.revision,canManage:Boolean(canManage(event))});
    }
    if(url.pathname==='/rest/v1/rpc/event_lifecycle'){
      const input=await body(request);
      return json(response,200,events.filter(event=>input.event_ids.includes(event.id)&&visible(event)).map(event=>lifecycleEventProjection(event,Boolean(input.include_details))));
    }
    if(url.pathname==='/rest/v1/rpc/visible_partners'){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event&&visible(event));
      if(!event)return json(response,200,[]);
      return json(response,200,partnerInvitations.filter(inv=>inv.event_id===event.id&&inv.status==='CONFIRMED').map(({id,event_id,organization_id,promoter_name,promoter_logo,promoter_type})=>({id,event_id,organization_id,promoter_name,promoter_logo,promoter_type})));
    }
    if(url.pathname==='/rest/v1/rpc/visible_partner_opportunities'){
      const input=await body(request);
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(new Date());
      const rows=events.filter(event=>visible(event)&&!event.cancelled_at&&event.event_date>=today).filter(event=>{
        const org=organizations.find(o=>o.id===event.organization_id);
        return (!input.category_filter||input.category_filter==='ALL'||event.category===input.category_filter)
          && (!input.needs_committee||(event.registration_roles||[]).includes('COMMITTEE_MEMBER'))
          && (!input.search_text||`${event.title} ${event.description} ${event.location} ${org.name}`.toLowerCase().includes(input.search_text.toLowerCase()));
      }).sort((a,b)=>a.event_date.localeCompare(b.event_date)||a.id.localeCompare(b.id)).slice(0,input.page_size||20);
      return json(response,200,rows.map(event=>{
        const org=organizations.find(o=>o.id===event.organization_id);
        const confirmed=partnerInvitations.filter(inv=>inv.event_id===event.id&&inv.status==='CONFIRMED');
        return {event_id:event.id,event_title:event.title,event_slug:event.slug,event_date:event.event_date,event_time:event.event_time,location:event.location,is_online:Boolean(event.is_online),category:event.category,fee:event.fee,max_participants:event.max_participants,registered_count:registrations.filter(r=>r.event_id===event.id&&!['WITHDRAWN','CANCELLED'].includes(r.status)).length,registration_roles:event.registration_roles,poster_url:event.poster_url||null,organization_id:org.id,organization_name:org.name,organization_slug:org.slug,organizer_verified:org.verified_status==='VERIFIED',confirmed_partner_count:confirmed.length,confirmed_partner_types:[...new Set(confirmed.map(c=>c.promoter_type))].sort()};
      }));
    }
    if(url.pathname==='/rest/v1/rpc/visible_events'){
      const input=await body(request);
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(new Date());
      const period=input.period_filter||'UPCOMING';
      const sorted=events.filter(visible).filter(event=>{
        const org=organizations.find(org=>org.id===event.organization_id);
        return (!input.event_key||event.id===input.event_key||event.slug===input.event_key)
          && (!input.search_text||`${event.title} ${event.description} ${event.location} ${org.name}`.toLowerCase().includes(input.search_text.toLowerCase()))
          && (!input.category_filter||input.category_filter==='ALL'||event.category===input.category_filter)
          && (!input.format_filter||input.format_filter==='ALL'||event.is_online===(input.format_filter==='ONLINE'))
          && (!input.fee_filter||input.fee_filter==='ALL'||(input.fee_filter==='FREE'?event.fee===0:event.fee>0))
          && (period==='ALL'||(period==='PAST'?event.event_date<today:event.event_date>=today))
          && (!input.after_date||(event.event_date===input.after_date?event.id>input.after_id:period==='PAST'?event.event_date<input.after_date:event.event_date>input.after_date));
      }).sort((a,b)=>(period==='PAST'?-1:1)*a.event_date.localeCompare(b.event_date)||a.id.localeCompare(b.id));
      return json(response,200,sorted.slice(0,input.page_size||12).map(event=>lifecycleEventProjection(event,Boolean(input.event_key))));
    }
    if(url.pathname==='/rest/v1/rpc/event_discovery_meta'){
      const input=await body(request);const ids=input.event_ids||[];
      return json(response,200,events.filter(ev=>ids.includes(ev.id)&&visible(ev)).map(ev=>{
        const et=entityTags.filter(item=>item.entityType==='EVENT'&&item.entityId===ev.id);
        return {
          id:ev.id,
          tags:et.map(item=>item.slug),
          tagDetails:et.map(item=>({slug:item.slug,name:item.name})),
          bookmarked:Boolean(account&&eventBookmarks.some(b=>b.eventId===ev.id&&b.userId===account.id)),
          bookmarkCount:eventBookmarks.filter(b=>b.eventId===ev.id).length,
        };
      }));
    }
    if(url.pathname==='/rest/v1/rpc/search_tags'||url.pathname==='/rest/v1/rpc/trending_tags'){
      const input=await body(request);const q=String(input.query_text||'').trim().toLowerCase();const lim=Math.min(Number(input.page_size||24),60);
      const isTrending=url.pathname.endsWith('/trending_tags');
      const items=tagDefinitions.map(td=>{
        const eventCount=events.filter(ev=>!ev.cancelled_at&&visible(ev)&&(entityTags.some(et=>et.entityType==='EVENT'&&et.entityId===ev.id&&et.slug===td.slug)||normalizeFixtureSlug(ev.category)===td.slug)).length;
        const orgCount=organizations.filter(org=>orgVisible(org)&&(entityTags.some(et=>et.entityType==='ORGANIZATION'&&et.entityId===org.id&&et.slug===td.slug)||normalizeFixtureSlug(org.category)===td.slug)).length;
        return {id:td.id,slug:td.slug,name:td.name,categoryDomain:td.category_domain,description:td.description,eventCount,orgCount,postCount:0,activityScore:eventCount*3+orgCount*2};
      }).filter(item=>(!q||item.name.toLowerCase().includes(q)||item.slug.includes(normalizeFixtureSlug(q)))&&(!isTrending||item.activityScore>0))
        .sort((a,b)=>b.activityScore-a.activityScore||a.name.localeCompare(b.name)).slice(0,lim);
      return json(response,200,items);
    }
    if(url.pathname==='/rest/v1/rpc/discover_tag_hub'){
      const input=await body(request);const norm=normalizeFixtureSlug(input.tag_slug);
      if(!norm)return json(response,400,{code:'22023'});
      const td=tagDefinitions.find(item=>item.slug===norm);
      const matchedEvents=events.filter(ev=>!ev.cancelled_at&&visible(ev)&&(entityTags.some(et=>et.entityType==='EVENT'&&et.entityId===ev.id&&et.slug===norm)||normalizeFixtureSlug(ev.category)===norm))
        .map(ev=>({...lifecycleEventProjection(ev,false),tags:entityTags.filter(et=>et.entityType==='EVENT'&&et.entityId===ev.id).map(et=>et.slug),bookmarked:Boolean(account&&eventBookmarks.some(b=>b.eventId===ev.id&&b.userId===account.id))}));
      const matchedOrgs=organizations.filter(org=>orgVisible(org)&&(normalizeFixtureSlug(org.category)===norm||matchedEvents.some(ev=>ev.organization_id===org.id)))
        .map(org=>({id:org.id,name:org.name,slug:org.slug,logoUrl:org.logo_url||null,category:org.category,description:org.mission||org.description||'',verifiedStatus:org.verified_status,isRecruiting:Boolean(org.open_recruitment),memberCount:memberships.filter(m=>m.organization_id===org.id&&m.status==='ACTIVE').length}));
      const relSet=new Set();for(const [a,b] of tagRelations){if(a===norm)relSet.add(b);if(b===norm)relSet.add(a);}
      const relatedTags=[...relSet].map(s=>{const found=tagDefinitions.find(t=>t.slug===s);return {slug:s,name:found?.name||s,usageCount:found?.usage_count||0};});
      return json(response,200,{slug:norm,name:td?.name||norm,categoryDomain:td?.category_domain||null,description:td?.description||null,exists:Boolean(td),events:matchedEvents,organizations:matchedOrgs,posts:[],relatedTags});
    }
    if(url.pathname==='/rest/v1/rpc/get_profile_avatar'){
      const input=await body(request);
      const found=profileAvatars.find(a=>a.id===input.avatar_id)||null;
      return json(response,200,found?{id:found.id,mimeType:found.mimeType,contentBase64:found.contentBase64}:null);
    }
    if(!account)return json(response,401,{code:'session_not_found',msg:'Session not found'});
    if(url.pathname==='/rest/v1/rpc/upload_profile_avatar'){
      const input=await body(request,3500000);
      if(!['image/png','image/jpeg','image/webp'].includes(input.p_mime_type)||input.p_size_bytes<1||input.p_size_bytes>2097152){
        return json(response,400,{code:'22023'});
      }
      const avatarId=randomUUID();
      profileAvatars.push({id:avatarId,userId:account.id,mimeType:input.p_mime_type,contentBase64:input.p_content_base64,sizeBytes:input.p_size_bytes,createdAt:new Date().toISOString()});
      return json(response,200,avatarId);
    }
    if(url.pathname==='/auth/v1/user')return authRevoked.has(token)?json(response,401,{code:'bad_jwt',msg:'Session revoked'}):json(response,200,account);
    if(url.pathname==='/auth/v1/logout'){sessions.delete(token);response.writeHead(204);return response.end();}
    if(url.pathname==='/rest/v1/rpc/ensure_profile')return json(response,200,null);
    if(url.pathname==='/rest/v1/profiles'&&url.searchParams.get('id')===`eq.${account.id}`)return json(response,200,profiles.get(account.id));
    if(url.pathname==='/rest/v1/rpc/save_profile_settings'){
      const input=await body(request);const row=profiles.get(account.id);const document=input.document;
      if(input.expected_revision!==row.profile_revision)return json(response,409,{code:'40001'});
      if([...profiles.values()].some(other=>other.id!==account.id&&other.handle.toLowerCase()===document.handle.toLowerCase()))return json(response,409,{code:'23505'});
      Object.assign(row,{full_name:document.fullName,handle:document.handle,role_title:document.headline,bio:document.bio,institution_affiliation:document.institutionAffiliation,academic_year:document.academicYear,
        avatar_url:document.avatarUrl||null,cover_photo_url:document.coverPhotoUrl||null,skills:document.skills,event_preferences:document.eventPreferences,social_links:document.socialLinks,field_visibility:document.fieldVisibility,
        email_notifications:document.emailNotifications,is_discoverable:document.isDiscoverable,profile_revision:row.profile_revision+1,updated_at:new Date().toISOString()});
      return json(response,200,row);
    }
    if(url.pathname==='/rest/v1/event_registrations')return json(response,200,registrations.filter(row=>row.user_id===account.id&&url.searchParams.get('user_id')===`eq.${account.id}`&&url.searchParams.get('event_id')===`eq.${row.event_id}`).map(row=>({id:row.id})));
    if(url.pathname==='/rest/v1/org_memberships'&&url.searchParams.get('user_id')===`eq.${account.id}`)return json(response,200,memberships.filter(membership=>membership.user_id===account.id));
    if(url.pathname==='/rest/v1/org_role_permissions'){
      const rows=[];for(const [k,v] of orgRolePermissions.entries()){const [oid,role]=k.split(':');if(membershipFor(oid))rows.push({organization_id:oid,role,manage_members_and_roles:v.manageMembersAndRoles,edit_organization:v.editOrganization,publish_events_and_posts:v.publishEventsAndPosts,view_finance:v.viewFinance,updated_at:new Date().toISOString()});}
      return json(response,200,rows);
    }
    if(url.pathname==='/rest/v1/fundraising_campaigns'){
      const orgFilter=url.searchParams.get('organization_id')?.replace(/^eq\./,'');
      const m=orgFilter?membershipFor(orgFilter):null;
      if(!m||!getRolePerms(orgFilter,m.role).viewFinance)return json(response,403,{code:'42501'});
      return json(response,200,[]);
    }
    if(url.pathname==='/rest/v1/organizations')return json(response,200,organizations.filter(organization=>url.searchParams.get('id')?.includes(organization.id)&&orgVisible(organization)));
    if(url.pathname==='/rest/v1/rpc/save_organization_profile'){
      const input=await body(request),org=organizations.find(org=>org.id===input.target_organization);
      if(!org)return json(response,404,{code:'P0002'});if(!canEditOrg(org.id))return json(response,403,{code:'42501'});
      if(org.revision!==input.expected_revision)return json(response,409,{code:'40001'});
      const document=input.document;Object.assign(org,{name:document.name,category:document.category,mission:document.mission,vision:document.vision,description:document.description,institution_affiliation:document.institutionAffiliation,logo_url:document.logoUrl||null,cover_url:document.coverUrl||null,website_url:document.websiteUrl||null,open_recruitment:document.openRecruitment,revision:org.revision+1});return json(response,200,org);
    }
    if(url.pathname==='/rest/v1/rpc/organization_role_permissions'){
      const input=await body(request);if(!membershipFor(input.target_organization))return json(response,403,{code:'42501'});
      return json(response,200,['ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','INSTITUTION_ADMIN','ORG_MEMBER'].map(r=>({role:r,locked:r==='ORG_OWNER',...getRolePerms(input.target_organization,r)})));
    }
    if(url.pathname==='/rest/v1/rpc/set_org_role_permission'){
      const input=await body(request);if(membershipFor(input.target_organization)?.role!=='ORG_OWNER')return json(response,403,{code:'42501'});
      if(input.target_role==='ORG_OWNER')return json(response,409,{code:'23514'});
      orgRolePermissions.set(`${input.target_organization}:${input.target_role}`,{manageMembersAndRoles:input.can_manage_members,editOrganization:input.can_edit_org,publishEventsAndPosts:input.can_publish,viewFinance:input.can_view_finance});
      return json(response,200,['ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','INSTITUTION_ADMIN','ORG_MEMBER'].map(r=>({role:r,locked:r==='ORG_OWNER',...getRolePerms(input.target_organization,r)})));
    }
    if(url.pathname==='/rest/v1/rpc/organization_members'){
      const input=await body(request);if(!canManageMembers(input.target_organization))return json(response,403,{code:'42501'});
      return json(response,200,memberships.filter(row=>row.organization_id===input.target_organization&&(!input.status_filter||input.status_filter==='ALL'||row.status===input.status_filter)&&(!input.after_id||row.id>input.after_id)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,input.page_size||50).map(row=>({id:row.id,name:visibleProfile(row.user_id)?.fullName||'Private member',isPersonalVerified:Boolean(visibleProfile(row.user_id)&&profiles.get(row.user_id)?.is_personal_verified),role:row.role,status:row.status,revision:row.revision,joinedAt:row.joined_at})));
    }
    if(url.pathname==='/rest/v1/rpc/organization_membership_history'){
      const input=await body(request);if(!canManageMembers(input.target_organization))return json(response,403,{code:'42501'});
      return json(response,200,membershipAudit.filter(row=>row.organization_id===input.target_organization&&(!input.before_id||BigInt(row.id)<BigInt(input.before_id))).sort((a,b)=>Number(BigInt(b.id)-BigInt(a.id))).slice(0,input.page_size||20).map(row=>({id:row.id,memberName:visibleProfile(row.member_id)?.fullName||'Private member',actorName:visibleProfile(row.actor_id)?.fullName||'Private account',action:row.action,previousRole:row.previousRole,previousStatus:row.previousStatus,role:row.role,status:row.status,occurredAt:row.occurredAt})));
    }
    if(url.pathname==='/rest/v1/rpc/change_own_membership'){
      const input=await body(request),org=organizations.find(org=>org.id===input.target_organization);if(!org)return json(response,404,{code:'P0002'});
      let row=memberships.find(row=>row.organization_id===org.id&&row.user_id===account.id);const previous=row?{...row}:null;
      if(input.membership_action==='REQUEST'){
        if(row&&['ACTIVE','PENDING'].includes(row.status))return json(response,200,row);
        if(!(org.is_public||org.verified_status==='VERIFIED')||!org.open_recruitment)return json(response,409,{code:'23514'});
        if(row){row.role='ORG_MEMBER';row.status='PENDING';row.revision++;}
        else{row={id:randomUUID(),organization_id:org.id,user_id:account.id,role:'ORG_MEMBER',status:'PENDING',revision:1,joined_at:new Date().toISOString()};memberships.push(row);}
      }else if(['WITHDRAW','LEAVE'].includes(input.membership_action)){
        if(!row)return json(response,404,{code:'P0002'});if(row.status==='INACTIVE')return json(response,200,row);
        if(row.status!==(input.membership_action==='WITHDRAW'?'PENDING':'ACTIVE'))return json(response,409,{code:'23514'});
        if(row.role==='ORG_OWNER'&&memberships.filter(member=>member.organization_id===org.id&&member.role==='ORG_OWNER'&&member.status==='ACTIVE').length===1)return json(response,409,{code:'23514'});
        row.status='INACTIVE';row.revision++;
      }else return json(response,400,{code:'22023'});
      recordMembership(row,previous,previous?'UPDATE':'INSERT');return json(response,200,row);
    }
    if(url.pathname==='/rest/v1/rpc/review_organization_membership'){
      const input=await body(request);if(!canManageMembers(input.target_organization))return json(response,403,{code:'42501'});
      const row=memberships.find(row=>row.id===input.membership&&row.organization_id===input.target_organization);if(!row)return json(response,404,{code:'P0002'});
      const owner=membershipFor(input.target_organization)?.role==='ORG_OWNER';if(!owner&&row.role!=='ORG_MEMBER')return json(response,403,{code:'42501'});
      if(row.revision!==input.expected_revision)return json(response,409,{code:'40001'});const previous={...row};
      const removesOwner=row.role==='ORG_OWNER'&&row.status==='ACTIVE'&&((input.review_action==='CHANGE_ROLE'&&input.new_role!=='ORG_OWNER')||input.review_action==='REMOVE');
      if(removesOwner&&memberships.filter(member=>member.organization_id===row.organization_id&&member.role==='ORG_OWNER'&&member.status==='ACTIVE').length===1)return json(response,409,{code:'23514'});
      if(['APPROVE','DECLINE'].includes(input.review_action)&&row.status==='PENDING'){row.role='ORG_MEMBER';row.status=input.review_action==='APPROVE'?'ACTIVE':'INACTIVE';}
      else if(input.review_action==='REMOVE'&&row.status==='ACTIVE')row.status='INACTIVE';
      else if(input.review_action==='CHANGE_ROLE'&&row.status==='ACTIVE'){if(!owner)return json(response,403,{code:'42501'});row.role=input.new_role;}
      else return json(response,409,{code:'23514'});
      row.revision++;recordMembership(row,previous);return json(response,200,row);
    }
    if(url.pathname==='/rest/v1/event_journals')return json(response,200,journals.filter(journal=>url.searchParams.get('event_id')===`eq.${journal.event_id}`&&canManage(events.find(event=>event.id===journal.event_id))).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).map(journal=>({id:journal.id})).slice(0,1));
    if(['/rest/v1/rpc/save_event_details','/rest/v1/rpc/cancel_event'].includes(url.pathname)){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event);
      if(!event)return json(response,404,{code:'P0002'});
      if(!canManage(event))return json(response,403,{code:'42501'});
      const cancelling=url.pathname.endsWith('/cancel_event');
      if(cancelling&&event.cancelled_at&&event.cancellation_reason===input.reason.trim())return json(response,200,event);
      if((event.revision||1)!==input.expected_revision)return json(response,409,{code:'40001'});
      if(event.cancelled_at)return json(response,409,{code:'23514'});
      if(cancelling){
        event.cancelled_at=new Date().toISOString();event.cancelled_by=account.id;event.cancellation_reason=input.reason.trim();
        registrations.filter(row=>row.event_id===event.id&&['UPCOMING','ONGOING'].includes(row.status)).forEach(row=>{row.status='CANCELLED';});
      }else{
        const doc=input.document;const active=registrations.filter(row=>row.event_id===event.id&&!['WITHDRAWN','CANCELLED'].includes(row.status));
        const starts=Date.parse(doc.date+'T'+doc.time+':00+07:00');
        const oldStarts=Date.parse(event.event_date+'T'+event.event_time.slice(0,5)+':00+07:00');
        if(doc.maxParticipants<active.length||(active.length&&doc.fee!==event.fee)||Date.parse(doc.registrationDeadline)>starts||
          ((doc.date!==event.event_date||doc.time!==event.event_time.slice(0,5))&&(starts<=Date.now()||oldStarts<=Date.now()||active.some(row=>['ONGOING','COMPLETED'].includes(row.status)))))return json(response,409,{code:'23514'});
        Object.assign(event,{title:doc.title,description:doc.description,category:doc.category,event_date:doc.date,event_time:doc.time,location:doc.location,is_online:doc.isOnline,registration_deadline:doc.registrationDeadline,fee:doc.fee,max_participants:doc.maxParticipants,registration_roles:doc.registrationRoles,poster_url:doc.posterUrl||null});
      }
      event.revision=(event.revision||1)+1;return json(response,200,event);
    }
    if(url.pathname==='/rest/v1/rpc/event_attendance'){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event);
      if(!canManage(event))return json(response,403,{code:'42501'});
      return json(response,200,registrations.filter(row=>row.event_id===event.id&&(!input.after_id||row.id>input.after_id)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,input.page_size||50).map(row=>({id:row.id,participant_name:[user,otherUser].find(user=>user.id===row.user_id)?.user_metadata.full_name||'Private participant',role:row.role,status:row.status,registered_at:row.registered_at,completed_at:row.completed_at||null})));
    }
    if(url.pathname==='/rest/v1/rpc/complete_event_participation'){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event);
      if(!canManage(event))return json(response,403,{code:'42501'});
      if(event.cancelled_at||Date.parse(`${event.event_date}T${event.event_time}:00+07:00`)>Date.now())return json(response,409,{code:'23514'});
      const row=registrations.find(row=>row.id===input.registration&&row.event_id===event.id);
      if(!row)return json(response,404,{code:'P0002'});
      if(row.status==='COMPLETED')return json(response,200,row);
      if(!['UPCOMING','ONGOING'].includes(row.status))return json(response,409,{code:'23514'});
      row.status='COMPLETED';row.completed_at=new Date().toISOString();row.completed_by=account.id;return json(response,200,row);
    }
    if(url.pathname==='/rest/v1/rpc/submit_event_review'){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event&&visible(event));
      if(!event||!registrations.some(row=>row.event_id===event.id&&row.user_id===account.id&&row.status==='COMPLETED'))return json(response,403,{code:'42501'});
      const previous=reviews.find(review=>review.event_id===event.id&&review.user_id===account.id);
      if(previous)return Object.entries(input.review_data).every(([key,value])=>previous[key]===value)?json(response,200,previous):json(response,409,{code:'23505'});
      const review={...input.review_data,id:randomUUID(),event_id:event.id,organization_id:event.organization_id,user_id:account.id,is_verified_participant:true,created_at:new Date().toISOString()};reviews.push(review);return json(response,200,review);
    }
    if(url.pathname==='/rest/v1/rpc/save_event_journal'){
      const input=await body(request);const event=events.find(event=>event.id===input.target_event);
      if(!canManage(event))return json(response,403,{code:'42501'});
      let journal=journals.find(journal=>journal.id===input.target_journal&&journal.event_id===event.id);
      if(input.target_journal&&!journal)return json(response,404,{code:'P0002'});
      if(journal&&journal.revision!==input.expected_revision)return json(response,409,{code:'40001'});
      if(!journal){
        if(journals.some(journal=>journal.event_id===event.id))return json(response,409,{code:'23505'});
        journal={id:randomUUID(),event_id:event.id,organization_id:event.organization_id,author_id:account.id,created_at:new Date().toISOString(),published_at:null,revision:1};journals.push(journal);
      }
      const doc=input.document;
      Object.assign(journal,{title:doc.title,summary:doc.summary,content:doc.content,cover_url:doc.coverUrl||null,gallery_urls:doc.galleryUrls,metrics:doc.metrics,milestones:doc.milestones,sponsors:doc.sponsors,lessons_learned:doc.lessonsLearned,status:doc.status,updated_at:new Date().toISOString(),revision:journal.revision+1});
      if(doc.status==='PUBLISHED'){journal.published_at ||= new Date().toISOString();event.journal_id=journal.id;event.revision=(event.revision||1)+1;}
      return json(response,200,journal);
    }
    if(url.pathname==='/rest/v1/rpc/create_organization'){
      const input=await body(request);
      if(organizations.some(organization=>organization.slug===input.org_slug))return json(response,409,{code:'23505',message:'Duplicate slug'});
      const organization={id:randomUUID(),name:input.org_name,slug:input.org_slug,category:input.org_category,created_by:account.id,verified_status:'NOT_VERIFIED',is_public:false,open_recruitment:false,revision:1};
      organizations.push(organization);
      const member={id:randomUUID(),organization_id:organization.id,user_id:account.id,role:'ORG_OWNER',status:'ACTIVE',revision:1,joined_at:new Date().toISOString()};memberships.push(member);recordMembership(member,null,'INSERT');
      return json(response,200,organization);
    }
    if(url.pathname==='/rest/v1/rpc/set_organization_visibility'){
      const input=await body(request);
      const org=organizations.find(org=>org.id===input.target_organization);
      if(!org)return json(response,404,{code:'P0002'});
      if(!['ORG_OWNER','ORG_ADMIN'].includes(membershipFor(org.id)?.role))return json(response,403,{code:'42501'});
      if(!input.make_public&&org.verified_status==='VERIFIED')return json(response,409,{code:'23514'});
      org.is_public=input.make_public;org.revision++;return json(response,200,org);
    }
    if(url.pathname==='/rest/v1/events'&&request.method==='POST'){
      const input=await body(request);
      if(!['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(membershipFor(input.organization_id)?.role))return json(response,403,{code:'42501'});
      if(events.some(event=>event.slug===input.slug))return json(response,409,{code:'23505'});
      const event={...input,id:randomUUID(),revision:1,cancelled_at:null,cancelled_by:null,cancellation_reason:null};events.push(event);return json(response,201,{id:event.id,slug:event.slug});
    }
    if(['/rest/v1/rpc/register_for_event','/rest/v1/rpc/withdraw_from_event'].includes(url.pathname)){
      const input=await body(request);
      const event=events.find(event=>event.id===input.target_event&&visible(event));
      if(!event)return json(response,404,{code:'P0002'});
      let own=registrations.find(row=>row.event_id===event.id&&row.user_id===account.id);
      if(url.pathname.endsWith('/withdraw_from_event')){
        if(!own)return json(response,404,{code:'P0002'});
        if(own.status==='WITHDRAWN')return json(response,200,own);
        if(own.status!=='UPCOMING')return json(response,409,{code:'23514'});
        own.status='WITHDRAWN';return json(response,200,own);
      }
      if(event.cancelled_at)return json(response,409,{code:'23514'});
      if(own&&!['WITHDRAWN','CANCELLED'].includes(own.status))return json(response,200,own);
      if(Date.parse(event.registration_deadline)<=Date.now()||!event.registration_roles.includes(input.participation_role)
        ||registrations.filter(row=>row.event_id===event.id&&!['WITHDRAWN','CANCELLED'].includes(row.status)).length>=event.max_participants)return json(response,409,{code:'23514'});
      if(own){own.role=input.participation_role;own.status='UPCOMING';}
      else{own={id:randomUUID(),event_id:event.id,user_id:account.id,role:input.participation_role,status:'UPCOMING',registered_at:new Date().toISOString()};registrations.push(own);}
      return json(response,200,own);
    }
    if(url.pathname==='/rest/v1/rpc/invite_event_partner'){
      const input=await body(request),event=events.find(e=>e.id===input.target_event);
      if(!event)return json(response,404,{code:'P0002'});
      if(!canManage(event))return json(response,403,{code:'42501'});
      if(event.cancelled_at)return json(response,409,{code:'23514'});
      let name=String(input.partner_name||'').trim(),logo=null;
      if(input.target_organization){
        if(input.target_organization===event.organization_id)return json(response,409,{code:'23514'});
        const targetOrg=organizations.find(o=>o.id===input.target_organization&&orgVisible(o));
        if(!targetOrg)return json(response,404,{code:'P0002'});
        if(partnerInvitations.some(inv=>inv.event_id===event.id&&inv.organization_id===targetOrg.id&&['UNCONFIRMED','CONFIRMED'].includes(inv.status)))return json(response,409,{code:'23505'});
        name=targetOrg.name;logo=targetOrg.logo_url||null;
      }else if(name.length<2)return json(response,400,{code:'22023'});
      else if(partnerInvitations.some(inv=>inv.event_id===event.id&&!inv.organization_id&&inv.promoter_name.toLowerCase()===name.toLowerCase()&&['UNCONFIRMED','CONFIRMED'].includes(inv.status)))return json(response,409,{code:'23505'});
      const inv={id:randomUUID(),event_id:event.id,organization_id:input.target_organization||null,promoter_name:name,promoter_logo:logo,promoter_type:input.partner_type,status:'UNCONFIRMED',invited_at:new Date().toISOString(),responded_at:null,notes:input.partner_notes||null,contact_email:input.partner_contact||null};
      partnerInvitations.push(inv);return json(response,200,inv);
    }
    if(url.pathname==='/rest/v1/rpc/event_partner_invitations'){
      const input=await body(request),event=events.find(e=>e.id===input.target_event);
      if(!canManage(event))return json(response,403,{code:'42501'});
      return json(response,200,partnerInvitations.filter(inv=>inv.event_id===event.id));
    }
    if(url.pathname==='/rest/v1/rpc/organization_partner_invitations'){
      const input=await body(request);if(!canManageOrg(input.target_organization))return json(response,403,{code:'42501'});
      return json(response,200,partnerInvitations.filter(inv=>inv.organization_id===input.target_organization).map(inv=>{const ev=events.find(e=>e.id===inv.event_id);const host=organizations.find(o=>o.id===ev?.organization_id);return {id:inv.id,event_id:inv.event_id,event_title:ev?.title||'',event_date:ev?.event_date||'',event_location:ev?.location||'',host_organization_id:host?.id||'',host_organization_name:host?.name||'',host_organization_slug:host?.slug||'',promoter_type:inv.promoter_type,status:inv.status,invited_at:inv.invited_at,responded_at:inv.responded_at,notes:inv.notes};}));
    }
    if(url.pathname==='/rest/v1/rpc/respond_to_partner'){
      const input=await body(request),inv=partnerInvitations.find(row=>row.id===input.invitation);
      if(!inv)return json(response,404,{code:'P0002'});
      if(!inv.organization_id||!canManageOrg(inv.organization_id))return json(response,403,{code:'42501'});
      if(!['CONFIRMED','REJECTED'].includes(input.response))return json(response,400,{code:'22023'});
      if(inv.status===input.response)return json(response,200,inv);
      if(inv.status!=='UNCONFIRMED')return json(response,409,{code:'23514'});
      inv.status=input.response;inv.responded_at=new Date().toISOString();
      return json(response,200,inv);
    }
    if(url.pathname==='/rest/v1/rpc/set_promoter_status'){
      const input=await body(request),p=profiles.get(account.id);
      p.is_promoter=Boolean(input.enable);if(!p.is_promoter)p.promotion_org_id=null;
      return json(response,200,{isPromoter:p.is_promoter,promotionOrgId:p.promotion_org_id});
    }
    if(url.pathname==='/rest/v1/rpc/create_promotion_organization'){
      const input=await body(request);
      if(organizations.some(o=>o.slug===input.org_slug))return json(response,409,{code:'23505'});
      const org={id:randomUUID(),name:input.org_name,slug:input.org_slug,category:input.org_category||'Event Promotion & Media',org_type:'PROMOTION',created_by:account.id,verified_status:'NOT_VERIFIED',is_public:true,open_recruitment:true,revision:1};
      organizations.push(org);
      const member={id:randomUUID(),organization_id:org.id,user_id:account.id,role:'ORG_OWNER',status:'ACTIVE',revision:1,joined_at:new Date().toISOString()};
      memberships.push(member);
      const p=profiles.get(account.id);p.is_promoter=true;p.promotion_org_id=org.id;
      return json(response,200,org);
    }
    if(url.pathname==='/rest/v1/rpc/set_active_promotion_organization'){
      const input=await body(request),p=profiles.get(account.id);
      if(!input.target_organization){p.promotion_org_id=null;return json(response,200,{isPromoter:p.is_promoter,promotionOrgId:null,promotionOrgName:null});}
      const org=organizations.find(o=>o.id===input.target_organization&&o.org_type==='PROMOTION');
      if(!org)return json(response,404,{code:'P0002'});
      if(!membershipFor(org.id))return json(response,403,{code:'42501'});
      p.is_promoter=true;p.promotion_org_id=org.id;
      return json(response,200,{isPromoter:true,promotionOrgId:org.id,promotionOrgName:org.name});
    }
    if(url.pathname==='/rest/v1/rpc/discoverable_collaboration_targets'){
      return json(response,200,organizations.filter(o=>(o.org_type||'COMMUNITY')==='COMMUNITY'&&(o.is_public||o.verified_status==='VERIFIED')).map(o=>({
        id:o.id,slug:o.slug,name:o.name,category:o.category,mission:o.mission||'',verifiedStatus:o.verified_status,
        leaders:memberships.filter(m=>m.organization_id===o.id&&m.status==='ACTIVE'&&['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(m.role)).map(m=>({userId:m.user_id,name:profiles.get(m.user_id)?.full_name||'Leader',role:m.role,isPersonalVerified:Boolean(profiles.get(m.user_id)?.is_personal_verified)})),
      })));
    }
    if(url.pathname==='/rest/v1/rpc/send_collaboration_request'){
      const input=await body(request),p=profiles.get(account.id);
      if(!p.is_promoter)return json(response,403,{code:'42501'});
      const org=organizations.find(o=>o.id===input.target_organization&&(o.is_public||o.verified_status==='VERIFIED'));
      if(!org)return json(response,404,{code:'P0002'});
      if(collaborationRequests.some(r=>r.promoter_user_id===account.id&&r.target_organization_id===org.id&&r.status==='PENDING'))return json(response,409,{code:'23505'});
      const req={id:randomUUID(),promoter_user_id:account.id,promoter_org_id:p.promotion_org_id,target_organization_id:org.id,target_member_user_id:input.target_member||null,title:input.proposal_title,proposal_type:input.proposal_type,message:input.proposal_message,status:'PENDING',reviewer_user_id:null,review_notes:null,created_at:new Date().toISOString(),responded_at:null,revision:1};
      collaborationRequests.push(req);return json(response,200,req);
    }
    if(url.pathname==='/rest/v1/rpc/withdraw_collaboration_request'){
      const input=await body(request),req=collaborationRequests.find(r=>r.id===input.request_id);
      if(!req)return json(response,404,{code:'P0002'});
      if(req.promoter_user_id!==account.id)return json(response,403,{code:'42501'});
      if(req.status==='WITHDRAWN')return json(response,200,req);
      if(req.revision!==input.expected_revision)return json(response,409,{code:'40001'});
      if(req.status!=='PENDING')return json(response,409,{code:'23514'});
      req.status='WITHDRAWN';req.responded_at=new Date().toISOString();req.revision++;
      return json(response,200,req);
    }
    if(url.pathname==='/rest/v1/rpc/review_collaboration_request'){
      const input=await body(request),req=collaborationRequests.find(r=>r.id===input.request_id);
      if(!req)return json(response,404,{code:'P0002'});
      if(!canManageMembers(req.target_organization_id))return json(response,403,{code:'42501'});
      if(req.revision!==input.expected_revision)return json(response,409,{code:'40001'});
      if(req.status!=='PENDING')return json(response,409,{code:'23514'});
      req.status=input.decision;req.reviewer_user_id=account.id;req.review_notes=input.notes||null;req.responded_at=new Date().toISOString();req.revision++;
      return json(response,200,req);
    }
    if(url.pathname==='/rest/v1/rpc/promoter_collaboration_requests'){
      return json(response,200,collaborationRequests.filter(r=>r.promoter_user_id===account.id).map(r=>{
        const target=organizations.find(o=>o.id===r.target_organization_id);
        const promo=organizations.find(o=>o.id===r.promoter_org_id);
        const member=r.target_member_user_id?profiles.get(r.target_member_user_id):null;
        return {id:r.id,title:r.title,proposalType:r.proposal_type,message:r.message,status:r.status,reviewNotes:r.review_notes,revision:r.revision,createdAt:r.created_at,respondedAt:r.responded_at,promoterOrgName:promo?.name||null,targetOrganizationId:target.id,targetOrganizationName:target.name,targetOrganizationSlug:target.slug,targetMemberName:member?.full_name||null};
      }));
    }
    if(url.pathname==='/rest/v1/rpc/organization_collaboration_requests'){
      const input=await body(request);if(!canManageMembers(input.target_organization))return json(response,403,{code:'42501'});
      return json(response,200,collaborationRequests.filter(r=>r.target_organization_id===input.target_organization).map(r=>{
        const p=profiles.get(r.promoter_user_id),promo=organizations.find(o=>o.id===r.promoter_org_id),tm=r.target_member_user_id?profiles.get(r.target_member_user_id):null;
        return {id:r.id,title:r.title,proposalType:r.proposal_type,message:r.message,status:r.status,reviewNotes:r.review_notes,revision:r.revision,createdAt:r.created_at,respondedAt:r.responded_at,promoterName:visibleProfile(r.promoter_user_id)?.fullName||'Private promoter',promoterPersonalVerified:Boolean(p?.is_personal_verified),promoterOrgName:promo?.name||null,promoterOrgSlug:promo?.slug||null,targetMemberName:tm?.full_name||null};
      }));
    }
    if(url.pathname==='/rest/v1/rpc/own_personal_verification'||url.pathname==='/rest/v1/rpc/submit_personal_verification'){
      const buildOwn=()=>{
        const app=personalVerificationApps.find(a=>a.user_id===account.id)||null;
        const p=profiles.get(account.id);
        return {isPersonalVerified:Boolean(p?.is_personal_verified),application:app?{id:app.id,legalName:app.legal_name,affiliationLabel:app.affiliation_label,affiliationRole:app.affiliation_role,evidenceSummary:app.evidence_summary,status:app.status,reviewerNotes:app.reviewer_notes,submittedAt:app.submitted_at,reviewedAt:app.reviewed_at,revision:app.revision}:null,
          documents:app?personalVerificationDocs.filter(d=>d.application_id===app.id).map(d=>({id:d.id,fileName:d.file_name,mimeType:d.mime_type,sizeBytes:d.size_bytes,uploadedAt:d.uploaded_at})):[],
          history:app?personalVerificationDecisions.filter(h=>h.application_id===app.id).map(h=>({id:h.id,previousStatus:h.previous_status,status:h.status,notes:h.notes,createdAt:h.created_at,reviewerLabel:h.reviewer_id?'Platform administrator':'Applicant submission'})):[]};
      };
      if(url.pathname.endsWith('/own_personal_verification'))return json(response,200,buildOwn());
      const input=await body(request);
      let app=personalVerificationApps.find(a=>a.user_id===account.id);
      if(app&&['VERIFIED','PENDING'].includes(app.status))return json(response,409,{code:'23514'});
      const prev=app?.status||'NOT_VERIFIED';
      if(app){Object.assign(app,{legal_name:input.legal_name,affiliation_label:input.affiliation_label,affiliation_role:input.affiliation_role,evidence_summary:input.evidence_summary||'',status:'PENDING',reviewer_notes:null,reviewed_by:null,reviewed_at:null,submitted_at:new Date().toISOString(),revision:app.revision+1});for(let i=personalVerificationDocs.length-1;i>=0;i--)if(personalVerificationDocs[i].application_id===app.id)personalVerificationDocs.splice(i,1);}
      else{app={id:randomUUID(),user_id:account.id,legal_name:input.legal_name,affiliation_label:input.affiliation_label,affiliation_role:input.affiliation_role,evidence_summary:input.evidence_summary||'',status:'PENDING',reviewer_notes:null,reviewed_by:null,reviewed_at:null,submitted_at:new Date().toISOString(),revision:1};personalVerificationApps.push(app);}
      for(const d of input.documents)personalVerificationDocs.push({id:randomUUID(),application_id:app.id,user_id:account.id,file_name:d.fileName,mime_type:d.mimeType,size_bytes:d.sizeBytes,content_base64:d.contentBase64,uploaded_at:new Date().toISOString()});
      personalVerificationDecisions.unshift({id:randomUUID(),application_id:app.id,reviewer_id:null,previous_status:prev,status:'PENDING',notes:'Applicant submitted private identity and affiliation evidence.',created_at:new Date().toISOString()});
      return json(response,200,buildOwn());
    }
    if(url.pathname==='/rest/v1/rpc/platform_personal_verification_queue'){
      if(profiles.get(account.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const input=await body(request);
      return json(response,200,personalVerificationApps.filter(a=>!input.status_filter||input.status_filter==='ALL'||a.status===input.status_filter).map(a=>{
        const p=profiles.get(a.user_id);
        return {id:a.id,userId:a.user_id,accountName:p.full_name,accountHandle:p.handle,legalName:a.legal_name,affiliationLabel:a.affiliation_label,affiliationRole:a.affiliation_role,evidenceSummary:a.evidence_summary,status:a.status,reviewerNotes:a.reviewer_notes,submittedAt:a.submitted_at,reviewedAt:a.reviewed_at,revision:a.revision,
          documents:personalVerificationDocs.filter(d=>d.application_id===a.id).map(d=>({id:d.id,fileName:d.file_name,mimeType:d.mime_type,sizeBytes:d.size_bytes,uploadedAt:d.uploaded_at})),
          history:personalVerificationDecisions.filter(h=>h.application_id===a.id).map(h=>({id:h.id,previousStatus:h.previous_status,status:h.status,notes:h.notes,createdAt:h.created_at,reviewerLabel:h.reviewer_id?'Platform administrator':'Applicant submission'}))};
      }));
    }
    if(url.pathname==='/rest/v1/rpc/personal_verification_document'){
      const input=await body(request),doc=personalVerificationDocs.find(d=>d.id===input.document_id);
      if(!doc)return json(response,404,{code:'P0002'});
      if(doc.user_id!==account.id&&profiles.get(account.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      return json(response,200,{id:doc.id,fileName:doc.file_name,mimeType:doc.mime_type,sizeBytes:doc.size_bytes,contentBase64:doc.content_base64});
    }
    if(url.pathname==='/rest/v1/rpc/review_personal_verification'){
      if(profiles.get(account.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const input=await body(request),app=personalVerificationApps.find(a=>a.id===input.application_id);
      if(!app)return json(response,404,{code:'P0002'});
      if(app.revision!==input.expected_revision)return json(response,409,{code:'40001'});
      if(!['PENDING','NEEDS_INFO'].includes(app.status))return json(response,409,{code:'23514'});
      personalVerificationDecisions.unshift({id:randomUUID(),application_id:app.id,reviewer_id:account.id,previous_status:app.status,status:input.decision,notes:input.notes,created_at:new Date().toISOString()});
      app.status=input.decision;app.reviewer_notes=input.notes;app.reviewed_by=account.id;app.reviewed_at=new Date().toISOString();app.revision++;
      const p=profiles.get(app.user_id);p.is_personal_verified=input.decision==='VERIFIED';p.personal_verified_at=p.is_personal_verified?new Date().toISOString():null;
      return json(response,200,{id:app.id,status:app.status,reviewedAt:app.reviewed_at,revision:app.revision});
    }
    if(url.pathname==='/rest/v1/rpc/create_or_find_tag'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const res=upsertFixtureTag(input.tag_name,input.category_domain||null,account.id);
      if(!res)return json(response,400,{code:'22023'});
      return json(response,200,{id:res.tag.id,slug:res.tag.slug,name:res.tag.name,categoryDomain:res.tag.category_domain,usageCount:res.tag.usage_count,created:res.created});
    }
    if(url.pathname==='/rest/v1/rpc/set_event_tags'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const ev=events.find(item=>item.id===input.target_event);
      if(!ev)return json(response,404,{code:'P0002'});
      if(!canManage(ev))return json(response,403,{code:'42501'});
      for(let i=entityTags.length-1;i>=0;i--){if(entityTags[i].entityType==='EVENT'&&entityTags[i].entityId===ev.id)entityTags.splice(i,1);}
      const added=[];
      for(const raw of (input.raw_tags||[]).slice(0,12)){
        const res=upsertFixtureTag(raw,ev.category,account.id);
        if(res&&!added.some(t=>t.slug===res.tag.slug)){
          added.push(res.tag);
          entityTags.push({tagId:res.tag.id,slug:res.tag.slug,name:res.tag.name,entityType:'EVENT',entityId:ev.id});
        }
      }
      return json(response,200,{eventId:ev.id,tags:added.map(t=>t.slug),tagDetails:added.map(t=>({slug:t.slug,name:t.name}))});
    }
    if(url.pathname==='/rest/v1/rpc/toggle_event_bookmark'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const ev=events.find(item=>item.id===input.target_event&&visible(item));
      if(!ev)return json(response,404,{code:'P0002'});
      const idx=eventBookmarks.findIndex(b=>b.eventId===ev.id&&b.userId===account.id);
      const desired=typeof input.make_saved==='boolean'?input.make_saved:idx===-1;
      if(desired&&idx===-1)eventBookmarks.push({eventId:ev.id,userId:account.id});
      if(!desired&&idx!==-1)eventBookmarks.splice(idx,1);
      return json(response,200,{eventId:ev.id,saved:desired});
    }
    if(url.pathname==='/rest/v1/rpc/save_discovery_preferences'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);
      const prefs={
        preferredLocation:String(input.location_text||'').trim().slice(0,120),
        interestPriorities:Object.fromEntries(Object.entries(input.priorities||{}).map(([k,v])=>[normalizeFixtureSlug(k),v==='SECONDARY'?'SECONDARY':'PRIMARY']).filter(([k])=>Boolean(k))),
        notifyFollowedTags:input.notify_tags===undefined?true:Boolean(input.notify_tags),
      };
      discoveryPreferences.set(account.id,prefs);
      return json(response,200,prefs);
    }
    if(url.pathname==='/rest/v1/rpc/merge_tags'){
      if(profiles.get(account?.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const input=await body(request);const src=normalizeFixtureSlug(input.source_slug);const dst=normalizeFixtureSlug(input.target_slug);
      if(!src||!dst||src===dst)return json(response,400,{code:'22023'});
      const srcIdx=tagDefinitions.findIndex(t=>t.slug===src);const dstTag=tagDefinitions.find(t=>t.slug===dst);
      if(srcIdx===-1||!dstTag)return json(response,404,{code:'P0002'});
      let relocatedLinks=0;
      for(const et of entityTags){if(et.slug===src){et.slug=dst;et.tagId=dstTag.id;et.name=dstTag.name;relocatedLinks++;}}
      tagAliases.set(src,dst);tagDefinitions.splice(srcIdx,1);
      return json(response,200,{mergedFrom:src,mergedInto:dst,relocatedLinks});
    }
    if(url.pathname==='/rest/v1/rpc/get_event_checkin_session'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const ev=events.find(e=>e.id===input.target_event);
      if(!ev)return json(response,404,{code:'P0002'});
      if(!canManage(ev)&&profiles.get(account.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const sess=checkinSessions.get(ev.id);
      return json(response,200,sess||{eventId:ev.id,checkinCode:null,isOpen:false,updatedAt:null});
    }
    if(url.pathname==='/rest/v1/rpc/rotate_event_checkin_code'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const ev=events.find(e=>e.id===input.target_event);
      if(!ev)return json(response,404,{code:'P0002'});
      if(!canManage(ev)&&profiles.get(account.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      if(ev.cancelled_at)return json(response,409,{code:'23514'});
      const existing=checkinSessions.get(ev.id);
      const code=input.make_open!==false?'A7K9M2':(existing?.checkinCode||'A7K9M2');
      const sess={eventId:ev.id,checkinCode:code,isOpen:input.make_open!==false,updatedAt:new Date().toISOString()};
      checkinSessions.set(ev.id,sess);
      return json(response,200,sess);
    }
    if(url.pathname==='/rest/v1/rpc/self_checkin_event'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const ev=events.find(e=>e.id===input.target_event&&visible(e));
      if(!ev)return json(response,404,{code:'P0002'});
      if(ev.cancelled_at||Date.parse(`${ev.event_date}T${ev.event_time}:00+07:00`)>Date.now())return json(response,409,{code:'23514'});
      const reg=registrations.find(r=>r.event_id===ev.id&&r.user_id===account.id);
      if(!reg||['WITHDRAWN','CANCELLED'].includes(reg.status))return json(response,403,{code:'42501'});
      if(reg.status==='COMPLETED')return json(response,200,{id:reg.id,status:reg.status,completedAt:reg.completed_at});
      const sess=checkinSessions.get(ev.id);
      if(!sess||!sess.isOpen||String(input.supplied_code||'').trim().toUpperCase()!==sess.checkinCode)return json(response,400,{code:'22023'});
      reg.status='COMPLETED';reg.completed_at=new Date().toISOString();reg.completed_by=account.id;
      return json(response,200,{id:reg.id,status:reg.status,completedAt:reg.completed_at});
    }
    if(url.pathname==='/rest/v1/rpc/search_event_attendance'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const ev=events.find(e=>e.id===input.target_event);
      if(!ev)return json(response,404,{code:'P0002'});
      if(!canManage(ev)&&profiles.get(account.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const q=String(input.search_text||'').trim().toLowerCase();
      return json(response,200,registrations.filter(r=>r.event_id===ev.id).map(r=>{
        const p=profiles.get(r.user_id);const name=p?.is_discoverable?p.full_name:'Private participant';
        return {id:r.id,participant_name:name,role:r.role,status:r.status,registered_at:r.registered_at,completed_at:r.completed_at||null};
      }).filter(r=>!q||r.id.toLowerCase().includes(q)||(r.participant_name!=='Private participant'&&r.participant_name.toLowerCase().includes(q))));
    }
    if(url.pathname==='/rest/v1/rpc/upload_archive_document'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request,5000000);const org=organizations.find(o=>o.id===input.target_organization);
      if(!org)return json(response,404,{code:'P0002'});
      const isAdmin=profiles.get(account.id)?.role==='PLATFORM_ADMIN';
      if(!isAdmin&&!membershipFor(org.id))return json(response,403,{code:'42501'});
      const doc={id:randomUUID(),organizationId:org.id,organizationName:org.name,organizationSlug:org.slug,eventId:input.target_event||null,eventTitle:null,postId:input.target_post||null,uploadedBy:account.id,uploadedByName:profiles.get(account.id)?.full_name||'Member',title:input.doc_title,description:input.doc_description||'',docCategory:input.doc_category,visibility:input.doc_visibility,approvalStatus:isAdmin?'APPROVED':'PENDING',reviewerNotes:isAdmin?'Approved on upload':null,reviewedAt:isAdmin?new Date().toISOString():null,fileName:input.p_file_name,mimeType:input.p_mime_type,sizeBytes:input.p_size_bytes,contentBase64:input.p_content_base64,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),revision:1};
      archiveDocuments.unshift(doc);
      const {contentBase64,...meta}=doc;void contentBase64;
      return json(response,200,meta);
    }
    if(url.pathname==='/rest/v1/rpc/visible_archive_documents'){
      const input=await body(request);const isAdmin=profiles.get(account?.id)?.role==='PLATFORM_ADMIN';
      return json(response,200,archiveDocuments.filter(d=>{
        if(input.org_filter&&d.organizationId!==input.org_filter)return false;
        if(input.category_filter&&input.category_filter!=='ALL'&&d.docCategory!==input.category_filter)return false;
        const org=organizations.find(o=>o.id===d.organizationId);
        if(d.approvalStatus==='APPROVED'){
          if(d.visibility==='PUBLIC'&&(org?.is_public||org?.verified_status==='VERIFIED'||membershipFor(d.organizationId)||isAdmin))return true;
          if(d.visibility==='ORG_MEMBERS'&&(membershipFor(d.organizationId)||isAdmin))return true;
          return false;
        }
        return Boolean(input.include_pending&&(isAdmin||d.uploadedBy===account?.id||['ORG_OWNER','ORG_ADMIN'].includes(membershipFor(d.organizationId)?.role)));
      }).map(({contentBase64,...d})=>{void contentBase64;return {...d,canReview:Boolean(isAdmin||(d.visibility==='ORG_MEMBERS'&&membershipFor(d.organizationId)?.role==='ORG_OWNER'&&d.uploadedBy!==account?.id))};}));
    }
    if(url.pathname==='/rest/v1/rpc/download_archive_document'){
      const input=await body(request);const d=archiveDocuments.find(item=>item.id===input.doc_id);
      if(!d)return json(response,404,{code:'P0002'});
      return json(response,200,{id:d.id,fileName:d.fileName,mimeType:d.mimeType,sizeBytes:d.sizeBytes,contentBase64:d.contentBase64});
    }
    if(url.pathname==='/rest/v1/rpc/review_archive_document'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const d=archiveDocuments.find(item=>item.id===input.doc_id);
      if(!d)return json(response,404,{code:'P0002'});
      const isAdmin=profiles.get(account.id)?.role==='PLATFORM_ADMIN';
      if(!isAdmin&&!(d.visibility==='ORG_MEMBERS'&&membershipFor(d.organizationId)?.role==='ORG_OWNER'&&d.uploadedBy!==account.id))return json(response,403,{code:'42501'});
      if(d.revision!==input.expected_revision)return json(response,409,{code:'40001'});
      d.approvalStatus=input.decision;d.reviewerNotes=input.notes;d.reviewedAt=new Date().toISOString();d.revision++;
      return json(response,200,{id:d.id,approvalStatus:d.approvalStatus,reviewedAt:d.reviewedAt,reviewerNotes:d.reviewerNotes,revision:d.revision});
    }
    if(url.pathname==='/rest/v1/rpc/save_meeting_minutes'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const org=organizations.find(o=>o.id===input.target_organization);
      if(!org)return json(response,404,{code:'P0002'});
      const isAdmin=profiles.get(account.id)?.role==='PLATFORM_ADMIN';
      if(!isAdmin&&!membershipFor(org.id))return json(response,403,{code:'42501'});
      let rec=input.target_minutes?meetingMinutesList.find(m=>m.id===input.target_minutes):null;
      const doc=input.minutes_doc;
      if(rec){
        if(rec.revision!==input.expected_revision)return json(response,409,{code:'40001'});
        Object.assign(rec,{eventId:doc.eventId||null,title:doc.title,meetingDate:doc.meetingDate,rawNotes:doc.rawNotes||'',summary:doc.summary,decisions:doc.decisions||[],actionItems:doc.actionItems||[],generatedBy:doc.generatedBy||'MANUAL',status:doc.status||'DRAFT',updatedAt:new Date().toISOString(),revision:rec.revision+1});
      }else{
        rec={id:randomUUID(),organizationId:org.id,organizationName:org.name,eventId:doc.eventId||null,eventTitle:null,createdByName:profiles.get(account.id)?.full_name||'User',title:doc.title,meetingDate:doc.meetingDate,rawNotes:doc.rawNotes||'',summary:doc.summary,decisions:doc.decisions||[],actionItems:doc.actionItems||[],generatedBy:doc.generatedBy||'MANUAL',status:doc.status||'DRAFT',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),revision:1};
        meetingMinutesList.unshift(rec);
      }
      return json(response,200,rec);
    }
    if(url.pathname==='/rest/v1/rpc/list_meeting_minutes'){
      if(!account)return json(response,401,{code:'42501'});
      const isAdmin=profiles.get(account.id)?.role==='PLATFORM_ADMIN';
      return json(response,200,meetingMinutesList.filter(m=>isAdmin||membershipFor(m.organizationId)));
    }
    if(url.pathname==='/rest/v1/rpc/submit_org_verification'){
      if(!account)return json(response,401,{code:'42501'});
      const input=await body(request);const org=organizations.find(o=>o.id===input.target_organization);
      if(!org)return json(response,404,{code:'P0002'});
      const app={id:randomUUID(),organizationId:org.id,organizationName:org.name,category:org.category,representativeName:input.rep_name,representativeRole:input.rep_role,officialEmail:input.official_email,officialPhone:input.official_phone,letterheadDocumentUrl:input.doc_url,letterheadFileName:input.doc_file_name||'letterhead.pdf',status:'PENDING',submittedAt:new Date().toISOString(),reviewedAt:null,reviewerNotes:null};
      orgVerifications.unshift(app);org.verified_status='PENDING';
      return json(response,200,{id:app.id,organizationId:org.id,status:app.status,submittedAt:app.submittedAt});
    }
    if(url.pathname==='/rest/v1/rpc/review_verification'){
      if(profiles.get(account?.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const input=await body(request);const app=orgVerifications.find(v=>v.id===input.application);
      if(!app)return json(response,404,{code:'P0002'});
      app.status=input.decision;app.reviewerNotes=input.notes;app.reviewedAt=new Date().toISOString();
      const org=organizations.find(o=>o.id===app.organizationId);if(org)org.verified_status=input.decision;
      return json(response,200,{id:app.id,status:app.status,reviewed_by:account.id,reviewed_at:app.reviewedAt});
    }
    if(url.pathname==='/rest/v1/rpc/platform_admin_overview'){
      if(profiles.get(account?.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      return json(response,200,{
        users:Array.from(profiles.values()).map(p=>({id:p.id,email:p.email,fullName:p.full_name,handle:p.handle,role:p.role,isPromoter:Boolean(p.is_promoter),promotionOrgId:p.promotion_org_id,promotionOrgName:organizations.find(o=>o.id===p.promotion_org_id)?.name||null,isPersonalVerified:Boolean(p.is_personal_verified),memberships:memberships.filter(m=>m.user_id===p.id&&m.status==='ACTIVE').map(m=>{const o=organizations.find(x=>x.id===m.organization_id);return {organizationId:m.organization_id,organizationName:o?.name||'',orgType:o?.org_type||'COMMUNITY',role:m.role,status:m.status};})})),
        organizations:organizations.map(o=>({id:o.id,name:o.name,slug:o.slug,category:o.category,orgType:o.org_type||'COMMUNITY',isPublic:o.is_public,verifiedStatus:o.verified_status,memberCount:memberships.filter(m=>m.organization_id===o.id&&m.status==='ACTIVE').length})),
        orgVerifications,
        pendingArchivesCount:archiveDocuments.filter(d=>d.approvalStatus==='PENDING').length,
        pendingPersonalVerificationsCount:personalVerificationApps.filter(a=>['PENDING','NEEDS_INFO'].includes(a.status)).length,
        pendingOrgVerificationsCount:orgVerifications.filter(v=>['PENDING','NEEDS_INFO'].includes(v.status)).length,
      });
    }
    if(url.pathname==='/rest/v1/rpc/platform_assign_user_roles'){
      if(profiles.get(account?.id)?.role!=='PLATFORM_ADMIN')return json(response,403,{code:'42501'});
      const input=await body(request);const p=profiles.get(input.target_user_id);
      if(!p)return json(response,404,{code:'P0002'});
      if(input.next_platform_role)p.role=input.next_platform_role;
      if(input.target_promotion_org_id){
        const promoOrg=organizations.find(o=>o.id===input.target_promotion_org_id);if(!promoOrg)return json(response,404,{code:'P0002'});
        const ex=memberships.find(m=>m.organization_id===promoOrg.id&&m.user_id===p.id);
        if(!ex)memberships.push({id:randomUUID(),organization_id:promoOrg.id,user_id:p.id,role:'ORG_OWNER',status:'ACTIVE',revision:1,joined_at:new Date().toISOString()});
        else{ex.status='ACTIVE';if(ex.role==='ORG_MEMBER')ex.role='ORG_OWNER';}
      }
      if(input.make_promoter!==null&&input.make_promoter!==undefined){p.is_promoter=Boolean(input.make_promoter);if(!p.is_promoter)p.promotion_org_id=null;}
      if(input.target_promotion_org_id){p.is_promoter=true;p.promotion_org_id=input.target_promotion_org_id;}
      if(input.target_org_id&&input.make_org_leader!==null&&input.make_org_leader!==undefined){
        const m=memberships.find(row=>row.organization_id===input.target_org_id&&row.user_id===p.id);
        if(input.make_org_leader){
          if(!m)memberships.push({id:randomUUID(),organization_id:input.target_org_id,user_id:p.id,role:'ORG_OWNER',status:'ACTIVE',revision:1,joined_at:new Date().toISOString()});
          else{m.role='ORG_OWNER';m.status='ACTIVE';}
        }else if(m&&m.role==='ORG_OWNER'){m.role='ORG_MEMBER';}
      }
      return json(response,200,{id:p.id,fullName:p.full_name,role:p.role,isPromoter:p.is_promoter,promotionOrgId:p.promotion_org_id});
    }
    return json(response,404,{code:'not_found',message:'Unknown fixture operation'});
  }catch{return json(response,400,{code:'invalid_request'});}
});
server.listen(54329,'127.0.0.1');
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>process.exit(0)));
