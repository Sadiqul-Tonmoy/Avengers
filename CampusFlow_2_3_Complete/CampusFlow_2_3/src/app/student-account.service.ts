import { Injectable, effect, signal } from '@angular/core';
import { PlannerSnapshot, ScheduleService } from './schedule.service';

export interface StudentAccount { id: string; name: string; email: string; }
interface RemotePlanner { revision: number; state: PlannerSnapshot | null; updatedAt: string | null; }
const API = 'http://localhost:4310';
const blank: PlannerSnapshot = { events: [], tasks: [], reminderSettings: {assignments: true, shifts: true, campus: false} };

/** Email/password accounts backed by the local API, with HttpOnly cookie sessions.
 * The authenticated planner is NEVER stored in the old shared guest localStorage keys.
 */
@Injectable({providedIn: 'root'})
export class StudentAccountService {
  readonly user = signal<StudentAccount | null>(null);
  readonly stage = signal<'checking'|'signed-out'|'loading'|'ready'|'unavailable'>('checking');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly syncStatus = signal<'saved'|'saving'|'error'>('saved');
  readonly lastUpdated = signal<string | null>(null);
  private readonly store: ScheduleService;
  private revision = 0;
  private lastSaved = '';
  private pending: PlannerSnapshot | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writing: Promise<void> | null = null;
  private generation = 0;
  private blockedOnRevision = false;

  constructor(store: ScheduleService) {
    this.store = store;
    effect(() => {
      if (this.stage() !== 'ready') return;
      const next = this.store.snapshot();
      if (JSON.stringify(next) === this.lastSaved) return;
      this.pending = next;
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => {this.timer=null;void this.flush();}, 400);
    });
  }

  private async request(path: string, method='GET', body?:unknown):Promise<any> {
    const response = await fetch(`${API}${path}`, {
      method, credentials: 'include',
      headers: body===undefined?{}:{'Content-Type':'application/json'},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    });
    const data = await response.json().catch(()=>({}));
    if(!response.ok) {
      const failure=new Error(data.error || `Server returned ${response.status}`) as Error & {status?:number};
      failure.status=response.status;
      throw failure;
    }
    return data;
  }
  async bootstrap():Promise<void> {
    this.stage.set('checking');this.error.set('');
    try {
      const data = await this.request('/api/auth/me');
      this.user.set(data.user);
      await this.loadPlanner();
    } catch(e) {
      if ((e as {status?:number}).status===401) {this.user.set(null);this.stage.set('signed-out');}
      else {this.stage.set('unavailable');this.error.set(this.message(e));}
    }
  }
  async signIn(email:string,password:string):Promise<void> {
    await this.authenticate('/api/auth/login',{email,password});
  }
  async register(name:string,email:string,password:string):Promise<void> {
    await this.authenticate('/api/auth/register',{name,email,password});
  }
  private async authenticate(path:string, payload:unknown):Promise<void> {
    this.busy.set(true);this.error.set('');
    try {
      const data=await this.request(path,'POST',payload);
      this.user.set(data.user);
      await this.loadPlanner();
    } catch(e) {
      this.user.set(null);
      this.stage.set('signed-out');
      this.error.set(this.message(e));
      throw e;
    } finally {this.busy.set(false);}
  }
  private async loadPlanner():Promise<void> {
    this.stage.set('loading');
    const data=await this.request('/api/state') as RemotePlanner;
    this.generation++;
    this.revision=data.revision;
    this.pending=null;
    if(this.timer){clearTimeout(this.timer);this.timer=null;}
    if (!this.store.cloudMode())this.store.enterCloudMode();
    this.store.applyCloudSnapshot(data.state || blank);
    this.lastSaved=JSON.stringify(this.store.snapshot());
    this.lastUpdated.set(data.updatedAt);
    this.syncStatus.set('saved');
    this.blockedOnRevision = false;
    this.stage.set('ready');
    this.error.set('');
  }
  private async flush():Promise<void> {
    if(this.writing){await this.writing;if(this.pending&&this.stage()==='ready'&&this.syncStatus()!=='error')return this.flush();return;}
    if(this.stage()!=='ready'||!this.user()||!this.pending||this.syncStatus()==='error')return;
    const snapshot=this.pending;
    const serialized=JSON.stringify(snapshot);
    this.pending=null;
    if(serialized===this.lastSaved)return;
    const epoch=this.generation;
    this.syncStatus.set('saving');
    this.writing=(async()=>{
      try{
        const result=await this.request('/api/state','PUT',{revision:this.revision,state:snapshot});
        if(epoch!==this.generation)return;
        this.revision=result.revision;
        this.lastSaved=serialized;
        this.lastUpdated.set(result.updatedAt);
        this.syncStatus.set('saved');
        this.blockedOnRevision = false;
        this.error.set('');
      }catch(e){
        if(epoch!==this.generation)return;
        this.syncStatus.set('error');
        this.blockedOnRevision = (e as {status?:number}).status === 409;
        this.pending=snapshot;
        this.error.set((e as {status?:number}).status===409
          ? 'This account was updated on another device. Your changes are still visible here. Restore the latest saved version before editing further.'
          : `Unable to sync changes: ${this.message(e)}. Do not close the tab until the connection is restored.`);
      }
    })();
    try{await this.writing;}finally{this.writing=null;}
    if(this.pending&&this.stage()==='ready'&&this.syncStatus()!=='error')await this.flush();
  }
  async saveNow():Promise<void> {
    if(this.timer){clearTimeout(this.timer);this.timer=null;}
    // Transient network errors can be retried, but a revision conflict needs an explicit reload.
    if(this.syncStatus()==='error' && !this.blockedOnRevision){this.syncStatus.set('saved');}
    await this.flush();
  }
  async refreshFromServer():Promise<void> {
    if(!this.user())return;
    // Explicit operation: caller confirms loss of any unresolved edits.
    this.generation++;
    this.pending=null;
    this.syncStatus.set('saved');
    this.blockedOnRevision=false;
    this.stage.set('loading');
    try {await this.loadPlanner();}
    catch(e){this.stage.set('unavailable');this.error.set(this.message(e));}
  }
  async logOut():Promise<void> {
    if(this.stage()==='ready') await this.saveNow();
    if(this.syncStatus()==='error')throw new Error('Your latest edits have not synced. Use Account → Restore server copy only if you want to discard them.');
    this.busy.set(true);
    try {
      await this.request('/api/auth/logout','POST');
      this.generation++;
      this.pending=null;
      if(this.timer){clearTimeout(this.timer);this.timer=null;}
      this.store.leaveCloudMode();
      this.user.set(null);
      this.revision=0;
      this.lastSaved='';
      this.stage.set('signed-out');
      this.error.set('');
    }finally{this.busy.set(false);}
  }
  hasLegacyData():boolean {
    const guest=this.store.guestSnapshot();
    return guest.events.length>0||guest.tasks.length>0;
  }
  importLegacyData():number {
    if(this.stage()!=='ready')return 0;
    const guest=this.store.guestSnapshot();
    const current=this.store.snapshot();
    const oldIds=new Set(current.events.map(e=>e.id));
    const oldTaskIds=new Set(current.tasks.map(t=>t.id));
    const newEvents=guest.events.filter(e=>!oldIds.has(e.id));
    const newTasks=guest.tasks.filter(t=>!oldTaskIds.has(t.id));
    this.store.applyCloudSnapshot({...current,events:[...current.events,...newEvents],tasks:[...current.tasks,...newTasks]});
    return newEvents.length+newTasks.length;
  }
  private message(e:unknown):string {return e instanceof Error ? e.message : 'Unable to connect to the CampusFlow API. Start npm run api.';}
}
