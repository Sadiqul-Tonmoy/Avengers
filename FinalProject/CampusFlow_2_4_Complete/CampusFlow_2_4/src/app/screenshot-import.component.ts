import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ScheduleService, EventType, todayKey } from './schedule.service';
import { parseScreenshotText, screenshotEvents, ScreenshotRow } from './screenshot-parse';

@Component({
  selector:'app-screenshot-import',standalone:true,imports:[FormsModule],
  template:`
  <div class="screenshot-tool">
    <div class="import-steps"><span><b>1</b> Upload image</span><span><b>2</b> Review recognition</span><span><b>3</b> Import</span></div>
    <div class="screenshot-upload">
      <label [for]="'screenshot-'+mode" class="screenshot-file-label">📷 &nbsp; {{mode==='work' ? 'Select work roster screenshot' : 'Select class timetable screenshot'}} (PNG / JPG)</label>
      <input [id]="'screenshot-'+mode" type="file" accept="image/png,image/jpeg,image/webp" (change)="recognize($event)" [disabled]="busy" />
      <small>Max 5 MB. Image is processed in your browser using OCR. First use downloads a recognition model.</small>
    </div>
    @if (busy){<div class="scan-progress" role="status"><span class="scan-pulse"></span>{{progress || 'Reading screenshot…'}}</div>}
    @if(error){<p class="connect-error" role="alert">{{error}}</p>}
    @if(notice){<p class="connect-success" role="status">{{notice}}</p>}
    @if(!reviewOpen && preview){<button type="button" class="calendar-outline import-reopen" (click)="reviewOpen=true">Review screenshot import</button>}
    @if(reviewOpen){
      <div class="import-modal-backdrop" (click)="closeReview()">
       <div class="import-modal-dialog" role="dialog" aria-modal="true" aria-label="Review {{mode==='work'?'work shifts':'class timetable'}} import" (click)="$event.stopPropagation()">
       <header class="import-modal-header"><div><div class="eyebrow">IMAGE IMPORT</div><h2>{{mode==='work'?'Review work shifts':'Review class timetable'}}</h2><p>Confirm the detected rows before saving anything to your account.</p></div><button type="button" class="calendar-close" (click)="closeReview()" aria-label="Close import preview">×</button></header>
       <div class="import-modal-body">
       @if(busy){<p class="scan-progress" role="status">{{progress||'Scanning image…'}}</p>}
       @if(error){<p class="connect-error" role="alert">{{error}}</p>}
       @if(notice){<p class="connect-success" role="status">{{notice}}</p>}
       @if(preview){<img class="screenshot-preview" [src]="preview" alt="Screenshot selected for import" />}
       
      <div class="review-head"><div><h3>Review before importing</h3><p>OCR can misread dates, columns and times. Fix every row before saving.</p></div><button type="button" class="calendar-outline" (click)="addRow()">+ Add missing row</button></div>
      @if(rows.length===0){<p class="connect-hint">No complete timed rows were detected. You can add them manually from the screenshot.</p>}
      <div class="review-table-wrap"><table class="review-table"><thead><tr><th>{{mode==='work'?'Shift / workplace':'Course / class'}}</th><th>Day</th><th>Date</th><th>Start</th><th>End</th><th></th></tr></thead>
       <tbody>@for(row of rows;track row.key){<tr>
         <td><input aria-label="Title" [(ngModel)]="row.title" maxlength="100" /></td>
         <td><select aria-label="Weekday" [(ngModel)]="row.weekday"><option value="">Select day</option>@for(day of weekdays;track day.v){<option [value]="day.v">{{day.n}}</option>}</select></td>
         <td><input type="date" aria-label="Specific date" [(ngModel)]="row.date" /></td>
         <td><input type="time" aria-label="Start time" [(ngModel)]="row.start" /></td>
         <td><input type="time" aria-label="End time" [(ngModel)]="row.end" /></td>
         <td><button class="remove-row" type="button" (click)="removeRow(row.key)" aria-label="Remove row">×</button></td>
       </tr>}</tbody></table></div>
      <div class="screenshot-options">
        <div><label for="range-from-{{mode}}">Import from</label><input [id]="'range-from-'+mode" type="date" [(ngModel)]="from" /></div>
        <div><label for="range-to-{{mode}}">Until</label><input [id]="'range-to-'+mode" type="date" [(ngModel)]="to" /></div>
        <label class="simple-checkbox"><input type="checkbox" [(ngModel)]="weekly"/> Repeat weekday-only rows weekly</label>
      </div>
      <p class="connect-hint">A row with a specific date imports once. Rows with just a weekday use the selected range. For work rosters, weekly repetition starts OFF to avoid accidentally creating months of shifts. All imported items can be edited later.</p>
      <div class="connect-actions"><button type="button" class="calendar-primary" (click)="importReviewed()" [disabled]="busy||!rows.length">Confirm & import {{mode==='work'?'work shifts':'classes'}}</button><button type="button" class="calendar-outline" (click)="closeReview()">Cancel</button></div>
       </div></div></div>
    }
  </div>
  `
})
export class ScreenshotImportComponent implements OnInit, OnDestroy {
 @Input() mode:'class'|'work'='class';
 rows:ScreenshotRow[]=[];error='';notice='';busy=false;progress='';preview='';source='';reviewOpen=false;
 readonly weekdays=[{v:'mon',n:'Mon'},{v:'tue',n:'Tue'},{v:'wed',n:'Wed'},{v:'thu',n:'Thu'},{v:'fri',n:'Fri'},{v:'sat',n:'Sat'},{v:'sun',n:'Sun'}];
 from=todayKey();to=this.addDays(112);weekly=true;
 constructor(private readonly store:ScheduleService){}
 ngOnInit(){this.weekly=this.mode==='class';}
 ngOnDestroy(){this.revoke();}
 private addDays(n:number):string{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
 private revoke(){if(this.preview)URL.revokeObjectURL(this.preview);this.preview='';}
 async recognize(event:Event){
   this.error='';this.notice='';this.rows=[];this.progress='';const inp=event.target as HTMLInputElement;
   const file=inp.files?.[0];if(!file)return;
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){this.error='Please choose a PNG, JPG or WebP image under 5 MB.';return;}
   this.revoke();this.preview=URL.createObjectURL(file);this.source=file.name;this.reviewOpen=true;
   this.busy=true;
   let worker:Awaited<ReturnType<typeof import('tesseract.js').createWorker>>|null=null;
   try {
     const {createWorker}=await import('tesseract.js');
     this.progress='Preparing image recognition…';
     worker=await createWorker('eng',1,{logger:m=>{if(m.status)this.progress=`${m.status}${typeof m.progress==='number'?` · ${Math.round(m.progress*100)}%`:''}`;}});
     const {data}=await worker.recognize(file);
     this.rows=parseScreenshotText(data.text);
     if(!this.rows.length)this.notice='Image read, but no complete day/time rows were found. Add rows manually or try a clearer screenshot.';
     else this.notice=`OCR found ${this.rows.length} possible entries. Check the names, dates and times before importing.`;
   }catch(e){this.error=`Image recognition failed: ${e instanceof Error?e.message:'unknown error'}. Add rows manually or check internet access.`;}
   finally{if(worker)await worker.terminate().catch(()=>{});this.busy=false;inp.value='';}
 }
 addRow(){this.rows=[...this.rows,{key:`manual-${Date.now()}-${Math.random()}`,title:'',date:'',weekday:'',start:'09:00',end:'10:00',notes:''}];}
 removeRow(key:string){this.rows=this.rows.filter(r=>r.key!==key);}
 importReviewed(){
   this.error='';this.notice='';
   try{const events=screenshotEvents(this.rows,this.mode as EventType,this.from,this.to,this.weekly,this.source||'manual');
     if(!events.length)throw new Error('No entries fall within your selected date range.');
     this.store.upsertMany(events);
     const ids=new Set(events.map(e=>e.id));
     const overlaps=this.store.conflicts().filter(c=>ids.has(c.first.id)||ids.has(c.second.id)).length;
     this.notice=`Imported ${events.length} ${this.mode==='work'?'work shift':'class'} entries.${overlaps?` ⚠ ${overlaps} scheduling conflict(s) detected — open Conflict Alerts.`:' No scheduling conflicts detected.'}`;
     this.reviewOpen=false;this.rows=[];this.revoke();
   }catch(e){this.error=e instanceof Error?e.message:'Unable to import rows.';}
 }
 closeReview(){if(this.busy)return;this.reviewOpen=false;}
 clear(){this.rows=[];this.reviewOpen=false;this.error='';this.notice='';this.source='';this.revoke();}
}
