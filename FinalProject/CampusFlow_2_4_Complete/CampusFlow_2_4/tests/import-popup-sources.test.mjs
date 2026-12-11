import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source=(x)=>readFileSync(new URL(`../src/app/${x}.ts`,import.meta.url),'utf8');
test('screenshot work/class importer requires review popup and confirm',()=>{
 const s=source('screenshot-import.component');
 assert.match(s,/import-modal-backdrop/);assert.match(s,/reviewOpen=true/);
 assert.match(s,/Confirm & import/);assert.match(s,/reviewOpen=false/);
});
test('assignment screenshot importer uses same confirmation popup',()=>{
 const s=source('assignment-screenshot.component');
 assert.match(s,/import-modal-backdrop/);assert.match(s,/Review assignment deadlines/);
 assert.match(s,/Confirm & import/);
});
test('calendar-link and ICS file imports show editable review popup',()=>{
 const s=source('university-connect.component');
 assert.match(s,/feedReviewOpen && feedGroups.length/);assert.match(s,/reviewSource='file';this.feedReviewOpen=true/);
 assert.match(s,/Confirm & import/);
});
test('To-Do shows only user-added tasks, no auto assignment feed',()=>{
 const s=source('todo.component');
 assert.match(s,/store.sortedTasks\(\)/);
 assert.doesNotMatch(s,/dueAssignments|store.openAssignments|completeAssignment\(/);
});
