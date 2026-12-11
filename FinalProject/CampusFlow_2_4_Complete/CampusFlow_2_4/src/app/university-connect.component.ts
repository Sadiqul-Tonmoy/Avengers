import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CalendarEvent, ScheduleService } from './schedule.service';
import { ScreenshotImportComponent } from './screenshot-import.component';
import { UNIVERSITY_AUTH } from './auth-config';
import { UniversityAuthService } from './university-auth.service';
import { StudentAccountService } from './student-account.service';
import { academicGroups, AcademicReviewGroup, AcademicChoice, parseAcademicCalendarIcs, selectedAcademicEvents } from './academic-calendar';

@Component({
 selector:'app-university-connect',standalone:true,imports:[RouterLink,FormsModule,ScreenshotImportComponent],
 template:`
 <div class="page-header"><div><div class="eyebrow">UNIVERSITY INTEGRATIONS</div><h1>University Connect</h1><p>Connect calendar feeds or import a class timetable. Your account is managed separately.</p></div></div>
 <div class="connect-grid">
   <section class="surface-card connect-panel">
     <div class="connect-panel-title"><span class="connect-symbol">👤</span><div><h2>Your CampusFlow account</h2><p>Your student schedule belongs to your signed-in account.</p></div></div>
     <div class="account-identity"><span class="account-avatar">{{student.user()?.name?.slice(0,1)||'S'}}</span><div><strong>{{student.user()?.name}}</strong><small>{{student.user()?.email}}</small></div></div>
     <p class="muted-disclaimer">{{student.syncStatus()==='saved'?'Your planner is saved to this account.':student.syncStatus()==='saving'?'Your latest changes are being saved.':'Sync requires attention. Open My Account to troubleshoot.'}}</p>
     <a class="calendar-outline shift-button-link" routerLink="/account">Manage my account →</a>
   </section>
   <section class="surface-card connect-panel">
     <div class="connect-panel-title"><span class="connect-symbol">🎓</span><div><h2>University sign-in</h2><p>Optional Microsoft Entra identity connection.</p></div></div>
     @if(!auth.configured){<div class="connect-info"><strong>University SSO not configured</strong><p>Microsoft university login needs a registered application and any required institution consent. Your CampusFlow account already works independently.</p></div>}
     @else if(auth.account()){
       <div class="account-identity"><span class="account-avatar">M</span><div><strong>{{auth.account()?.name}}</strong><small>{{auth.account()?.username}}</small></div></div>
       <p class="muted-disclaimer">Microsoft identity connected. This does not automatically grant access to courses or assignments.</p>
       <button class="calendar-outline" type="button" (click)="disconnectUniversity()">Disconnect university identity</button>
     } @else {
       <p class="muted-disclaimer">Microsoft sign-in uses your university's own authentication portal, not a CampusFlow password form.</p>
       <button class="calendar-outline" type="button" (click)="connectUniversity()">Connect Microsoft university account →</button>
     }
     @if(universityError){<p role="alert" class="connect-error">{{universityError}}</p>}
   </section>
 </div>
 <section class="surface-card connect-panel connect-import">
  <div class="connect-panel-title"><span class="connect-symbol">🗓</span><div><h2>Import university calendar file</h2><p>Bring in classes <strong>and assignment deadlines</strong> from an .ics file.</p></div></div>
  <div class="import-grid"><div><p>Download an <strong>.ics</strong> calendar from your university portal (if offered), then select it below. Imported classes go to Calendar, while recognized coursework deadlines also appear in Assignments.</p><p class="muted-disclaimer">Supports timed classes, recurring classes and some all-day deadline events. This is a one-time import; always verify exact due dates and times.</p></div><div class="connect-upload">
    <label for="icsInput"><strong>Choose .ics file</strong><small>1 MB maximum · no password required</small></label>
    <input id="icsInput" type="file" accept=".ics,text/calendar" (change)="importFile($event)" />
    @if(importNotice()){<p class="connect-success" role="status">{{importNotice()}}</p>}
    @if(importError()){<p class="connect-error" role="alert">{{importError()}}</p>}
  </div></div>
  <a routerLink="/calendar" class="connect-link">View your calendar →</a>
 </section>
 <section class="surface-card connect-panel connect-import connect-method">
  <div class="connect-panel-title"><span class="connect-symbol">🔗</span><div><h2>Sync classes & assignments from a link</h2><p>Import lectures, timed exams and assignment deadlines from an .ics subscription feed after reviewing a pop-up.</p></div></div>
  <div class="connect-method-body">
   <div class="calendar-link-area">
    <label for="calendarLink">Private iCal / .ics subscription link</label>
    <div class="calendar-link-input"><input id="calendarLink" [type]="showLink?'text':'password'" autocomplete="off" placeholder="https://calendar.google.com/calendar/ical/.../basic.ics" [(ngModel)]="linkInput" (ngModelChange)="linkChanged()" />
      <button type="button" class="calendar-outline" (click)="showLink=!showLink">{{showLink?'Hide':'Show'}}</button></div>
    <p class="connect-hint">Google Calendar → Settings → Settings for my calendars → select calendar → Integrate calendar → <b>Secret address in iCal format</b>. A normal Google Calendar page link will not work. Don't share the secret URL.</p>
    <div class="calendar-link-actions"><label class="simple-checkbox"><input type="checkbox" [(ngModel)]="rememberLink" (ngModelChange)="toggleRemember($event)" /> Remember URL on this browser</label>
      <label class="simple-checkbox"><input type="checkbox" [(ngModel)]="autoRefresh" (ngModelChange)="toggleAutoRefresh($event)" /> Refresh every 15 min while this page is open</label></div>
    <div class="connect-actions"><button class="calendar-primary" type="button" (click)="syncLink()" [disabled]="feedBusy||!linkInput.trim()">{{feedBusy?'Fetching calendar…':hasConnectedFeed?'Refresh & review':'Fetch & preview'}}</button>
    <button class="calendar-outline" type="button" (click)="clearSavedLink()">Remove link</button></div>
    @if(feedError){<p class="connect-error" role="alert">{{feedError}}</p>}
    @if(feedNotice){<p class="connect-success" role="status">{{feedNotice}}</p>}
    @if(feedReviewOpen && feedGroups.length){
     <div class="import-modal-backdrop" (click)="closeFeedReview()"><div class="import-modal-dialog" role="dialog" aria-modal="true" aria-label="Review university calendar events" (click)="$event.stopPropagation()">
      <header class="import-modal-header"><div><div class="eyebrow">CALENDAR IMPORT</div><h2>Review calendar events</h2><p>Verify detected classes and assignment deadlines before saving.</p></div><button type="button" class="calendar-close" (click)="closeFeedReview()" aria-label="Close calendar preview">×</button></header>
      <div class="import-modal-body"><div class="academic-review" aria-label="Calendar import review">
       <div class="academic-review-head"><div><h3>Review the calendar events</h3><p>CampusFlow suggests <b>Class</b>, <b>Exam</b> or <b>Assignment</b>. Check these choices and course names before importing.</p></div><span class="import-total">{{feedEvents.length}} events</span></div>
       <div class="academic-review-summary"><span>📘 {{reviewClassCount}} classes</span><span>📝 {{reviewExamCount}} exams</span><span>📋 {{reviewAssignmentCount}} deadlines</span><span>✓ {{selectedCount}} selected</span></div>
       <div class="academic-review-table"><table><thead><tr><th>Import</th><th>Calendar event</th><th>Save as</th><th>Course</th></tr></thead><tbody>
        @for(row of feedGroups;track row.key){<tr>
          <td><input type="checkbox" [attr.aria-label]="'Import '+row.title" [(ngModel)]="row.selected"/></td>
          <td><div class="academic-event-title">{{row.title}}</div><small>{{row.firstDate}} @if(row.lastDate!==row.firstDate){– {{row.lastDate}}} · {{row.sampleTime}} @if(row.count>1){· {{row.count}} occurrences}</small></td>
          <td><select [attr.aria-label]="'Class or assignment for '+row.title" [(ngModel)]="row.type"><option value="class">Class</option><option value="exam">Exam</option><option value="assignment">Assignment</option></select></td>
          <td><input [attr.aria-label]="'Course for '+row.title" [(ngModel)]="row.course" maxlength="120" placeholder="Course name or code"/></td>
        </tr>}
       </tbody></table></div>
       <p class="connect-hint">All-day deadlines without a specific time use 11:59 PM as a <b>placeholder</b>; open Assignments and verify the true due time. A repeating class is grouped into one review row.</p>
       @if(feedError){<p class="connect-error" role="alert">{{feedError}}</p>}
       <div class="connect-actions"><button class="calendar-primary" type="button" (click)="importLink()" [disabled]="!selectedCount">Confirm & import {{selectedCount}} selected entries</button><button class="calendar-outline" type="button" (click)="closeFeedReview()">Cancel</button></div>
      </div></div></div></div>
    }
   </div>
   <div class="connect-side-note"><span class="connect-note-icon">↻</span><strong>One-way calendar updates</strong><p>After importing, choose <b>Refresh &amp; review</b> to inspect changes from the linked calendar. Auto-refresh works only while this screen is open and the local API is running.</p><p>Assignments are suggested using calendar titles/descriptions; review them first. Remote deletions are not removed automatically. Your secret feed URL is not uploaded to CampusFlow account data.</p></div>
  </div>
 </section>
 <section class="surface-card connect-panel connect-import connect-method">
  <div class="connect-panel-title"><span class="connect-symbol">📷</span><div><h2>Import timetable from a screenshot</h2><p>Upload a PNG or JPG of your university class schedule, review detected entries, then save them.</p></div></div>
  <app-screenshot-import mode="class" />
 </section>
 <section class="connect-footer"><strong>What isn't connected yet?</strong><p>Brightspace, Canvas, Blackboard, Moodle and student-information systems require institution-specific registration, API permissions and/or administrator approval. University sign-in alone cannot read academic records.</p></section>
 `
})
export class UniversityConnectComponent implements OnInit, OnDestroy {
  importNotice=signal(''); importError=signal('');
  linkInput=''; rememberLink=false;autoRefresh=false;showLink=false;
  feedEvents:CalendarEvent[]=[];feedGroups:AcademicReviewGroup[]=[];feedBusy=false;feedError='';feedNotice='';hasConnectedFeed=false;feedReviewOpen=false;reviewSource:'link'|'file'='link';
  get selectedCount():number{return this.feedGroups.filter(g=>g.selected).reduce((n,g)=>n+g.count,0);}
  get reviewAssignmentCount():number{return this.feedGroups.filter(g=>g.selected&&g.type==='assignment').reduce((n,g)=>n+g.count,0);}
  get reviewClassCount():number{return this.feedGroups.filter(g=>g.selected&&g.type==='class').reduce((n,g)=>n+g.count,0);}
  get reviewExamCount():number{return this.feedGroups.filter(g=>g.selected&&g.type==='exam').reduce((n,g)=>n+g.count,0);}
  private autoTimer:ReturnType<typeof setInterval>|null=null;
  private get linkKey(){return `campusflow_private_ics_link_${this.student.user()?.id||'no-account'}`;}
  private get linkConnectedKey(){return `campusflow_private_ics_connected_${this.student.user()?.id||'no-account'}`;}
  private get linkAutoKey(){return `campusflow_private_ics_auto_${this.student.user()?.id||'no-account'}`;}
  private get linkChoicesKey(){return `campusflow_private_ics_choices_${this.student.user()?.id||'no-account'}`;}
  private savedChoices():Record<string,AcademicChoice>{
    try{const data=JSON.parse(localStorage.getItem(this.linkChoicesKey)||'{}') as Record<string,AcademicChoice>;
      return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
    }catch{return {};}
  }
  private saveChoices():void{
    const choices:Record<string,AcademicChoice>={};
    for(const g of this.feedGroups)choices[g.key]={selected:g.selected,type:g.type,course:g.course};
    try{localStorage.setItem(this.linkChoicesKey,JSON.stringify(choices));}catch{}
  }
  private selectedEvents():CalendarEvent[]{return selectedAcademicEvents(this.feedGroups,this.store.events());}
  constructor(public auth:UniversityAuthService,public student:StudentAccountService,public store:ScheduleService){}
  private restorePrivateLink(){
    try {const prior=localStorage.getItem(this.linkKey);
      if(prior){this.linkInput=prior;this.rememberLink=true;this.hasConnectedFeed=localStorage.getItem(this.linkConnectedKey)==='1';this.autoRefresh=localStorage.getItem(this.linkAutoKey)==='1';}}
    catch{}
  }
  ngOnDestroy(){if(this.autoTimer)clearInterval(this.autoTimer);}
  linkChanged(){this.hasConnectedFeed=false;this.feedReviewOpen=false;this.feedEvents=[];this.feedGroups=[];this.feedNotice='';this.feedError='';try{localStorage.removeItem(this.linkKey);localStorage.removeItem(this.linkConnectedKey);localStorage.removeItem(this.linkAutoKey);localStorage.removeItem(this.linkChoicesKey);}catch{}}
  toggleRemember(enabled:boolean){
    try{if(enabled&&this.hasConnectedFeed){localStorage.setItem(this.linkKey,this.linkInput.trim());localStorage.setItem(this.linkConnectedKey,'1');localStorage.setItem(this.linkAutoKey,this.autoRefresh?'1':'0');}
    else if(!enabled){localStorage.removeItem(this.linkKey);localStorage.removeItem(this.linkConnectedKey);localStorage.removeItem(this.linkAutoKey);}}catch{}
  }
  toggleAutoRefresh(enabled:boolean){
    try{if(this.rememberLink&&this.hasConnectedFeed)localStorage.setItem(this.linkAutoKey,enabled?'1':'0');}catch{}
  }
  clearSavedLink(){try{localStorage.removeItem(this.linkKey);localStorage.removeItem(this.linkConnectedKey);localStorage.removeItem(this.linkAutoKey);localStorage.removeItem(this.linkChoicesKey);}catch{}this.linkInput='';this.feedEvents=[];this.feedGroups=[];this.feedReviewOpen=false;this.autoRefresh=false;this.rememberLink=false;this.hasConnectedFeed=false;this.feedError='';this.feedNotice='Calendar link removed from this device.';}
  closeFeedReview(){this.feedReviewOpen=false;this.feedGroups=[];this.feedError='';}
  async syncLink(silentRefresh=false){
    if(this.feedBusy)return;
    this.feedBusy=true;this.feedError='';this.feedNotice='';
    try{
      const response=await fetch(`${UNIVERSITY_AUTH.apiBase}/api/calendar/feed`,{
        method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:this.linkInput.trim()})
      });
      const result=await response.json() as {ics?:string,error?:string};
      if(!response.ok)throw new Error(result.error||'Could not download this calendar link.');
      const items=parseAcademicCalendarIcs(result.ics||'');
      if(!items.length)throw new Error('No supported course or deadline events found. Check that the URL contains an iCalendar feed.');
      this.feedEvents=items;this.feedGroups=academicGroups(items,this.savedChoices());this.reviewSource='link';
      if(silentRefresh && this.hasConnectedFeed){const selected=this.selectedEvents();this.store.upsertMany(selected);this.saveChoices();this.feedNotice=`Auto-refreshed ${selected.length} previously approved entries.`;}
      else {this.feedReviewOpen=true;this.feedNotice=`Calendar fetched. Review ${items.length} entries in the pop-up before importing.`;}
    }catch(e){this.feedError=e instanceof Error?e.message:'Unable to fetch the calendar. Is npm run api running?';}
    finally{this.feedBusy=false;}
  }
  importLink(){
    if(!this.feedGroups.length||!this.selectedCount)return;
    const invalid=this.feedGroups.find(g=>g.selected&&(g.type==='class'||g.type==='exam')&&g.entries.some(e=>!e.end||e.end<=e.start));
    if(invalid){this.feedError=`${invalid.title} has no valid class/exam start/end times in this feed. Choose Assignment, or exclude it and enter class times manually.`;return;}
    this.feedError='';const chosen=this.selectedEvents();this.store.upsertMany(chosen);
    if(this.reviewSource==='link'){this.hasConnectedFeed=true;this.saveChoices();}
    try{if(this.reviewSource==='link'&&this.rememberLink){localStorage.setItem(this.linkKey,this.linkInput.trim());localStorage.setItem(this.linkConnectedKey,'1');localStorage.setItem(this.linkAutoKey,this.autoRefresh?'1':'0');}else if(this.reviewSource==='link'){localStorage.removeItem(this.linkKey);localStorage.removeItem(this.linkConnectedKey);localStorage.removeItem(this.linkAutoKey);}}catch{}
    this.feedNotice=`Imported ${chosen.length} entries: ${chosen.filter(e=>e.type==='assignment').length} assignments and ${chosen.filter(e=>e.type==='class').length} classes and ${chosen.filter(e=>e.type==='exam').length} exams. Check both pages to verify dates and times.`;this.feedGroups=[];this.feedReviewOpen=false;
    this.startRefreshTimer();
  }
  private startRefreshTimer(){
    if(!this.autoTimer)this.autoTimer=setInterval(()=>{
      if(this.autoRefresh&&this.hasConnectedFeed&&!this.feedBusy&&!this.feedReviewOpen)void this.syncLink(true);
    },15*60*1000);
  }
  async ngOnInit(){
    this.startRefreshTimer();
    try {await this.auth.initialize();}catch(e){this.universityError=String(e);}
    this.restorePrivateLink();
    if(this.rememberLink&&this.hasConnectedFeed&&this.autoRefresh)void this.syncLink(true);
  }
  universityError='';
  async connectUniversity(){try{await this.auth.signIn();this.universityError='';}catch(e){this.universityError=String(e);}}
  async disconnectUniversity(){try{await this.auth.signOut();this.universityError='';}catch(e){this.universityError=String(e);}}
  async importFile(event:Event){
    this.importNotice.set('');this.importError.set('');
    const input=event.target as HTMLInputElement;
    const file=input.files?.[0]; if(!file)return;
    if(file.size>1024*1024){this.importError.set('File exceeds the 1 MB limit.');return;}
    try{
      const items=parseAcademicCalendarIcs(await file.text());
      if(!items.length){this.importError.set('No supported class or deadline events found in this .ics file.');return;}
      this.feedEvents=items;this.feedGroups=academicGroups(items);this.reviewSource='file';this.feedReviewOpen=true;
      this.importNotice.set(`Found ${items.length} calendar events. Review the pop-up before importing.`);
      input.value='';
    }catch(e){this.importError.set(e instanceof Error?e.message:'Unable to import file.');}
  }
}
