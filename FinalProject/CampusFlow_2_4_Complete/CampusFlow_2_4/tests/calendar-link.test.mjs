import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCalendarUrl, fetchCalendarFeed} from '../server/calendar-links.mjs';
const example='https://calendar.google.com/calendar/ical/test%40gmail.com/private-token/basic.ics';
test('accepts known .ics provider links and webcal conversion',()=>{
 assert.equal(validateCalendarUrl(example),example);
 assert.equal(validateCalendarUrl('webcal://outlook.office365.com/owa/calendar/test/calendar.ics'),'https://outlook.office365.com/owa/calendar/test/calendar.ics');
});
test('rejects internal hosts and open redirects',()=>{
 for(const input of ['https://127.0.0.1/private.ics','http://calendar.google.com/ical/test.ics','https://evil.test/private.ics', 'https://calendar.google.com/calendar/u/0/r','https://calendar.google.com:8080/test.ics']) {
 assert.throws(()=>validateCalendarUrl(input));
 }
});
test('retrieves only valid calendar data and limits body size',async()=>{
 const content='BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Test\nEND:VEVENT\nEND:VCALENDAR';
 const ok=async()=>new Response(content,{status:200,headers:{'Content-Type':'text/calendar'}});
 assert.equal(await fetchCalendarFeed(example,ok),content);
 await assert.rejects(()=>fetchCalendarFeed(example,async()=>new Response('<html>not a calendar</html>',{status:200})));
 await assert.rejects(()=>fetchCalendarFeed(example,async()=>new Response('A'.repeat(1024*1024+1),{status:200})));
});
