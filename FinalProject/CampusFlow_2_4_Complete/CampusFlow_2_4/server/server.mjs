import { createServer } from 'node:http';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { verifyMicrosoftToken, validateState } from './security.mjs';
import { fetchCalendarFeed } from './calendar-links.mjs';
import { setupLocalAuth, registerStudent, verifyStudentPassword, createStudentSession, sessionUser, invalidateSession, sessionCookie, clearSessionCookie } from './local-auth.mjs';

if (existsSync('server/.env')) process.loadEnvFile('server/.env');
const port = Number(process.env.API_PORT || '4310');
const allowedOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:4300';
const dbPath = resolve(process.env.SQLITE_PATH || 'server/data/campusflow.db');
mkdirSync(dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS user_states (
  user_id TEXT PRIMARY KEY, revision INTEGER NOT NULL, state_json TEXT NOT NULL, updated_at TEXT NOT NULL
);`);
const localAuth = setupLocalAuth(db);
// Recreate SQLite statements per operation to avoid stale/finalized handles.
// Keeping db in each closure ensures the connection stays reachable.
const read = { get: (userId) => db.prepare('SELECT revision, state_json, updated_at FROM user_states WHERE user_id=?').get(userId) };
const insert = { run: (...values) => db.prepare('INSERT INTO user_states (user_id, revision, state_json, updated_at) VALUES (?,?,?,?)').run(...values) };
const update = { run: (...values) => db.prepare('UPDATE user_states SET revision=?, state_json=?, updated_at=? WHERE user_id=?').run(...values) };
const remove = { run: (userId) => db.prepare('DELETE FROM user_states WHERE user_id=?').run(userId) };
const authConfig = {
  audience: process.env.API_AUDIENCE || '', spaClientId: process.env.SPA_CLIENT_ID || '',
  allowedTenants: (process.env.ALLOWED_TENANTS || '').toLowerCase().split(',').filter(Boolean)
};
const configured = Boolean(authConfig.audience && authConfig.spaClientId)
  && !authConfig.audience.includes('REPLACE_') && !authConfig.spaClientId.includes('REPLACE_');

function json(res, status, data, origin, extras={}) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8',
    'Cache-Control': 'no-store', 'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer', 'Vary':'Origin', ...extras,
    ...(origin === allowedOrigin ? {'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Credentials':'true'} : {}) });
  res.end(JSON.stringify(data));
}
async function bodyJson(req) {
  let size=0; const chunks=[];
  for await (const chunk of req) { size+=chunk.length; if(size>600000) throw new Error('Body exceeds 600 KB limit'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('Invalid JSON body'); }
}
const loginAttempts=new Map();
const api = createServer(async (req,res) => {
  const origin=req.headers.origin;
  if (origin && origin !== allowedOrigin) return json(res,403,{error:'Origin is not allowed'},origin);
  // Require an exact known origin for every browser-style mutation, including login.
  if (['POST','PUT','DELETE'].includes(req.method) && origin !== allowedOrigin) return json(res,403,{error:'Untrusted request origin'},origin);
  if(req.method==='OPTIONS') {
    res.writeHead(204, {'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods':'GET,PUT,DELETE,POST,OPTIONS',
      'Access-Control-Allow-Headers':'Authorization,Content-Type',
      'Access-Control-Allow-Credentials':'true',
      'Access-Control-Max-Age':'300', 'Vary':'Origin'});
    return res.end();
  }
  const path = (req.url || '').split('?')[0];
  if (path==='/health' && req.method==='GET') return json(res,200,{status:'ok',authConfigured:configured},origin);
  if(path.startsWith('/api/auth/')) {
    const secureCookie = process.env.COOKIE_SECURE === 'true';
    const session = sessionUser(localAuth, req.headers.cookie);
    if(path==='/api/auth/me' && req.method==='GET') {
      return session ? json(res,200,{user:session},origin) : json(res,401,{error:'Not signed in'},origin);
    }
    if(path==='/api/auth/logout' && req.method==='POST') {
      invalidateSession(localAuth, req.headers.cookie);
      return json(res,200,{signedOut:true},origin,{'Set-Cookie':clearSessionCookie(secureCookie)});
    }
    if ((path==='/api/auth/register' || path==='/api/auth/login') && req.method==='POST') {
      const address = req.socket.remoteAddress || 'unknown';
      const now=Date.now();
      const attempt=loginAttempts.get(address) || {count:0, until:now+15*60_000};
      if(now>attempt.until){attempt.count=0;attempt.until=now+15*60_000;}
      if(attempt.count>=30)return json(res,429,{error:'Too many attempts. Try again later.'},origin);
      attempt.count++;loginAttempts.set(address,attempt);
      if(loginAttempts.size>1000)for(const [key,val] of loginAttempts) if(val.until<now)loginAttempts.delete(key);
      try {
        const payload=await bodyJson(req);
        let user;
        if(path==='/api/auth/register')user=await registerStudent(localAuth,payload);
        else user=await verifyStudentPassword(localAuth,payload);
        if(!user) return json(res,401,{error:'Email or password is incorrect.'},origin);
        invalidateSession(localAuth,req.headers.cookie);
        const token=createStudentSession(localAuth,user.id);
        return json(res,200,{user},origin,{'Set-Cookie':sessionCookie(token,secureCookie)});
      } catch (err) {
        // Log the actual server-side exception so registration/login failures can be diagnosed.
        // Do not log the request payload, password, or session cookie.
        console.error(`[CampusFlow] ${path} failed:`, err);

        // Validation and duplicate-account errors are expected; internal failures are 500.
        const status = err?.status === 409 ? 409 : err?.status === 400 ? 400 : 500;
        return json(res, status, {
          error: status === 500 ? 'Unable to process account request.' : err.message
        }, origin);
      }
    }
    return json(res,404,{error:'Not found'},origin);
  }
  if(path==='/api/calendar/feed' && req.method==='POST') {
    if(!sessionUser(localAuth,req.headers.cookie))return json(res,401,{error:'Please sign in to connect a calendar.'},origin);

    try {
      // A limited, read-only, provider-restricted feed fetcher. Never record the URL.
      const body=await bodyJson(req);
      const ics=await fetchCalendarFeed(body?.url);
      return json(res,200,{ics},origin);
    } catch(e) {
      const message=e instanceof Error?e.message:'Unable to retrieve calendar feed.';
      // Avoid exposing private calendar URLs in errors.
      const safeMessage=message.includes('http')?'Unable to retrieve calendar feed. Check the link and connection.':message;
      return json(res,400,{error:safeMessage},origin);
    }
  }
  if(path!=='/api/state' || !['GET','PUT','DELETE'].includes(req.method)) return json(res,404,{error:'Not found'},origin);
  try {
    const student=sessionUser(localAuth,req.headers.cookie);
    const header=req.headers.authorization || '';
    let userId;
    if(student)userId=student.id;
    else if(configured && header.startsWith('Bearer '))({userId}=await verifyMicrosoftToken(header.slice(7),authConfig));
    else return json(res,401,{error:'Sign in required'},origin);
    const existing = read.get(userId);
    if(req.method==='GET') return json(res,200,{revision:existing?.revision || 0,
      state:existing ? JSON.parse(existing.state_json) : null,updatedAt:existing?.updated_at || null},origin);
    if(req.method==='DELETE') {
      remove.run(userId);
      return json(res,200,{deleted:true},origin);
    }
    const payload = await bodyJson(req);
    if (!Number.isSafeInteger(payload.revision) || payload.revision<0) return json(res,400,{error:'Invalid revision'},origin);
    const currentRevision = existing?.revision || 0;
    if(payload.revision!==currentRevision) return json(res,409,{error:'Data changed on another device. Restore the latest cloud version before saving.',revision:currentRevision},origin);
    const clean=validateState(payload.state);
    const saved=JSON.stringify(clean), next=currentRevision+1, timestamp=new Date().toISOString();
    if (Buffer.byteLength(saved)>500000) return json(res,413,{error:'Schedule too large'},origin);
    if(existing) update.run(next,saved,timestamp,userId);
    else insert.run(userId,next,saved,timestamp);
    return json(res,200,{revision:next,updatedAt:timestamp},origin);
  } catch(err) {
    const msg=String(err?.message || 'Request failed');
    const badData=/Invalid|Missing|Too many|exceeds|large|Too large/.test(msg) && !msg.includes('token');
    if(!badData) console.warn('API rejected a request:', msg);
    return json(res,badData?400:401,{error:badData?msg:'Authentication failed or service unavailable'},origin);
  }
});
api.listen(port, '127.0.0.1', () => console.log(`CampusFlow API: http://localhost:${port} [student accounts ready; Entra ${configured?'configured':'not configured'}]`));
