import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const saved=new Map();
globalThis.localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)};
globalThis.window={localStorage:globalThis.localStorage};
const {useOrganiceStore:store}=loadTypescript('src/lib/store.ts');
const {isDemoRegistrationClosed}=loadTypescript('src/lib/demo-event-participation.ts');
const initial=store.getState();
const event={...initial.events[0],id:'event-runtime',registeredCount:0,registeredUserIds:[],registrationDeadline:'2099-01-01T11:00:00Z',registrationRoles:['Participant'],maxParticipants:1};
const review={eventId:event.id,eventTitle:'Forged title',organizationId:event.organizerId,rating:5,categories:{organization:5,communication:5,experience:5,transparency:5},comment:'  Helpful experience  ',isVerifiedParticipant:true};
beforeEach(()=>{
  saved.clear();store.setState({...initial,events:[{...event}],eventParticipations:[],reviews:[]},true);
  store.getState().setActivePersona('user-sarah');
});

test('date-only demo deadlines include the final Jakarta day while timestamp deadlines are exact',()=>{
  assert.equal(isDemoRegistrationClosed('2026-11-08',Date.parse('2026-11-08T16:59:59.999Z')),false);
  assert.equal(isDemoRegistrationClosed('2026-11-08',Date.parse('2026-11-08T17:00:00Z')),true);
  assert.equal(isDemoRegistrationClosed('2026-11-08T11:00:00Z',Date.parse('2026-11-08T11:00:00Z')),true);
  assert.equal(isDemoRegistrationClosed('2026-02-30',Date.parse('2026-02-28T10:00:00Z')),true);
  assert.equal(isDemoRegistrationClosed('invalid',Date.now()),true);
});

test('closed demo registration leaves both counts and participation unchanged',()=>{
  store.setState({events:[{...event,registrationDeadline:'2000-01-01'}]});
  assert.equal(store.getState().registerForEvent(event.id).success,false);
  assert.equal(store.getState().eventParticipations.length,0);
  assert.equal(store.getState().events[0].registeredCount,0);
});

test('public demo registration cannot claim privileged or unoffered roles',()=>{
  for(const role of ['Judge','Event Organizer','Promoter','Competitor','Volunteer'])assert.equal(store.getState().registerForEventWithRole(event.id,role).success,false);
  assert.equal(store.getState().eventParticipations.length,0);
});

test('demo registration, withdrawal, capacity and rejoining retain one participation record',()=>{
  assert.equal(store.getState().registerForEvent(event.id).success,true);
  const registrationId=store.getState().eventParticipations[0].id;
  assert.equal(store.getState().registerForEvent(event.id).success,false);
  store.getState().setActivePersona('user-david');
  assert.equal(store.getState().withdrawFromEvent(event.id).success,false);
  assert.equal(store.getState().registerForEvent(event.id).success,false);
  store.getState().setActivePersona('user-sarah');
  assert.equal(store.getState().withdrawFromEvent(event.id).success,true);
  assert.equal(store.getState().withdrawFromEvent(event.id).success,true);
  assert.equal(store.getState().events[0].registeredCount,0);
  assert.equal(store.getState().registerForEvent(event.id).success,true);
  assert.equal(store.getState().events[0].registeredCount,1);
  assert.equal(store.getState().eventParticipations.length,1);
  assert.equal(store.getState().eventParticipations[0].id,registrationId);
});

test('registering alone cannot produce a verified participant review',()=>{
  store.getState().registerForEvent(event.id);
  assert.equal(store.getState().addReview(review).success,false);
  assert.equal(store.getState().reviews.length,0);
});

test('completed demo reviews validate the organizer and scores and derive their own identity and verification',()=>{
  store.setState({eventParticipations:[{id:'completed',eventId:event.id,userId:'user-sarah',role:'Participant',status:'COMPLETED',registeredAt:'2026-01-01'}]});
  assert.equal(store.getState().addReview({...review,organizationId:'another-org'}).success,false);
  assert.equal(store.getState().addReview({...review,rating:6}).success,false);
  assert.equal(store.getState().addReview({...review,comment:'x'.repeat(3001)}).success,false);
  assert.equal(store.getState().addReview({...review,isVerifiedParticipant:false}).success,true);
  const savedReview=store.getState().reviews[0];
  assert.equal(savedReview.isVerifiedParticipant,true);
  assert.equal(savedReview.userId,'user-sarah');
  assert.equal(savedReview.eventTitle,event.title);
  assert.equal(savedReview.comment,'Helpful experience');
  assert.equal(store.getState().addReview(review).success,false);
  assert.equal(store.getState().reviews.length,1);
});
