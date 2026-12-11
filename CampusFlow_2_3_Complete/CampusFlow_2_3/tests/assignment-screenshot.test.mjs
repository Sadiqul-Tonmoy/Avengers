import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAssignmentScreenshot,validateAssignmentRows} from '../src/app/assignment-screenshot.ts';

test('extracts course, assignment title, due date and time from a screenshot OCR line',()=>{
 const rows=parseAssignmentScreenshot('INFO5126 Lab 3 Due Dec 16, 2026 at 11:59 PM',2026);
 assert.equal(rows.length,1);
 assert.deepEqual([rows[0].title,rows[0].course,rows[0].date,rows[0].time],['Lab 3','INFO5126','2026-12-16','23:59']);
});
test('supports ISO and US date formats with safe due-time default',()=>{
 const rows=parseAssignmentScreenshot('INFO5103 Project Due 2026-12-21\nINFO5103 Quiz 12/22/2026 2:30 PM',2026);
 assert.equal(rows.length,2);
 assert.equal(rows[0].date,'2026-12-21');
 assert.equal(rows[0].time,'23:59');
 assert.equal(rows[1].date,'2026-12-22');
 assert.equal(rows[1].time,'14:30');
});
test('no date is guessed, student review validates required fields',()=>{
 assert.equal(parseAssignmentScreenshot('Upload term paper by tomorrow').length,0);
 let result=validateAssignmentRows([{key:'x',title:'Term paper',course:'',date:'2026-12-21',time:'23:59',notes:''}]);
 assert.ok(result.error.includes('title and course'));
 result=validateAssignmentRows([{key:'x',title:'Term paper',course:'ENGL',date:'2026-02-30',time:'23:59',notes:''}]);
 assert.ok(result.error.includes('due date'));
 result=validateAssignmentRows([{key:'x',title:'Term paper',course:'ENGL',date:'2026-12-21',time:'23:59',notes:''}]);
 assert.equal(result.error,'');
});
