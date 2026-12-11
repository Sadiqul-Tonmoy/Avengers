import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const script=ts.transpileModule(readFileSync(new URL('../src/app/conflict-core.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};
vm.runInNewContext(script,{exports,require,Date,Set,Map,Math,Number,JSON});
const {detectScheduleConflicts,conflictLabel}=exports;
const entry=(id,type,date,start,end)=>({id,title:id,type,date,start,end});
const shift=(id,start,end,date='2026-12-17')=>entry(id,'work',date,start,end);
const school=(id,type,start,end,date='2026-12-17')=>entry(id,type,date,start,end);

test('two shifts overlapping are flagged even without classes',()=>{
 const c=detectScheduleConflicts([shift('Cafe', '09:00','13:00'),shift('Store','12:00','16:00')]);
 assert.equal(c.length,1);assert.equal(c[0].kind,'shift-shift');assert.equal(c[0].overlapStart,'12:00');assert.equal(c[0].overlapEnd,'13:00');
});
test('shift, class and exam overlaps all generate the right alert types',()=>{
 const c=detectScheduleConflicts([
   shift('Work','10:00','13:00'), school('Lecture','class','11:00','12:00'), school('Midterm','exam','12:30','14:00')
 ]);
 assert.deepEqual([...c.map(x=>x.kind)].sort(),['shift-class','shift-exam']);
});
test('class versus exam and exam versus exam overlaps detected',()=>{
 const c=detectScheduleConflicts([school('A','class','09:00','11:00'),school('B','exam','10:00','12:00'),school('C','exam','10:30','11:30')]);
 assert.equal(c.length,3);assert.ok(c.some(x=>x.kind==='class-exam'));assert.ok(c.some(x=>x.kind==='exam-exam'));
});
test('back-to-back events do not overlap',()=>{
 assert.equal(detectScheduleConflicts([shift('A','09:00','10:00'),shift('B','10:00','11:00')]).length,0);
});
test('different dates and single due-time assignments do not block time',()=>{
 assert.equal(detectScheduleConflicts([
 shift('A','09:00','11:00'),shift('B','09:00','11:00','2026-12-18'),
 entry('Deadline','assignment','2026-12-17','10:00','')
 ]).length,0);
});
test('editing a shift resolves conflict and invalid date/time is skipped',()=>{
 const lecture=school('Class','class','12:00','14:00');
 const a=shift('Shift','13:00','16:00');
 assert.equal(detectScheduleConflicts([lecture,a]).length,1);
 assert.equal(detectScheduleConflicts([lecture,{...a,start:'14:00'}]).length,0);
 assert.equal(detectScheduleConflicts([lecture,shift('bad','12:00','13:00','2026-02-31')]).length,0);
});
test('stable conflict IDs and readable category labels',()=>{
 const events=[shift('A','09:00','11:00'),shift('B','10:00','12:00')];
 const one=detectScheduleConflicts(events),two=detectScheduleConflicts([...events].reverse());
 assert.equal(one[0].id,two[0].id);assert.match(conflictLabel(one[0].kind),/shifts/i);
});
