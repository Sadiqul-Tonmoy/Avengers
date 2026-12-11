import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StudentAccountService } from './student-account.service';
import { ScheduleService } from './schedule.service';

@Component({selector:'app-account',standalone:true,imports:[RouterLink],template:`
  <div class="page-header"><div><div class="eyebrow">YOUR STUDENT ACCOUNT</div><h1>Profile & Sync</h1><p>Manage your account, your saved planner and your private schedule.</p></div></div>
  <div class="account-card-grid">
  <section class="surface-card connect-panel"><div class="connect-panel-title"><span class="connect-symbol">👤</span><div><h2>Student profile</h2><p>Your account is separate from other students on this device.</p></div></div>
    <div class="account-identity"><span class="account-avatar">{{account.user()?.name?.slice(0,1) || 'S'}}</span><div><strong>{{account.user()?.name}}</strong><small>{{account.user()?.email}}</small></div></div>
    <p class="muted-disclaimer">Your sign-in is managed by CampusFlow. Connecting a university Microsoft account is a separate integration.</p>
    <div class="connect-actions"><a class="calendar-outline shift-button-link" routerLink="/university-connect">University Connect</a><button class="calendar-danger" type="button" [disabled]="account.busy()" (click)="logout()">Sign out</button></div>
  </section>
  <section class="surface-card connect-panel"><div class="connect-panel-title"><span class="connect-symbol">☁</span><div><h2>My saved schedule</h2><p>Schedules are stored separately per student on the backend.</p></div></div>
    <div class="connect-state"><span class="sync-dot" [class.sync-dot-online]="account.syncStatus()==='saved'"></span><strong>{{account.syncStatus()==='saved'?'All changes saved':account.syncStatus()==='saving'?'Saving changes…':'Sync needs attention'}}</strong></div>
    <p class="muted-disclaimer">{{store.events().length}} calendar entries · {{store.tasks().length}} tasks. Changes sync automatically when the local API is running.</p>
    <div class="connect-actions"><button class="calendar-outline" type="button" [disabled]="account.syncStatus()==='saving'" (click)="save()">Save now</button><button class="calendar-outline" type="button" (click)="reload()">Restore saved copy</button></div>
  </section>
  </div>
  @if(account.hasLegacyData()){
    <section class="surface-card connect-panel account-legacy"><div class="connect-panel-title"><span class="connect-symbol">📦</span><div><h2>Bring in your old guest schedule</h2><p>You have planner entries stored locally from an older CampusFlow version.</p></div></div>
    <p class="muted-disclaimer">Importing merges them into this signed-in account. Nothing is imported automatically or shared with another account.</p>
    <button type="button" class="calendar-primary" (click)="importLegacy()">Import my old browser schedule</button>
  </section>
  }
  @if(notice){<p class="connect-success" role="status">{{notice}}</p>}
  @if(error||account.error()){<p class="connect-error" role="alert">{{error || account.error()}}</p>}
`})
export class AccountComponent {
  constructor(public readonly account:StudentAccountService,public readonly store:ScheduleService){}
  error='';notice='';
  async logout(){this.error='';try{await this.account.logOut();}catch(e){this.error=this.msg(e);}}
  async save(){this.error='';await this.account.saveNow();this.notice=this.account.syncStatus()==='saved'?'All changes saved.':'';}
  async reload(){if(!window.confirm('Restore this account’s last saved version? Any unsaved changes in this tab will be lost.'))return;await this.account.refreshFromServer();}
  importLegacy(){if(!window.confirm('Merge your previous guest schedule into this account?'))return;const n=this.account.importLegacyData();this.notice=n?`Imported ${n} entries. They will be saved to your account.`:'No new entries to import.';}
  private msg(e:unknown){return e instanceof Error?e.message:'Request failed';}
}
