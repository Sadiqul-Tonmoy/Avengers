import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { setupLocalAuth, registerStudent, verifyStudentPassword, createStudentSession, sessionUser, invalidateSession } from '../server/local-auth.mjs';

const example = {events:[{id:'abc',title:'Chemistry',type:'class',date:'2026-12-15',start:'10:00',end:'11:00',course:'CHEM123',status:'Not started',notes:''}],tasks:[],reminderSettings:{assignments:true,shifts:true,campus:false}};

test('password hashes, sessions, and separate student identities', async () => {
  const db = new DatabaseSync(':memory:');
  const auth=setupLocalAuth(db);
  const alice=await registerStudent(auth,{name:'Alice Example',email:'Alice@Example.com',password:'strong-password-123'});
  const bob=await registerStudent(auth,{name:'Bob Example',email:'bob@example.com',password:'another-strong-password'});
  assert.notEqual(alice.id,bob.id);
  assert.equal(alice.email,'alice@example.com');
  assert.equal(await verifyStudentPassword(auth,{email:'alice@example.com',password:'wrong password'}),null);
  assert.equal((await verifyStudentPassword(auth,{email:'alice@example.com',password:'strong-password-123'})).id,alice.id);
  const dbRow=db.prepare('SELECT password_hash FROM student_users WHERE email=?').get('alice@example.com');
  assert.ok(dbRow.password_hash.length===128 && dbRow.password_hash!=='strong-password-123');
  const token=createStudentSession(auth,alice.id);
  assert.equal(sessionUser(auth,`campusflow_session=${token}`).id,alice.id);
  invalidateSession(auth,`campusflow_session=${token}`);
  assert.equal(sessionUser(auth,`campusflow_session=${token}`),null);
  db.close();
});

async function freePort() {
  return await new Promise((done, fail) => {const s=net.createServer();s.once('error',fail);s.listen(0,'127.0.0.1',()=>{const a=s.address();const p=typeof a==='object'&&a?a.port:0;s.close(()=>done(p));});});
}

test('HTTP login stores each student schedule separately and requires authentication', async (t) => {
  const dir=mkdtempSync(join(tmpdir(),'campusflow-test-'));
  const port=await freePort();
  const origin='http://localhost:4300';
  const base=`http://127.0.0.1:${port}`;
  const server=spawn(process.execPath,['--no-warnings','--experimental-sqlite','server/server.mjs'],{cwd:resolve('.'),env:{...process.env,API_PORT:String(port),FRONTEND_ORIGIN:origin,SQLITE_PATH:join(dir,'test.db'),API_AUDIENCE:'',SPA_CLIENT_ID:''},stdio:'ignore'});
  t.after(()=>{server.kill();rmSync(dir,{recursive:true,force:true});});
  let running=false;
  for(let i=0;i<100;i++){
    if(server.exitCode!==null)break;
    try{const r=await fetch(`${base}/health`);if(r.ok){running=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,60));
  }
  assert.ok(running,'backend started');
  const call=async(path,method='GET',data,token)=>{
    const headers={Origin:origin};if(data!==undefined)headers['Content-Type']='application/json';
    if(token)headers.Cookie=`campusflow_session=${token}`;
    const res=await fetch(base+path,{method,headers,...(data===undefined?{}:{body:JSON.stringify(data)})});
    return {code:res.status,json:await res.json(),cookie:res.headers.get('set-cookie')};
  };
  const none=await call('/api/state');assert.equal(none.code,401);
  const alice=await call('/api/auth/register','POST',{name:'Alice',email:'alice@example.com',password:'alicePassword123!'});
  assert.equal(alice.code,200);
  const tokenA=alice.cookie?.match(/campusflow_session=([\w-]+)/)?.[1];assert.ok(tokenA);
  const bob=await call('/api/auth/register','POST',{name:'Bob',email:'bob@example.com',password:'bobPassword123!'});
  assert.equal(bob.code,200);
  const tokenB=bob.cookie?.match(/campusflow_session=([\w-]+)/)?.[1];assert.ok(tokenB);
  const saved=await call('/api/state','PUT',{revision:0,state:example},tokenA);assert.equal(saved.code,200);
  assert.equal(saved.json.revision,1);
  const bState=await call('/api/state','GET',undefined,tokenB);
  assert.equal(bState.code,200);assert.equal(bState.json.state,null);assert.equal(bState.json.revision,0);
  const aState=await call('/api/state','GET',undefined,tokenA);
  assert.equal(aState.code,200);assert.equal(aState.json.state.events[0].title,'Chemistry');
  const stale=await call('/api/state','PUT',{revision:0,state:example},tokenA);assert.equal(stale.code,409);
  const loggedOut=await call('/api/auth/logout','POST',undefined,tokenA);assert.equal(loggedOut.code,200);
  assert.equal((await call('/api/auth/me','GET',undefined,tokenA)).code,401);
  const login=await call('/api/auth/login','POST',{email:'ALICE@example.com',password:'alicePassword123!'});
  assert.equal(login.code,200);
  const newToken=login.cookie?.match(/campusflow_session=([\w-]+)/)?.[1];
  assert.equal((await call('/api/state','GET',undefined,newToken)).json.revision,1);
  const evil=await fetch(`${base}/api/auth/register`,{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json'},body:JSON.stringify({name:'X',email:'evil@example.com',password:'password12345'})});
  assert.equal(evil.status,403);
});
