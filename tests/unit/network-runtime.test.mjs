import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';
const { networkFiltersSchema,connectionActionSchema,followActionSchema }=loadTypescript('src/lib/network.ts');
const targetId='a1000000-0000-4000-8000-000000000001',connectionId='a1000000-0000-4000-8000-000000000002';
test('network mutations reject actor/status/role spoofing and require exact action references',()=>{
  assert.equal(connectionActionSchema.safeParse({targetId,action:'REQUEST'}).success,true);
  for(const extra of [{userId:targetId},{status:'CONNECTED'},{role:'PLATFORM_ADMIN'}])assert.equal(connectionActionSchema.safeParse({targetId,action:'REQUEST',...extra}).success,false);
  assert.equal(connectionActionSchema.safeParse({targetId,action:'ACCEPT'}).success,false);assert.equal(connectionActionSchema.safeParse({targetId,action:'ACCEPT',connectionId,expectedStatus:'PENDING'}).success,true);assert.equal(connectionActionSchema.safeParse({targetId,action:'REQUEST',connectionId,expectedStatus:'PENDING'}).success,false);
});
test('follow settings require a boolean and a supported explicit target kind',()=>{
  assert.equal(followActionSchema.safeParse({targetId,kind:'PERSON',following:true}).success,true);
  for(const extra of [{following:'true'},{kind:'PROFILE'},{targetId:'sample'},{userId:targetId}])assert.equal(followActionSchema.safeParse({targetId,kind:'PERSON',following:true,...extra}).success,false);
});
test('network URL filters are bounded and reject ambiguous repeated values',()=>{
  assert.equal(networkFiltersSchema.parse({}).mode,'DISCOVER');for(const input of [{mode:'unknown'},{q:'a'.repeat(101)},{q:['a','b']},{institution:'a'.repeat(151)},{after:'not-a-uuid'}])assert.equal(networkFiltersSchema.safeParse(input).success,false);
});
