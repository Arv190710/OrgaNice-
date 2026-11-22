import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const {journalDocumentSchema,isPublicJournalUrl,journalRecapOutline}=loadTypescript('src/lib/journals.ts');
const {hasEventStarted}=loadTypescript('src/lib/event-management.ts');
const document={title:'Campus results',summary:'An organizer report.',content:'A useful workshop.',status:'DRAFT',metrics:[{label:'Projects',value:12}],lessonsLearned:['Share the schedule earlier.']};

test('journal validation handles malformed URLs without throwing and rejects credential-bearing media',()=>{
  assert.doesNotThrow(()=>journalDocumentSchema.safeParse({...document,coverUrl:'not a URL'}));
  for(const coverUrl of ['not a URL','javascript:alert(1)','https://user:password@campus.test/poster.png'])assert.equal(journalDocumentSchema.safeParse({...document,coverUrl}).success,false);
  assert.equal(isPublicJournalUrl('https://campus.test/poster.png'),true);
});
test('journal sections retain entered metrics, milestones and sponsor links without granting trust flags',()=>{
  const result=journalDocumentSchema.parse({...document,milestones:[{title:'Presentations',description:'Teams shared prototypes.',achieved:true}],sponsors:[{name:'Campus Lab',websiteUrl:'https://campus.test'}]});
  assert.equal(result.metrics[0].value,12);assert.equal(result.sponsors[0].websiteUrl,'https://campus.test');assert.equal(result.sponsors[0].verified,undefined);
  assert.equal(journalDocumentSchema.safeParse({...document,authorId:'forged'}).success,false);
});
test('local recap outlines use the entered results and lessons rather than inventing impact',()=>{
  const result=journalRecapOutline(journalDocumentSchema.parse(document));
  assert.ok(result.includes('Projects: 12'));assert.ok(result.includes('Share the schedule earlier.'));
  assert.ok(!result.includes('audited'));
});
test('attendance timing matches Jakarta start times and conservatively handles legacy schedules',()=>{
  assert.equal(hasEventStarted('2026-11-08','09:30',Date.parse('2026-11-08T02:29:59Z')),false);
  assert.equal(hasEventStarted('2026-11-08','09:30',Date.parse('2026-11-08T02:30:00Z')),true);
  assert.equal(hasEventStarted('2026-11-08','TBA',Date.parse('2026-11-08T16:59:59Z')),false);
  assert.equal(hasEventStarted('2026-11-08','TBA',Date.parse('2026-11-08T17:00:00Z')),true);
});
