import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';
const {profileActivityFiltersSchema,profileActivityCursorSchema,participationRoleLabel,participationStatusLabel}=loadTypescript('src/lib/profile-activity.ts');
test('activity URLs support every real registration status with bounded single-value cursors',()=>{
  for(const status of ['ALL','UPCOMING','ONGOING','COMPLETED','WITHDRAWN','CANCELLED'])assert.equal(profileActivityFiltersSchema.parse({activityStatus:status}).activityStatus,status);
  for(const input of [{activityStatus:'hidden'},{activityStatus:['UPCOMING','COMPLETED']},{activityCursor:'a'.repeat(257)},{activityCursor:''}])assert.equal(profileActivityFiltersSchema.safeParse(input).success,false);
});
test('activity cursors require an exact timestamp/event pair and reject unknown identity fields',()=>{
  const cursor={undated:false,registeredAt:'2026-01-01T12:00:00+00:00',eventId:'b3000000-0000-4000-8000-000000000001'};assert.equal(profileActivityCursorSchema.safeParse(cursor).success,true);assert.equal(profileActivityCursorSchema.safeParse({undated:true,eventId:cursor.eventId}).success,true);for(const patch of [{registeredAt:'infinity'},{eventId:'sample'},{userId:cursor.eventId},{undated:true}])assert.equal(profileActivityCursorSchema.safeParse({...cursor,...patch}).success,false);
});
test('role/status labels describe recorded event participation without granting platform roles',()=>{assert.equal(participationRoleLabel('JUDGE'),'Judge');assert.equal(participationRoleLabel('COMMITTEE_MEMBER'),'Committee member');assert.equal(participationStatusLabel('UPCOMING'),'Registered');assert.equal(participationStatusLabel('ONGOING'),'In progress');});
