import { CalendarEvent, EventType, validDate, validTime } from './schedule.service';

interface IcsEntry { [key: string]: string; }
const weekdays: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function field(event: IcsEntry, key: string): string {
  return Object.entries(event).find(([k]) => k.split(';')[0] === key)?.[1] || '';
}
function unescapeText(value: string): string {
  return value.replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
}
function parseValue(value: string): { date: string; time: string; instant: number } | null {
  // UTC values get converted into the browser's local date/time; floating/TZID values
  // are treated as university-local wall times. Cross-timezone imports need review.
  if (!/^\d{8}(T\d{6}Z?)?$/.test(value)) return null;
  const y = +value.slice(0, 4), m = +value.slice(4, 6), d = +value.slice(6, 8);
  const h = value.length > 8 ? +value.slice(9, 11) : 0;
  const min = value.length > 8 ? +value.slice(11, 13) : 0;
  const dateObject = value.endsWith('Z') ? new Date(Date.UTC(y, m - 1, d, h, min)) : new Date(y, m - 1, d, h, min);
  if (Number.isNaN(dateObject.getTime())) return null;
  const date = `${dateObject.getFullYear()}-${String(dateObject.getMonth() + 1).padStart(2, '0')}-${String(dateObject.getDate()).padStart(2, '0')}`;
  const time = `${String(dateObject.getHours()).padStart(2, '0')}:${String(dateObject.getMinutes()).padStart(2, '0')}`;
  return validDate(date) && validTime(time) ? { date, time, instant: dateObject.getTime() } : null;
}
function calendarDate(value: string): Date { const [y,m,d]=value.split('-').map(Number); return new Date(y,m-1,d); }
function keyDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2, '0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function stableId(uid: string, date: string): string {
  // Stable IDs make re-import of the same university .ics file idempotent.
  let hash = 2166136261;
  for (const ch of `${uid}/${date}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return `ics-${(hash >>> 0).toString(16)}-${date}`;
}

/** A safe subset: timed VEVENTs and simple weekly RRULEs (COUNT/UNTIL/BYDAY).
 * No external scripts, HTML, network requests, or credentials are processed.
 */
export function parseTimetableIcs(text: string, type: EventType = 'class'): CalendarEvent[] {
  if (text.length > 1024 * 1024) throw new Error('Calendar file is too large (1 MB maximum).');
  const unfolded = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const entries: IcsEntry[] = [];
  let current: IcsEntry | null = null;
  for (const raw of unfolded) {
    const line = raw.trimEnd();
    if (line === 'BEGIN:VEVENT') { current = {}; continue; }
    if (line === 'END:VEVENT') { if (current) entries.push(current); current = null; continue; }
    if (!current) continue;
    const colon = line.indexOf(':');
    if (colon > 0) current[line.slice(0, colon).toUpperCase()] = line.slice(colon + 1);
  }
  const result: CalendarEvent[] = [];
  const seen = new Set<string>();
  const maxDate = new Date(); maxDate.setFullYear(maxDate.getFullYear() + 2);
  for (const item of entries.slice(0, 1000)) {
    if (field(item, 'STATUS').toUpperCase() === 'CANCELLED') continue;
    const start = parseValue(field(item, 'DTSTART'));
    const end = parseValue(field(item, 'DTEND'));
    if (!start || !end || end.instant <= start.instant) continue;
    // We only support appointments contained in one local day.
    if (start.date !== end.date || start.time >= end.time) continue;
    const title = unescapeText(field(item, 'SUMMARY') || 'Untitled class').slice(0, 160);
    const uid = field(item, 'UID') || `${title}-${start.date}-${start.time}`;
    const rules = Object.fromEntries(field(item, 'RRULE').split(';').filter(x=>x.includes('=')).map(x=>x.split('=',2))) as Record<string,string>;
    const excluded = new Set(field(item, 'EXDATE').split(',').map(x=>parseValue(x)?.date).filter(Boolean));
    const dates: string[] = [];
    if (rules['FREQ'] === 'WEEKLY') {
      const byDay = (rules['BYDAY'] || Object.keys(weekdays).find(x=>weekdays[x]===calendarDate(start.date).getDay()) || '').split(',').filter(x=>x in weekdays);
      const count = Math.max(1, Math.min(104, Number(rules['COUNT'] || '104') || 104));
      const until = rules['UNTIL'] ? parseValue(rules['UNTIL'])?.instant : undefined;
      const initial = calendarDate(start.date);
      let occurrences = 0;
      const interval = Math.max(1, Math.min(52, Number(rules['INTERVAL'] || '1') || 1));
      for (let d=0; d<730 && occurrences<count;d++) {
        const target = new Date(initial.getFullYear(), initial.getMonth(), initial.getDate() + d);
        if (target>maxDate || (until && target.getTime()>until)) break;
        const weeks = Math.floor(d/7);
        if (weeks%interval !== 0 || !byDay.some(day=>weekdays[day]===target.getDay())) continue;
        occurrences++;
        dates.push(keyDate(target));
      }
    } else dates.push(start.date);
    for (const date of dates) {
      if (excluded.has(date)) continue;
      const id = stableId(uid, date);
      if (seen.has(id)) continue;
      seen.add(id);
      result.push({id, title, type, date, start:start.time, end:end.time,
        course:'', status:'Not started', notes:'Imported from calendar file',
        location:unescapeText(field(item,'LOCATION')).slice(0,200)});
      if (result.length>=2000) return result;
    }
  }
  return result;
}
