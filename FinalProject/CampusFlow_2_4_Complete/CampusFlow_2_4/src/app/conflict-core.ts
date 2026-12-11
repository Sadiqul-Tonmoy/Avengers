/** Pure schedule overlap logic, shared by manual entry, screenshot imports and calendar feeds.
 * Half-open intervals [start, end): two commitments meeting at an endpoint do not clash.
 * A deadline without an end time does not represent an exam session.
 */
export type TimedCommitmentType = 'work' | 'class' | 'exam';
export interface TimedCommitment {
  id: string;
  title: string;
  type: string;
  date: string;
  start: string;
  end: string;
}
export type ConflictKind = 'shift-shift' | 'shift-class' | 'shift-exam' | 'class-exam' | 'class-class' | 'exam-exam';
export interface ScheduleConflict {
  id: string;
  date: string;
  first: TimedCommitment;
  second: TimedCommitment;
  kind: ConflictKind;
  overlapStart: string;
  overlapEnd: string;
}
const validTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const validDate = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [year, month, day] = v.split('-').map(Number);
  const d = new Date(Date.UTC(year, month-1, day));
  return d.getUTCFullYear()===year && d.getUTCMonth()+1===month && d.getUTCDate()===day;
};
export function conflictKind(a: TimedCommitmentType, b: TimedCommitmentType): ConflictKind {
  const kinds = [a,b].sort().join(':');
  switch (kinds) {
    case 'work:work': return 'shift-shift';
    case 'class:work': return 'shift-class';
    case 'exam:work': return 'shift-exam';
    case 'class:exam': return 'class-exam';
    case 'class:class': return 'class-class';
    default: return 'exam-exam';
  }
}
export function conflictLabel(kind: ConflictKind): string {
  return ({'shift-shift':'Overlapping work shifts', 'shift-class':'Shift and class overlap',
    'shift-exam':'Shift and exam overlap', 'class-exam':'Class and exam overlap',
    'class-class':'Overlapping classes','exam-exam':'Overlapping exams'})[kind];
}
export function detectScheduleConflicts(events: readonly TimedCommitment[]): ScheduleConflict[] {
  const allowed = new Set<string>(['work', 'class', 'exam']);
  const byDay = new Map<string, TimedCommitment[]>();
  for (const event of events) {
    if (!allowed.has(event.type) || !validDate(event.date) || !validTime(event.start) ||
      !validTime(event.end) || event.start >= event.end) continue;
    const daily = byDay.get(event.date) || [];
    daily.push(event); byDay.set(event.date, daily);
  }
  const found: ScheduleConflict[] = [];
  for (const [date, daily] of byDay) {
    daily.sort((a,b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
    for (let i=0;i<daily.length;i++) for (let j=i+1;j<daily.length;j++) {
      const a=daily[i], b=daily[j];
      if (b.start >= a.end) break;
      if (a.id === b.id || b.end <= a.start) continue;
      const ids=[a.id,b.id].sort();
      found.push({id:JSON.stringify([date,...ids]),date,first:a,second:b,
        kind:conflictKind(a.type as TimedCommitmentType,b.type as TimedCommitmentType),
        overlapStart:a.start > b.start ? a.start : b.start,
        overlapEnd:a.end < b.end ? a.end : b.end});
    }
  }
  return found.sort((a,b) => a.date.localeCompare(b.date) || a.overlapStart.localeCompare(b.overlapStart) || a.id.localeCompare(b.id));
}
