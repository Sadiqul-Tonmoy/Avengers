/** Student account authentication for the development API.
 * Sessions use unpredictable HttpOnly cookies; the DB stores only SHA-256 token hashes.
 * Passwords are salted and scrypt-derived. No browser-readable auth tokens.
 */
import { randomBytes, randomUUID, createHash, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCallback);
const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const maxPasswordLength = 128;
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const normalizeEmail = v => typeof v === 'string' ? v.trim().toLowerCase() : '';
export function setupLocalAuth(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS student_users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT COLLATE NOCASE NOT NULL UNIQUE,
    password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS student_sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL, FOREIGN KEY(user_id) REFERENCES student_users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_session_expiration ON student_sessions(expires_at);
  `);
  // Prepare statements at the point of use and keep a strong reference to db.
  // Some Node.js sqlite builds can invalidate long-lived prepared statements;
  // these lightweight wrappers retain the existing call interface without
  // leaving statement handles alive between incoming HTTP requests.
  return {
    db,
    getUserByEmail: {
      get: (email) => db.prepare('SELECT * FROM student_users WHERE email=?').get(email)
    },
    createUser: {
      run: (...values) => db.prepare('INSERT INTO student_users (id,name,email,password_salt,password_hash,created_at) VALUES (?,?,?,?,?,?)').run(...values)
    },
    findSession: {
      get: (hash) => db.prepare('SELECT u.id, u.name, u.email, s.expires_at FROM student_sessions s JOIN student_users u ON u.id=s.user_id WHERE s.token_hash=?').get(hash)
    },
    createSession: {
      run: (...values) => db.prepare('INSERT INTO student_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').run(...values)
    },
    deleteSession: {
      run: (hash) => db.prepare('DELETE FROM student_sessions WHERE token_hash=?').run(hash)
    },
    deleteExpired: {
      run: (timestamp) => db.prepare('DELETE FROM student_sessions WHERE expires_at<?').run(timestamp)
    }
  };
}
function publicUser(row) { return { id: row.id, name: row.name, email: row.email }; }
function badInput(reason) { const e = new Error(reason); e.status = 400; throw e; }
export async function registerStudent(auth, data) {
  const name = typeof data?.name === 'string' ? data.name.trim().replace(/\s+/g,' ') : '';
  const email = normalizeEmail(data?.email);
  const password = data?.password;
  if (name.length < 2 || name.length > 100) badInput('Your name must be between 2 and 100 characters.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) badInput('Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 10 || password.length > maxPasswordLength) badInput('Password must be 10 to 128 characters.');
  if (auth.getUserByEmail.get(email)) { const e = new Error('An account with this email already exists.'); e.status = 409; throw e; }
  const salt = randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)).toString('hex');
  const user = { id: `student:${randomUUID()}`, name, email };
  try {
    auth.createUser.run(user.id, user.name, user.email, salt, hash, new Date().toISOString());
  } catch (e) {
    if (String(e).includes('UNIQUE')) { const err = new Error('An account with this email already exists.'); err.status=409; throw err; }
    throw e;
  }
  return user;
}
export async function verifyStudentPassword(auth, data) {
  const email = normalizeEmail(data?.email);
  const password = data?.password;
  if (typeof password !== 'string' || password.length > maxPasswordLength || !email || email.length > 254) return null;
  const stored = auth.getUserByEmail.get(email);
  // Work factor is applied even for unknown accounts, reducing timing enumeration.
  const salt = stored?.password_salt || '00000000000000000000000000000000';
  const derived = await scrypt(password, salt, 64);
  const expected = stored ? Buffer.from(stored.password_hash, 'hex') : Buffer.alloc(64);
  if (expected.length !== derived.length || !timingSafeEqual(derived, expected) || !stored) return null;
  return publicUser(stored);
}
export function createStudentSession(auth, userId) {
  const token = randomBytes(32).toString('base64url');
  auth.createSession.run(tokenHash(token), userId, Math.floor(Date.now()/1000) + SESSION_SECONDS);
  return token;
}
export function getCookieToken(header) {
  if(typeof header!=='string') return null;
  const field = header.split(';').map(s=>s.trim()).find(s=>s.startsWith('campusflow_session='));
  if (!field) return null;
  const token = field.slice('campusflow_session='.length);
  return /^[a-zA-Z0-9_-]{43}$/.test(token) ? token : null;
}
export function sessionUser(auth, header) {
  const token = getCookieToken(header);
  if (!token) return null;
  const row = auth.findSession.get(tokenHash(token));
  return row && row.expires_at > Math.floor(Date.now()/1000) ? publicUser(row) : null;
}
export function invalidateSession(auth, header) {
  const token=getCookieToken(header);
  if(token)auth.deleteSession.run(tokenHash(token));
}
export function sessionCookie(token, secure=false) {
  return `campusflow_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_SECONDS}${secure?'; Secure':''}`;
}
export function clearSessionCookie(secure=false) {
  return `campusflow_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure?'; Secure':''}`;
}
