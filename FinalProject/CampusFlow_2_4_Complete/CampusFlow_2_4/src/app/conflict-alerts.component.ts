import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from './icons.component';
import { ScheduleService, conflictLabel, formatDate, formatRange } from './schedule.service';

@Component({
  selector: 'app-conflict-alerts',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="page-header calendar-page-header">
      <div><div class="eyebrow">SPOT ISSUES EARLY</div><h1>Conflict Alerts</h1>
        <p>Catch overlapping work shifts, classes and exams in one place.</p></div>
      <a class="calendar-outline shift-button-link" routerLink="/calendar">View Calendar</a>
    </div>

    <section class="surface-card section-card">
      <div class="card-heading"><div><h3>Scheduling conflicts</h3>
        <p>Updates whenever shifts, classes or exams are added, imported, edited or removed.</p></div>
        <span class="item-count" [class.shift-conflict-count]="store.conflicts().length">{{ store.conflicts().length }} {{ store.conflicts().length === 1 ? 'alert' : 'alerts' }}</span>
      </div>

      @for (conflict of store.conflicts(); track conflict.id) {
        <article class="conflict-card" role="alert">
          <div class="conflict-card-icon"><app-icon name="alert" /></div>
          <div class="conflict-card-main">
            <strong>{{ conflict.first.title }} overlaps {{ conflict.second.title }}</strong><span class="conflict-kind">{{ conflictLabel(conflict.kind) }}</span>
            <p><app-icon name="calendar" /> {{ dateLabel(conflict.date) }}</p>
            <p><app-icon name="clock" /> Conflict: {{ rangeLabel(conflict.overlapStart, conflict.overlapEnd) }}</p>
            <div class="conflict-details">
              <span><b>{{ category(conflict.first.type) }}:</b> {{ conflict.first.title }} · {{ rangeLabel(conflict.first.start, conflict.first.end) }}</span>
              <span><b>{{ category(conflict.second.type) }}:</b> {{ conflict.second.title }} · {{ rangeLabel(conflict.second.start, conflict.second.end) }}</span>
            </div>
            <small>Edit either commitment to resolve the warning. Back-to-back times are allowed.</small>
          </div>
          <a routerLink="/calendar" class="calendar-outline shift-button-link">Edit calendar</a>
        </article>
      } @empty {
        <div class="shift-empty conflict-clear"><app-icon name="check" /><h3>No scheduling conflicts</h3>
          <p>You're all clear! CampusFlow compares shifts with other shifts, classes and exams, plus overlaps between classes and exams.</p>
          <div class="shift-empty-links"><a routerLink="/calendar" class="calendar-outline shift-button-link">Add a class</a>
            <a routerLink="/work-shifts" class="calendar-primary shift-button-link">Manage shifts</a></div>
        </div>
      }
    </section>
    @if (store.storageWarning()) { <p class="calendar-storage-warning" role="alert">{{ store.storageWarning() }}</p> }
    <div class="info-panel"><app-icon name="alert" /><span><strong>How detection works:</strong> Any two timed shifts, classes or exams sharing a date and time create an alert. Events touching at the boundary do not conflict. Overnight events need separate handling.</span></div>
  `
})
export class ConflictAlertsComponent {
  constructor(public readonly store: ScheduleService) {}
  conflictLabel = conflictLabel;
  category(type:string):string {return ({work:'Work shift',class:'Class',exam:'Exam'} as Record<string,string>)[type] || type;}
  dateLabel(date: string): string { return formatDate(date); }
  rangeLabel(start: string, end: string): string { return formatRange(start, end); }
}
