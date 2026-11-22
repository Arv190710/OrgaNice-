import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const { eventToCalendar } = loadTypescript('src/lib/event-calendar.ts');
const event={id:'93000000-0000-4000-8000-000000000001',title:'Science; Music, Campus',description:'First line\r\nBEGIN:VEVENT\nLocation \\ testing',location:'Jakarta',event_date:'2099-01-01',event_time:'09:30'};
const generatedAt=new Date('2026-11-08T05:00:00Z');

test('calendar exports Jakarta time as UTC and escapes property injection',()=>{
  const result=eventToCalendar(event,generatedAt);
  assert.ok(result.includes('DTSTART:20990101T023000Z\r\n'));
  assert.ok(result.includes('DTSTAMP:20261108T050000Z\r\n'));
  assert.ok(result.includes('SUMMARY:Science\\; Music\\, Campus\r\n'));
  assert.ok(result.includes('DESCRIPTION:First line\\nBEGIN:VEVENT\\nLocation \\\\ testing\r\n'));
  assert.equal(result.split('\r\n').filter(line=>line==='BEGIN:VEVENT').length,1);
  assert.ok(result.endsWith('END:VCALENDAR\r\n'));
});

test('calendar folds UTF-8 content without splitting characters or losing text',()=>{
  const title='Acara sains 🎓 é 東 '.repeat(20);
  const result=eventToCalendar({...event,title},generatedAt);
  assert.ok(result.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75));
  assert.ok(result.replace(/\r\n /g,'').includes(`SUMMARY:${title}\r\n`));
  assert.ok(!result.includes('�'));
});

test('legacy events without a valid start time are exported as all-day events',()=>{
  const result=eventToCalendar({...event,event_time:'To be announced'},generatedAt);
  assert.ok(result.includes('DTSTART;VALUE=DATE:20990101\r\n'));
  assert.ok(!result.includes('DTEND'));
});

test('cancelled calendar entries retain the original UID and advance their sequence',()=>{
  const result=eventToCalendar({...event,revision:3,cancelled_at:'2026-11-10T12:00:00Z'},generatedAt);
  assert.ok(result.includes(`UID:${event.id}@organice\r\n`));assert.ok(result.includes('STATUS:CANCELLED\r\n'));assert.ok(result.includes('SEQUENCE:2\r\n'));
});
