import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from './icons.component';
import { ScheduleService } from './schedule.service';
import { StudentAccountService } from './student-account.service';
import { StudentLoginComponent } from './student-login.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, IconComponent, StudentLoginComponent],
  template: `
    @if (account.stage() === 'checking' || account.stage() === 'loading') {
      <div class="auth-loading" role="status"><span class="auth-loading-icon">✦</span><h2>CampusFlow</h2><p>Loading your private schedule…</p></div>
    } @else if (account.stage() === 'unavailable') {
      <div class="auth-loading" role="alert"><span class="auth-loading-icon">✦</span><h2>Unable to connect</h2><p>{{account.error()}}</p><p>Start the backend with <code>npm run api</code>, then retry.</p><button class="auth-submit" type="button" (click)="account.bootstrap()">Retry connection</button></div>
    } @else if (account.stage() === 'signed-out') {
      <app-student-login />
    } @else {
    <div class="app-shell">
      @if (menuOpen) { <button class="backdrop" aria-label="Close menu" (click)="menuOpen = false"></button> }
      <aside class="sidebar" [class.sidebar-open]="menuOpen" aria-label="Main navigation">
        <a class="brand" routerLink="/dashboard" (click)="menuOpen = false">
          <span class="brand-mark"><span></span><span></span><span></span><span></span></span>
          <span><strong>Campus<span class="brand-accent">Flow</span></strong><small>STUDENT PLANNER</small></span>
        </a>
        <div class="sidebar-scroll" tabindex="0" aria-label="Scrollable navigation links">
        <div class="sidebar-label">WORKSPACE</div>
        <nav class="nav-list" aria-label="CampusFlow pages">
          @for (item of items; track item.link) {
            <a [routerLink]="item.link" routerLinkActive="nav-active" [routerLinkActiveOptions]="{ exact: true }" class="nav-item" (click)="menuOpen = false">
              <app-icon [name]="item.icon" /><span>{{ item.label }}</span>
              @if (item.label === 'Conflict Alerts' && store.conflicts().length > 0) { <span class="nav-count" aria-label="Active conflicts">{{ store.conflicts().length }}</span> }
            </a>
          }
        </nav>
        <a class="sidebar-quick" routerLink="/university-connect" (click)="menuOpen = false"><app-icon name="sparkle" /> Import your schedule <span>↗</span></a>
        </div>
        <div class="side-bottom">
          <div class="side-help"><span class="help-stars">✦</span><strong>One place. Less stress.</strong><p>Manage class, work, and campus life together.</p></div>
          <div class="side-footer">Avengers Team <span>•</span> CampusFlow v2.3</div>
        </div>
      </aside>
      <div class="content-shell">
        <header class="topbar">
          <div class="topbar-left">
            <button class="menu-toggle" aria-label="Open navigation" (click)="menuOpen = !menuOpen"><app-icon [name]="menuOpen ? 'close' : 'menu'" /></button>
            <div class="topbar-breadcrumb"><span class="workspace-dot"></span> My workspace <span>/</span> CampusFlow</div>
          </div>
          <div class="topbar-right"><a routerLink="/account" class="demo-chip"><span class="demo-dot"></span> {{account.syncStatus()==='saved'?'Saved to your account':account.syncStatus()==='saving'?'Saving changes…':'Sync needs attention'}}</a><a routerLink="/account" class="profile-link" [attr.aria-label]="'Account for '+(account.user()?.name||'Student')"><div class="avatar">{{account.user()?.name?.slice(0,1) || 'S'}}</div><span class="profile-name">{{account.user()?.name}}</span></a></div>
        </header>
        <main class="page-body" id="main-content"><router-outlet /></main>
      </div>
    </div>
    }
  `
})
export class AppComponent {
  constructor(public readonly store: ScheduleService, public readonly account: StudentAccountService) {
    void account.bootstrap();
  }
  menuOpen = false;
  items = [
    { label: 'Dashboard', icon: 'dashboard', link: '/dashboard' },
    { label: 'Calendar', icon: 'calendar', link: '/calendar' },
    { label: 'Assignments', icon: 'assignment', link: '/assignments' },
    { label: 'Work Shifts', icon: 'briefcase', link: '/work-shifts' },
    { label: 'Campus Events', icon: 'events', link: '/campus-events' },
    { label: 'To-Do List', icon: 'todo', link: '/to-do' },
    { label: 'Conflict Alerts', icon: 'alert', link: '/conflict-alerts' },
    { label: 'Reminders', icon: 'bell', link: '/reminders' },
    { label: 'University Connect', icon: 'graduation', link: '/university-connect' },
    { label: 'My Account', icon: 'dashboard', link: '/account' }
  ];
}
