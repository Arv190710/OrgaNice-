import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';
const { organizationDocumentSchema, saveOrganizationSchema, membershipReviewSchema, membershipActionSchema, organizationManagerFilters, organizationFiltersSchema } = loadTypescript('src/lib/organizations.ts');
const document={name:' Campus Builders ',category:'Technology',mission:'Build',vision:'Explore',description:'A community',institutionAffiliation:'Campus',logoUrl:'',coverUrl:'',websiteUrl:'https://campus.example',openRecruitment:true};
test('organization profile schema trims display fields and rejects trusted identity, publication or verification properties',()=>{
  assert.equal(organizationDocumentSchema.parse(document).name,'Campus Builders');
  assert.equal(saveOrganizationSchema.safeParse({document,expectedRevision:1}).success,true);
  for(const key of ['slug','createdBy','isPublic','verifiedStatus','revision','organizationId'])assert.equal(organizationDocumentSchema.safeParse({...document,[key]:'forged'}).success,false,key);
  assert.equal(organizationDocumentSchema.safeParse({...document,logoUrl:'https://user:pass@example.test/image'}).success,false);
});
test('membership actions derive identity and role changes require an allowed scoped role only for that action',()=>{
  const base={membershipId:'94000000-0000-4000-8000-000000000001',expectedRevision:1};
  assert.equal(membershipActionSchema.safeParse({action:'REQUEST',userId:'forged'}).success,false);
  assert.equal(membershipReviewSchema.safeParse({...base,action:'CHANGE_ROLE',role:'ORG_OWNER'}).success,true);
  for(const value of [{...base,action:'APPROVE',role:'ORG_OWNER'},{...base,action:'CHANGE_ROLE'},{...base,action:'CHANGE_ROLE',role:'PLATFORM_ADMIN'}])assert.equal(membershipReviewSchema.safeParse(value).success,false);
});
test('membership history cursors reject malformed or oversized bigint values without throwing and preserve exact decimal IDs',()=>{
  assert.equal(organizationManagerFilters.parse({history:'9223372036854775807'}).history,'9223372036854775807');
  for(const value of ['bad','0','-1','1e5','9223372036854775808','999999999999999999999'])assert.equal(organizationManagerFilters.safeParse({history:value}).success,false,value);
});
test('directory and roster filters validate bounded URL values and reject repeated query parameters',()=>{
  assert.equal(organizationFiltersSchema.parse({}).recruitment,'ALL');
  assert.equal(organizationFiltersSchema.safeParse({q:['a','b']}).success,false);
  assert.equal(organizationFiltersSchema.safeParse({q:'x'.repeat(101)}).success,false);
  assert.equal(organizationManagerFilters.safeParse({status:'OWNER'}).success,false);
});
