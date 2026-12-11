import { Component, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ScheduleService, CalendarEvent, todayKey } from './schedule.service';
import { AssignmentDraftRow, parseAssignmentScreenshot, validateAssignmentRows } from './assignment-screenshot';

@Component({selector:'app-assignment-screenshot', standalone:true, imports:[FormsModule],template:`
  <div class="screenshot-tool">
    <div class="import-steps"><span><b>1</b> Upload screenshot</span><span><b>2</b> Check deadlines</span><span><b>3</b> Save assignments</span></div>
    <div class="screenshot-upload">
      <label for="assignmentScreenshot" class="screenshot-file-label">📸 Select assignment screenshot (PNG / JPG)</label>
      <input id="assignmentScreenshot" type="file" accept="image/png,image/jpeg,image/webp" [disabled]="busy" (change)="recognize($event)" />
      <small>Supports screenshot text containing assignment titles and due dates. Dates, titles and times must be checked manually. Image OCR runs in your browser; the first use may download language files. Max 5 MB.</small>
    </div>
    @if(busy){<p class="scan-progress" role="status"><span class="scan-pulse"></span>{{progress||'Reading assignment screenshot…'}}</p>}
    @if(error){<p class="connect-error" role="alert">{{error}}</p>}
    @if(notice){<p class="connect-success" role="status">{{notice}}</p>}
    @if(!reviewOpen && preview){<button type="button" class="calendar-outline import-reopen" (click)="reviewOpen=true">Review detected assignments</button>}
    @if(reviewOpen){<div class="import-modal-backdrop" (click)="closeReview()"><div class="import-modal-dialog" role="dialog" aria-modal="true" aria-label="Review assignment screenshot import" (click)="$event.stopPropagation()">
      <header class="import-modal-header"><div><div class="eyebrow">IMAGE IMPORT</div><h2>Review assignment deadlines</h2><p>Check every title, date and due time before importing.</p></div><button type="button" class="calendar-close" (click)="closeReview()" aria-label="Close assignment preview">×</button></header>
      <div class="import-modal-body">
      @if(busy){<p class="scan-progress" role="status">{{progress||'Scanning screenshot…'}}</p>}
      @if(error){<p class="connect-error" role="alert">{{error}}</p>}
      @if(notice){<p class="connect-success" role="status">{{notice}}</p>}
      @if(preview){<img class="screenshot-preview" [src]="preview" alt="Assignment screenshot selected for import" />}
      
      <div class="review-head"><div><h3>Review your assignments</h3><p>Fix any OCR errors. Assignments are not added until you click Import.</p></div><button type="button" class="calendar-outline" (click)="addRow()">+ Add missed assignment</button></div>
      <div class="review-table-wrap"><table class="review-table assignment-review-table">
        <thead><tr><th>Assignment</th><th>Course</th><th>Due date</th><th>Due time</th><th>Notes</th><th></th></tr></thead>
        <tbody>@for(row of rows;track row.key){<tr>
          <td><input [attr.aria-label]="'Assignment title '+row.key" [(ngModel)]="row.title" maxlength="100" placeholder="Lab 3" /></td>
          <td><input [attr.aria-label]="'Course '+row.key" [(ngModel)]="row.course" maxlength="80" placeholder="INFO5126" /></td>
          <td><input [attr.aria-label]="'Due date '+row.key" type="date" [(ngModel)]="row.date" /></td>
          <td><input [attr.aria-label]="'Due time '+row.key" type="time" [(ngModel)]="row.time" /></td>
          <td><input [attr.aria-label]="'Notes '+row.key" [(ngModel)]="row.notes" maxlength="500" placeholder="Optional" /></td>
          <td><button type="button" class="remove-row" [attr.aria-label]="'Remove '+row.title" (click)="removeRow(row.key)">×</button></td>
        </tr>}</tbody>
      </table></div>
      @if(!rows.length){<p class="connect-hint">No dated assignments were recognized. Choose a clearer screenshot or add rows manually for review.</p>}
      <div class="connect-actions"><button class="calendar-primary" type="button" [disabled]="busy||!rows.length" (click)="importReviewed()">Confirm & import {{rows.length}} assignments</button><button class="calendar-outline" type="button" (click)="closeReview()">Cancel</button></div>
      </div></div></div>
    }
  </div>
`})
export class AssignmentScreenshotComponent implements OnDestroy {
 rows:AssignmentDraftRow[]=[];
 preview='';source='';notice='';error='';busy=false;progress='';reviewOpen=false;
 constructor(private readonly store:ScheduleService){}
 ngOnDestroy(){this.revoke();}
 private revoke(){if(this.preview)URL.revokeObjectURL(this.preview);this.preview='';}
 async recognize(event:Event):Promise<void>{
   const input=event.target as HTMLInputElement;
   const file=input.files?.[0];if(!file)return;
   this.error='';this.notice='';this.rows=[];
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){this.error='Upload a PNG, JPG or WebP image under 5 MB.';input.value='';return;}
   this.revoke();this.preview=URL.createObjectURL(file);this.source=file.name;this.busy=true;this.reviewOpen=true;
   let worker:Awaited<ReturnType<typeof import('tesseract.js').createWorker>>|null=null;
   try{
     const {createWorker}=await import('tesseract.js');
     worker=await createWorker('eng',1,{logger:m=>{if(m.status)this.progress=`${m.status}${typeof m.progress==='number'?` · ${Math.round(m.progress*100)}%`:''}`;}});
     const result=await worker.recognize(file);
     this.rows=parseAssignmentScreenshot(result.data.text);
     this.notice=this.rows.length?`Found ${this.rows.length} possible assignment deadlines. Confirm each one before import.`:'No complete due-date rows detected. You can add missing assignments below.';
   }catch(e){this.error=`Couldn't read screenshot: ${e instanceof Error?e.message:'unknown error'}. You can still enter assignments manually.`;}
   finally{if(worker)await worker.terminate().catch(()=>{});this.busy=false;input.value='';}
 }
 addRow(){this.rows=[...this.rows,{key:`manual-${this.store.newId()}`,title:'',course:'',date:todayKey(),time:'23:59',notes:''}];}
 removeRow(key:string){this.rows=this.rows.filter(r=>r.key!==key);}
 importReviewed(){
   this.error='';this.notice='';
   const result=validateAssignmentRows(this.rows);
   if(result.error){this.error=result.error;return;}
   if(!result.rows.length){this.error='There are no assignments to import.';return;}
   const existing=new Set(this.store.assignments().map(a=>`${a.course.toLowerCase()}|${a.title.toLowerCase()}|${a.date}`));
   const unique=result.rows.filter(r=>{const key=`${r.course.toLowerCase()}|${r.title.toLowerCase()}|${r.date}`;if(existing.has(key))return false;existing.add(key);return true;});
   const events:CalendarEvent[]=unique.map(r=>({id:this.store.newId(),type:'assignment',title:r.title,course:r.course,date:r.date,start:r.time,end:'',notes:r.notes?`Imported from screenshot · ${r.notes}`:'Imported from screenshot',status:'Not started'}));
   if(events.length)this.store.upsertMany(events);
   this.notice=`Imported ${events.length} assignments to your account${result.rows.length!==events.length?`; skipped ${result.rows.length-events.length} duplicates`:''}.`;
   this.rows=[];this.reviewOpen=false;this.revoke();
 }
 closeReview(){if(this.busy)return;this.reviewOpen=false;}
 clear(){this.rows=[];this.reviewOpen=false;this.source='';this.error='';this.notice='';this.revoke();}
}
