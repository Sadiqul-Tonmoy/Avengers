import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const stubs={validDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),validTime:v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)};
function load(relative, dependencies){
 const code=ts.transpileModule(readFileSync(new URL(relative,import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText;
 const exports={};
 vm.runInNewContext(code,{exports,Date,Set,Map,Math,String,Number,Object,Error,Array,RegExp,Buffer,
  require:name=>name==='./schedule.service'?stubs:dependencies[name]??(()=>{throw Error('Unexpected import '+name)})()
 });
 return exports;
}
const standard=load('../src/app/ics-import.ts',{});
const academic=load('../src/app/academic-calendar.ts',{'./ics-import':standard});
const text=(...records)=>`BEGIN:VCALENDAR\n${records.join('\n')}\nEND:VCALENDAR`;
const event=(uid,summary,details)=>`BEGIN:VEVENT\nUID:${uid}\nSUMMARY:${summary}\n${details}\nEND:VEVENT`;

test('timed lecture remains a class; titled deadline appears in Assignments',()=>{
 const feed=text(event('1','INFO5103 Lecture','DTSTART:20261214T100000\nDTEND:20261214T113000'),
  event('2','INFO5103 Assignment due','DTSTART:20261215T235900\nDTEND:20261216T000000'));
 const e=academic.parseAcademicCalendarIcs(feed);
 assert.equal(e.length,2);
 assert.equal(e.find(x=>x.title.includes('Lecture')).type,'class');
 const due=e.find(x=>x.title.includes('Assignment'));
 assert.equal(due.type,'assignment');assert.equal(due.start,'23:59');
 assert.equal(due.date,'2026-12-15');assert.equal(due.course,'INFO5103');
});
test('all-day assignment produces end-of-day placeholder note, not a fake exact due time',()=>{
 const due=event('all-day','Research Paper Deadline','DTSTART;VALUE=DATE:20261220\nDTEND;VALUE=DATE:20261221');
 const [e]=academic.parseAcademicCalendarIcs(text(due));
 assert.equal(e.type,'assignment');assert.equal(e.date,'2026-12-20');
 assert.equal(e.start,'23:59');assert.equal(e.end,'');assert.match(e.notes,/placeholder/);
});
test('VTODO DUE with no DTSTART is recognized, ordinary holidays are skipped',()=>{
 const todo='BEGIN:VTODO\nUID:todo1\nSUMMARY:Project submission\nDUE:20261222T173000\nEND:VTODO';
 const holiday=event('holiday1','Holiday','DTSTART;VALUE=DATE:20261224\nDTEND;VALUE=DATE:20261225');
 const e=academic.parseAcademicCalendarIcs(text(todo,holiday));
 assert.equal(e.length,1);assert.equal(e[0].date,'2026-12-22');assert.equal(e[0].start,'17:30');
});
test('weekly lectures group into one review row, preserve selected course and user type',()=>{
 const recurring=event('r1','INFO 5103 Weekly Lecture','DTSTART:20261214T100000\nDTEND:20261214T113000\nRRULE:FREQ=WEEKLY;COUNT=3;BYDAY=MO');
 const items=academic.parseAcademicCalendarIcs(text(recurring));
 assert.equal(items.length,3);
 const rows=academic.academicGroups(items);assert.equal(rows.length,1);assert.equal(rows[0].count,3);
 rows[0].type='assignment';rows[0].course='INFO 5103';
 const chosen=academic.selectedAcademicEvents(rows,[]);
 assert.equal(chosen.length,3);assert.ok(chosen.every(x=>x.type==='assignment'&&x.end===''));
});
test('refresh keeps completed status and stable identifiers; skipped groups are excluded',()=>{
 const feed=text(event('x1','Essay deadline','DTSTART;VALUE=DATE:20261230'));
 const items=academic.parseAcademicCalendarIcs(feed);
 const saved={...items[0],status:'Completed',notes:'Personal notes'};
 const refreshed=academic.selectedAcademicEvents(academic.academicGroups(academic.parseAcademicCalendarIcs(feed)),[saved]);
 assert.equal(refreshed[0].id,saved.id);assert.equal(refreshed[0].status,'Completed');
 assert.equal(refreshed[0].notes,'Personal notes');
 const rows=academic.academicGroups(items);rows[0].selected=false;
 assert.equal(academic.selectedAcademicEvents(rows,[saved]).length,0);
});
test('cancelled events and invalid calendar payloads are excluded',()=>{
 const feed=text(event('cancel','Assignment due','STATUS:CANCELLED\nDTSTART;VALUE=DATE:20261230'));
 assert.equal(academic.parseAcademicCalendarIcs(feed).length,0);
 assert.throws(()=>academic.parseAcademicCalendarIcs('x'.repeat(1024*1024+1)),/1 MB/);
});
test('timed final exam is imported as occupied exam period rather than an assignment deadline',()=>{
 const feed=text(event('exam-1','INFO5126 Final Exam','DTSTART:20261218T130000\nDTEND:20261218T150000'),
   event('exam-due','Final exam assignment deadline','DTSTART;VALUE=DATE:20261219'));
 const items=academic.parseAcademicCalendarIcs(feed);
 const exam=items.find(i=>i.title==='INFO5126 Final Exam');
 assert.equal(exam.type,'exam');assert.equal(exam.start,'13:00');assert.equal(exam.end,'15:00');
 const due=items.find(i=>i.title==='Final exam assignment deadline');assert.equal(due.type,'assignment');
 const reviewed=academic.academicGroups(items);assert.equal(reviewed.find(x=>x.title==='INFO5126 Final Exam').type,'exam');
});
