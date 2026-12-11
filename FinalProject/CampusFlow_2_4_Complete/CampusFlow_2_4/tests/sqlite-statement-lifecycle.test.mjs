import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {setupLocalAuth, registerStudent, verifyStudentPassword, createStudentSession, sessionUser, invalidateSession} from '../server/local-auth.mjs';

test('account queries and sessions remain usable across async work and repeated calls', async () => {
  const db = new DatabaseSync(':memory:');
  const auth = setupLocalAuth(db);
  const user = await registerStudent(auth, {name:'Test Student',email:'test@campusflow.example',password:'longSecurePassword123!'});
  for (let n=0; n<50; n++) {
    if (globalThis.gc) globalThis.gc();
    const current = await verifyStudentPassword(auth,{email:'TEST@campusflow.example',password:'longSecurePassword123!'});
    assert.equal(current?.id,user.id);
    const token = createStudentSession(auth,user.id);
    assert.equal(sessionUser(auth,`campusflow_session=${token}`)?.id,user.id);
    invalidateSession(auth,`campusflow_session=${token}`);
    assert.equal(sessionUser(auth,`campusflow_session=${token}`),null);
  }
  db.close();
});
