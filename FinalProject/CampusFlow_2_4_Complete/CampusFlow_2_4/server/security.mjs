import { createPublicKey, verify as verifySignature } from 'node:crypto';

const tenantKeys = new Map();
function decodeBase64Json(part) {
  try { return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')); }
  catch { throw new Error('Malformed access token'); }
}
export async function verifyMicrosoftToken(token, config, getKeys = fetchTenantKeys) {
  if (typeof token !== 'string' || token.length > 16000) throw new Error('Invalid bearer token');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid JWT format');
  const header = decodeBase64Json(parts[0]);
  const claims = decodeBase64Json(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unsupported JWT signature');
  const tenant = claims.tid;
  if (typeof tenant !== 'string' || !/^[0-9a-f-]{36}$/i.test(tenant)) throw new Error('Missing tenant identifier');
  if (!claims.oid || typeof claims.oid !== 'string') throw new Error('Missing user identifier');
  if (config.allowedTenants?.length && !config.allowedTenants.includes(tenant.toLowerCase())) throw new Error('University tenant not allowed');
  if (claims.iss !== `https://login.microsoftonline.com/${tenant}/v2.0`) throw new Error('Issuer mismatch (API requires v2 access tokens)');
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(config.audience)) throw new Error('Audience mismatch');
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(claims.exp) || claims.exp <= now - 30 || claims.exp > now + 86400 * 2) throw new Error('Token expired or invalid expiration');
  if (!Number.isFinite(claims.iat) || claims.iat > now + 300) throw new Error('Invalid issue timestamp');
  if (claims.nbf && (typeof claims.nbf !== 'number' || claims.nbf > now + 30)) throw new Error('Token not active');
  if (typeof claims.scp !== 'string' || !claims.scp.split(' ').includes('access_as_user')) throw new Error('Required API permission missing');
  if (config.spaClientId && claims.azp !== config.spaClientId) throw new Error('Wrong authorized client');
  const keys = await getKeys(tenant);
  const jwk = keys.find(k => k.kid === header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig'));
  if (!jwk) throw new Error('Token signing key not found');
  const key = createPublicKey({ key: jwk, format: 'jwk' });
  if (!verifySignature('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))) {
    throw new Error('Invalid token signature');
  }
  return { userId: `${tenant}:${claims.oid}`, name: (claims.name || '').slice(0, 150) };
}
async function fetchTenantKeys(tenant) {
  const cached = tenantKeys.get(tenant);
  if (cached && cached.until > Date.now()) return cached.keys;
  const url = `https://login.microsoftonline.com/${tenant}/discovery/v2.0/keys`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('Unable to retrieve university token signing keys');
    const data = await response.json();
    if (!Array.isArray(data.keys)) throw new Error('Invalid Microsoft signing keys');
    tenantKeys.set(tenant, { keys: data.keys, until: Date.now() + 3600_000 });
    return data.keys;
  } finally { clearTimeout(timeout); }
}

export function validateState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Missing state');
  const { events, tasks, reminderSettings } = value;
  if (!Array.isArray(events) || !Array.isArray(tasks) || !reminderSettings || typeof reminderSettings !== 'object') throw new Error('Invalid planner data');
  if (events.length > 2000 || tasks.length > 2000) throw new Error('Too many planner entries');
  const string = (v, length) => typeof v === 'string' && v.length <= length;
  const validDate = value => {
    if(typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y,m,d]=value.split('-').map(Number);
    const parsed=new Date(Date.UTC(y,m-1,d));
    return parsed.getUTCFullYear()===y && parsed.getUTCMonth()+1===m && parsed.getUTCDate()===d;
  };
  const validTime = value => typeof value==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  const statuses = ['Not started', 'In progress', 'Completed'];
  for (const e of events) {
    if (!e || !string(e.id,120) || !string(e.title,250) || !['class','exam','assignment','work','campus'].includes(e.type)
      || !validDate(e.date) || !validTime(e.start) ||
      !(e.type==='assignment' ? (e.end==='' || validTime(e.end)) : (validTime(e.end) && e.start<e.end))
      || !string(e.course,250) || !statuses.includes(e.status) || !string(e.notes,3000)
      || (e.location !== undefined && !string(e.location,250))
      || (e.category !== undefined && !string(e.category,100))
      || (e.rsvp !== undefined && typeof e.rsvp !== 'boolean')) throw new Error('Invalid calendar item');
  }
  for (const t of tasks) {
    if (!t || !string(t.id,120) || !string(t.title,250) || !validDate(t.date)
      || !['High','Medium','Low'].includes(t.priority) || typeof t.done !== 'boolean'
      || !string(t.notes,3000)) throw new Error('Invalid task');
  }
  if (['assignments','shifts','campus'].some(k=>typeof reminderSettings[k] !== 'boolean')) throw new Error('Invalid reminder settings');
  return { events: events.map(({id,title,type,date,start,end,course,status,notes,location,category,rsvp}) =>
    ({id,title,type,date,start,end,course,status,notes,...(location !== undefined?{location}:{}),...(category !== undefined?{category}:{}),...(rsvp !== undefined?{rsvp}:{})})),
    tasks: tasks.map(({id,title,date,priority,done,notes})=>({id,title,date,priority,done,notes})),
    reminderSettings: {assignments:reminderSettings.assignments,shifts:reminderSettings.shifts,campus:reminderSettings.campus} };
}
