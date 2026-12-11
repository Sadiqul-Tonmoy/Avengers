/** Academic iCalendar import for CampusFlow.
 * Supports timed classes, timed deadlines, all-day/date-only assignments and VTODO DUE entries.
 * Classification is a suggestion: the student must review the import before using deadlines.
 * This is a one-way import, not an LMS API connection.
 */
import { CalendarEvent, EventType, validDate, validTime } from './schedule.service';
import { parseTimetableIcs } from './ics-import';

export type AcademicType = 'class' | 'exam' | 'assignment';
export interface AcademicChoice { selected: boolean; type: AcademicType; course: string; }
export interface AcademicReviewGroup extends AcademicChoice {
  key: string; title: string; count: number; firstDate: string; lastDate: string;
  sampleTime: string; entries: CalendarEvent[];
}

function unescapeIcs(v: string): string {
  return v.replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
}
function records(text: string): Array<Record<string,string>> {
  const lines = text.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').split('\n');
  const list: Array<Record<string,string>> = [];
  let record: Record<string,string> | null = null;
  for (const raw of lines) {
    const line=raw.trimEnd();
    if (line==='BEGIN:VEVENT'||line==='BEGIN:VTODO') { record={}; continue; }
    if (line==='END:VEVENT'||line==='END:VTODO') { if(record) list.push(record); record=null; continue; }
    if (!record) continue;
    const colon=line.indexOf(':');
    if(colon>0) record[line.slice(0,colon).toUpperCase()]=line.slice(colon+1);
  }
  return list.slice(0,1000);
}
function field(item: Record<string,string>, key: string): string {
  return Object.entries(item).find(([name])=>name.split(';')[0]===key)?.[1]||'';
}
function isAssignment(item: Record<string,string>): boolean {
  const title=unescapeIcs(field(item,'SUMMARY'));
  const category=unescapeIcs(field(item,'CATEGORIES'));
  const desc=unescapeIcs(field(item,'DESCRIPTION')).slice(0,700);
  // Match strong deadline cues. Generic all-day celebrations are not treated as assignments.
  return /\b(assignments?|assessment|homework|coursework|deadline|submission|submit|due|quizzes?|exam(?:ination)?s?|essay|research paper|graded|dropbox)\b/i.test(`${title} ${category} ${desc}`)
    || /\b(?:lab|project|challenge)\s*#?\d+\b/i.test(title);
}
function isExam(title:string):boolean {
  return /\b(?:midterm|final\s+exam|exam(?:ination)?|in[- ]person\s+test|practical\s+test)\b/i.test(title) && !/\b(?:due|deadline|submission|submit)\b/i.test(title);
}
function courseFor(item: Record<string,string>): string {
  const text=[field(item,'SUMMARY'),field(item,'CATEGORIES'),field(item,'DESCRIPTION')].join(' ');
  return text.match(/\b[A-Z]{2,7}[ -]?\d{3,5}[A-Z]?\b/i)?.[0].replace(/\s+/g,' ').toUpperCase() || 'University calendar';
}
function stableId(uid:string,date:string):string {
  let hash=2166136261;
  for (const c of `${uid}/${date}`) hash=Math.imul(hash^c.charCodeAt(0),16777619);
  return `ics-${(hash>>>0).toString(16)}-${date}`;
}
function icsDateTime(raw: string): {date:string;time:string}|null {
  const m=/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(raw);
  if(!m)return null;
  const y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]);
  // Date-only and floating times are institution-local. UTC is converted to browser-local.
  let date=`${m[1]}-${m[2]}-${m[3]}`;
  let time=m[4]?`${m[4]}:${m[5]}`:'23:59';
  if(m[7]){
    const dt=new Date(Date.UTC(y,mo-1,d,Number(m[4]),Number(m[5])));
    date=`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    time=`${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
  }
  return validDate(date)&&validTime(time)?{date,time}:null;
}
function timedValue(item:Record<string,string>,name:string):string {
  return field(item,name);
}
/** Parse a subscription feed and suggest which VEVENTs are classes vs coursework.
 * Events with no end time are included only when assignment-like. All-day, non-academic
 * events are skipped; the student can still import other events via the standard calendar.
 */
export function parseAcademicCalendarIcs(text: string): CalendarEvent[] {
  if(text.length>1024*1024)throw new Error('Calendar file exceeds the 1 MB limit.');
  const results: CalendarEvent[]=[];const seen=new Set<string>();
  for (const item of records(text)) {
    if(field(item,'STATUS').toUpperCase()==='CANCELLED')continue;
    const title=unescapeIcs(field(item,'SUMMARY')||'Untitled calendar item').slice(0,160);
    const assignment=isAssignment(item);
    const type:AcademicType=assignment?'assignment':'class';
    const uid=field(item,'UID')||`${title}-${field(item,'DTSTART')}-${field(item,'DUE')}`;
    const course=courseFor(item);
    const description=unescapeIcs(field(item,'DESCRIPTION')).replace(/<[^>]*>/g,' ').slice(0,360);
    const location=unescapeIcs(field(item,'LOCATION')).slice(0,200);
    const rawStart=timedValue(item,'DTSTART');
    const rawEnd=timedValue(item,'DTEND');
    const rawDue=timedValue(item,'DUE');
    // A timed examination is an occupied period, not a one-point assignment deadline.
    const eventType:AcademicType=isExam(title)&&rawStart&&rawEnd?'exam':type;
    // Use the existing tested parser for ordinary and weekly recurring timed events.
    const ev=['BEGIN:VCALENDAR','BEGIN:VEVENT',...Object.entries(item).map(([k,v])=>`${k}:${v}`),'END:VEVENT','END:VCALENDAR'].join('\n');
    const timed=rawStart&&rawEnd?parseTimetableIcs(ev):[];
    if(timed.length){
      for(const e of timed){
        if(seen.has(e.id))continue;seen.add(e.id);
        results.push({...e,type:eventType,course,status:'Not started',end:e.end,
          notes:description?`Imported from university calendar · ${description}`:'Imported from university calendar',location});
      }
    } else if(assignment) {
      // D2L/Google can publish due dates without DTSTART/DTEND, or as all-day events.
      // The source's absence of an exact due time must be made clear to the student.
      const source=rawDue||rawStart;
      const due=icsDateTime(source);
      if(!due)continue;
      const key=stableId(uid,due.date);
      if(seen.has(key))continue;seen.add(key);
      const unknownTime=/^\d{8}$/.test(source);
      results.push({id:key,title,type:'assignment',date:due.date,start:due.time,end:'',course,
        status:'Not started',notes:`Imported from university calendar. ${unknownTime?'No time was provided: 11:59 PM is a placeholder; confirm the actual deadline. ':''}${description}`.slice(0,500),location});
    }
    if(results.length>=2000)break;
  }
  return results.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
}

/** Group repeat occurrences into one editable row; the selection applies to that entire series. */
export function academicGroups(events:readonly CalendarEvent[],previous:Record<string,AcademicChoice>={}):AcademicReviewGroup[]{
  const groups=new Map<string,AcademicReviewGroup>();
  for(const e of events){
    const key=`${e.title.toLowerCase()}|${e.start}|${e.type}`;
    let row=groups.get(key);
    if(!row){
      const previousChoice=previous[key];
      row={key,title:e.title,firstDate:e.date,lastDate:e.date,sampleTime:e.start,
        type:previousChoice?.type||((e.type==='assignment'||e.type==='exam')?e.type:'class'),
        selected:previousChoice?.selected??true,course:previousChoice?.course||e.course,
        count:0,entries:[]};
      groups.set(key,row);
    }
    row.count++;row.entries.push(e);
    if(e.date<row.firstDate)row.firstDate=e.date;
    if(e.date>row.lastDate)row.lastDate=e.date;
  }
  return [...groups.values()];
}
/** Keep personal assignment progress and user-selected event type during feed refresh. */
export function selectedAcademicEvents(groups:readonly AcademicReviewGroup[],existing:readonly CalendarEvent[]):CalendarEvent[]{
  const byId=new Map(existing.map(e=>[e.id,e]));
  const next:CalendarEvent[]=[];
  for(const group of groups){
    if(!group.selected)continue;
    for(const event of group.entries){
      const old=byId.get(event.id);
      const newType:EventType=group.type;
      if((newType==='class'||newType==='exam')&&(!event.end||event.end<=event.start))continue; // Never invent a class period for date-only items.
      next.push({...event,type:newType,course:group.course.trim().slice(0,120)||'University calendar',
        end:newType==='assignment'?'':(event.end||'23:59'),
        status:newType==='assignment'&&old?.type==='assignment'?old.status:'Not started',
        notes:old?.notes&&old.notes!==event.notes?old.notes:event.notes});
    }
  }
  return next;
}
