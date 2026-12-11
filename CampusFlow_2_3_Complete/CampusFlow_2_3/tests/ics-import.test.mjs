import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const code = ts.transpileModule(readFileSync(new URL('../src/app/ics-import.ts',import.meta.url),'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const exports = {};
vm.runInNewContext(code, { exports, Date, Set, Math, String, Number, Object, Error, Array,
  require:(name)=>{if(name==='./schedule.service')return {
    validDate: v=>/^\d{4}-\d{2}-\d{2}$/.test(v), validTime: v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)};
    throw new Error(`Unexpected import ${name}`);
  }
});
const event=`BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:course-123\nSUMMARY:Programming Lab\nDTSTART:20261116T100000\nDTEND:20261116T113000\nRRULE:FREQ=WEEKLY;COUNT=3;BYDAY=MO\nEND:VEVENT\nEND:VCALENDAR`;
test('imports weekly repeating university classes',()=>{
 const result=exports.parseTimetableIcs(event);
 assert.equal(result.length,3);
 assert.deepEqual(Array.from(result.map(x=>x.date)),['2026-11-16','2026-11-23','2026-11-30']);
});
test('same calendar import gets stable IDs',()=>{
 assert.equal(exports.parseTimetableIcs(event)[0].id,exports.parseTimetableIcs(event)[0].id);
});
test('rejects unsupported and oversized files',()=>{
 assert.equal(exports.parseTimetableIcs('invalid file').length,0);
 assert.throws(()=>exports.parseTimetableIcs('x'.repeat(1024*1024+1)));
});
