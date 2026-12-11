import { CalendarEvent, EventType, validDate, validTime } from './schedule.service';

/** OCR is fallible. These rules only propose rows, never save automatically. */
export interface ScreenshotRow {
  key: string;
  title: string;
  date: string;
  weekday: string;
  start: string;
  end: string;
  notes: string;
}
const dayIndexes: Record<string,number> = {sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};
const dayRegex = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b/i;
const timeRegex = /\b(\d{1,2}(?::[0-5]\d)?\s*(?:a\.?m\.?|p\.?m\.?)?|(?:[01]\d|2[0-3]):[0-5]\d)\s*(?:[-–—]|to)\s*(\d{1,2}(?::[0-5]\d)?\s*(?:a\.?m\.?|p\.?m\.?)?|(?:[01]\d|2[0-3]):[0-5]\d)\b/i;
const monthNames:Record<string,number> = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
const iso = /\b(20\d\d)[-\/.](0?[1-9]|1[0-2])[-\/.]([0-2]?\d|3[01])\b/;
const slash = /\b(0?[1-9]|1[0-2])\/([0-2]?\d|3[01])\/(20\d\d)\b/;
const named = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+([0-2]?\d|3[01])(?:,?\s+(20\d\d))?\b/i;
const dayName = (s:string):string => {
  const found=s.match(dayRegex)?.[0]?.slice(0,3).toLowerCase();
  return found === 'tue' ? 'tue' : found === 'thu' ? 'thu' : found || '';
};
const dateKey=(y:number,m:number,d:number)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
function dateFromLine(s:string, year:number):string {
  let m=s.match(iso); if(m){const v=dateKey(+m[1],+m[2],+m[3]);return validDate(v)?v:'';}
  m=s.match(slash);if(m){const v=dateKey(+m[3],+m[1],+m[2]);return validDate(v)?v:'';}
  m=s.match(named);if(m){const v=dateKey(m[3]?+m[3]:year,monthNames[m[1].slice(0,3).toLowerCase()],+m[2]);return validDate(v)?v:'';}
  return '';
}
function normalizeTime(token:string, fallbackPeriod?:'am'|'pm'):string {
  const s=token.toLowerCase().replace(/\./g,'').replace(/\s/g,'');
  const m=s.match(/^(\d{1,2})(?::([0-5]\d))?(am|pm)?$/);if(!m)return '';
  let h=+m[1];const min=+(m[2]||'0');const period=m[3]||fallbackPeriod;
  if(period){if(h<1||h>12)return '';h=(h%12)+(period==='pm'?12:0);}
  else if(h>23)return '';
  const normalized=`${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')}`;
  return validTime(normalized)?normalized:'';
}
export function parseScreenshotText(text:string, fallbackYear:number = new Date().getFullYear()):ScreenshotRow[] {
  const rows:ScreenshotRow[]=[];let rememberedDay='';let rememberedDate='';
  const lines=text.replace(/\r/g,'').split(/\n/).map(s=>s.trim()).filter(Boolean).slice(0,500);
  for(const line of lines){
    const day=dayName(line);const date=dateFromLine(line,fallbackYear);
    if(day)rememberedDay=day;
    if(date)rememberedDate=date;
    const withoutDates=line.replace(iso,' ').replace(slash,' ').replace(named,' ');
    const found=withoutDates.match(timeRegex);if(!found)continue;
    const endPeriod = found[2].toLowerCase().replace(/\./g,'').match(/(am|pm)$/)?.[1] as ('am'|'pm'|undefined);
    // Example 9-5pm means 9AM-5PM, not 9PM-5PM. Ambiguous times always need student review.
    const start=normalizeTime(found[1],undefined);
    const end=normalizeTime(found[2],endPeriod);
    if(!start||!end||start>=end)continue;
    let title=line.replace(found[0],' ').replace(dayRegex,' ').replace(iso,' ').replace(slash,' ').replace(named,' ').replace(/^[\s,;:|–—-]+|[\s,;:|–—-]+$/g,'').trim();
    title=title.replace(/\s{2,}/g,' ').slice(0,100)||'Review class / shift name';
    rows.push({key:`review-${rows.length}`,title,date:date||rememberedDate,weekday:day||rememberedDay,start,end,notes:''});
    if(rows.length>=80)break;
  }
  return rows;
}
export function screenshotEvents(rows:readonly ScreenshotRow[],type:EventType,from:string,to:string,repeatWeekly:boolean,source:string):CalendarEvent[] {
  if(!validDate(from)||!validDate(to)||to<from)throw new Error('Choose a valid start and end date.');
  if(rows.length>100)throw new Error('Too many timetable rows.');
  const result:CalendarEvent[]=[];
  const safeHash=(s:string)=>{let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return (h>>>0).toString(16);};
  for(const row of rows){
    const title=row.title.trim().slice(0,100);
    if(!title||!validTime(row.start)||!validTime(row.end)||row.start>=row.end)throw new Error(`Check the title and times for: ${title||'untitled row'}.`);
    const days:string[]=[];
    if(row.date){if(!validDate(row.date))throw new Error(`Invalid date: ${row.date}`);days.push(row.date);}
    else if(row.weekday in dayIndexes){
      const [y,m,d]=from.split('-').map(Number),first=new Date(y,m-1,d),target=dayIndexes[row.weekday];
      first.setDate(first.getDate()+(target-first.getDay()+7)%7);
      for(let k=0;k<(repeatWeekly?30:1);k++){
        const date=new Date(first.getFullYear(),first.getMonth(),first.getDate()+k*7);
        const key=dateKey(date.getFullYear(),date.getMonth()+1,date.getDate());if(key>to)break;days.push(key);
      }
    }else throw new Error(`Add a date or weekday for: ${title}.`);
    for(const date of days){
      // A direct date is intentionally not repeated; weekly rows use the chosen range.
      if(date<from||date>to)continue;
      const id=`screenshot-${safeHash(`${source}/${type}/${title}/${date}/${row.start}/${row.end}`)}`;
      result.push({id,title,date,start:row.start,end:row.end,type,course:'',status:'Not started',notes:`Imported from reviewed screenshot${row.notes?' · '+row.notes.slice(0,200):''}`});
      if(result.length>2000)throw new Error('Too many occurrences. Shorten the date range.');
    }
  }
  return result;
}
