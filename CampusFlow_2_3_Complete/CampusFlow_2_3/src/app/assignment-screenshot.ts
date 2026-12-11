/** Review-first recognition for assignment screenshots.
 * OCR is NOT authoritative; users must correct course, due date and time before saving.
 */
export interface AssignmentDraftRow {
  key: string;
  title: string;
  course: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  notes: string;
}
const MONTH: Record<string,number> = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
const iso=/\b(20\d\d)[-\/.](0?[1-9]|1[0-2])[-\/.]([0-2]?\d|3[01])\b/;
const numeric=/\b(0?[1-9]|1[0-2])\/([0-2]?\d|3[01])\/(20\d\d)\b/;
const monthFirst=/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+([0-2]?\d|3[01])(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b/i;
const dayFirst=/\b([0-2]?\d|3[01])(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(20\d\d))?\b/i;
const timePattern=/\b(?:at\s*)?([01]?\d|2[0-3])(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)\b|\b(?:at\s*)?([01]\d|2[0-3]):([0-5]\d)\b/i;
const coursePattern=/\b[A-Z]{2,6}[ -]?\d{3,5}[A-Z]?\b/i;
function dateKey(y:number,m:number,d:number):string {
  const value=new Date(y,m-1,d);
  if(value.getFullYear()!==y||value.getMonth()!==m-1||value.getDate()!==d)return '';
  return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
function detectDate(line:string,year:number):{date:string;matched:string}{
  let m=line.match(iso);if(m)return {date:dateKey(+m[1],+m[2],+m[3]),matched:m[0]};
  m=line.match(numeric);if(m)return {date:dateKey(+m[3],+m[1],+m[2]),matched:m[0]};
  m=line.match(monthFirst);if(m)return {date:dateKey(m[3]?+m[3]:year,MONTH[m[1].slice(0,3).toLowerCase()],+m[2]),matched:m[0]};
  m=line.match(dayFirst);if(m)return {date:dateKey(m[3]?+m[3]:year,MONTH[m[2].slice(0,3).toLowerCase()],+m[1]),matched:m[0]};
  return {date:'',matched:''};
}
function detectTime(line:string):{time:string;matched:string}{
  const m=line.match(timePattern);if(!m)return {time:'23:59',matched:''};
  let hour=m[1]?+m[1]:+m[4];const minute=m[2]?+m[2]:m[5]?+m[5]:0;
  if(m[3]){if(hour<1||hour>12)return {time:'23:59',matched:''};const period=m[3].replace(/\./g,'').toLowerCase();hour=(hour%12)+(period==='pm'?12:0);}
  return {time:`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`,matched:m[0]};
}
export function parseAssignmentScreenshot(text:string, currentYear=new Date().getFullYear()):AssignmentDraftRow[] {
  const rows:AssignmentDraftRow[]=[];
  const lines=text.replace(/\r/g,'').split(/\n/).map(s=>s.trim()).filter(Boolean).slice(0,300);
  for(const line of lines){
    const date=detectDate(line,currentYear);
    if(!date.date)continue; // only propose lines with a recognizable date; user can add the rest manually
    const time=detectTime(line);
    const course=line.match(coursePattern)?.[0]?.replace(/\s+/g,'').toUpperCase()||'';
    let title=line.replace(date.matched,' ').replace(time.matched,' ').replace(coursePattern,' ')
      .replace(/\b(due|deadline|on|at|by|course|assignment due)\b/gi,' ').replace(/\s*[-–—|:,]\s*/g,' ').trim();
    title=title.replace(/\s{2,}/g,' ').slice(0,100)||'Review assignment title';
    rows.push({key:`ocr-${rows.length}`,title,course,date:date.date,time:time.time,notes:''});
    if(rows.length>=60)break;
  }
  return rows;
}
export function validateAssignmentRows(rows:readonly AssignmentDraftRow[]):{rows:AssignmentDraftRow[];error:string}{
  if(rows.length>60)return {rows:[],error:'Too many assignments in one import (maximum 60).'};
  for(const row of rows){
    if(!row.title.trim()||!row.course.trim())return {rows:[],error:'Every assignment needs a title and course.'};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||!detectDate(row.date,2026).date)return {rows:[],error:`Check the due date for ${row.title}.`};
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time))return {rows:[],error:`Check the due time for ${row.title}.`};
  }
  return {rows:rows.map(r=>({...r,title:r.title.trim().slice(0,100),course:r.course.trim().slice(0,80),notes:r.notes.trim().slice(0,500)})),error:''};
}
