import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const req=createRequire(import.meta.url);
const ts=req('typescript');
const js=ts.transpileModule(readFileSync(new URL('../src/app/screenshot-parse.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};
vm.runInNewContext(js,{exports,Date,Set,Math,String,Number,Object,Error,Array,require:(name)=>{
 if(name==='./schedule.service')return {validDate:(s)=>/^20\d{2}-\d\d-\d\d$/.test(s),validTime:(s)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s)};
 throw new Error('Unexpected import '+name);
}});
const {parseScreenshotText,screenshotEvents}=exports;
test('recognizes weekday class rows and time range',()=>{
 const result=parseScreenshotText('MONDAY\nINFO 5103 Programming 10:00 AM - 12:00 PM\nTUESDAY\nDatabase 13:00 - 15:00',2026);
 assert.equal(result.length,2);
 assert.equal(result[0].weekday,'mon');assert.equal(result[0].start,'10:00');assert.equal(result[0].end,'12:00');
 assert.equal(result[1].weekday,'tue');assert.equal(result[1].end,'15:00');
});
test('recognized shifts with explicit dates import only once',()=>{
 const rows=parseScreenshotText('2026-12-11 Cafe Shift 15:00 - 20:00');
 assert.equal(rows.length,1);assert.equal(rows[0].date,'2026-12-11');
 const events=screenshotEvents(rows,'work','2026-12-01','2027-01-01',true,'roster.png');
 assert.equal(events.length,1);assert.equal(events[0].type,'work');
});
test('weekday class repeats weekly and keeps repeatable IDs',()=>{
 const rows=parseScreenshotText('Monday Java 09:00-11:00');
 const a=screenshotEvents(rows,'class','2026-12-07','2026-12-21',true,'timetable.png');
 const b=screenshotEvents(rows,'class','2026-12-07','2026-12-21',true,'timetable.png');
 assert.equal(a.length,3);assert.equal(a[0].id,b[0].id);
});
test('does not accept missing schedule day or invalid times',()=>{
 const rows=[{key:'1',title:'Example',date:'',weekday:'',start:'10:00',end:'11:00',notes:''}];
 assert.throws(()=>screenshotEvents(rows,'class','2026-12-01','2026-12-31',false,'demo'));
 rows[0].date='2026-12-01'; rows[0].end='09:00';
 assert.throws(()=>screenshotEvents(rows,'class','2026-12-01','2026-12-31',false,'demo'));
});
