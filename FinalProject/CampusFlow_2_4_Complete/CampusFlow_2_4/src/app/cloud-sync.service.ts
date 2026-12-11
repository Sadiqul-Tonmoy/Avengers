import { Injectable, effect, signal } from '@angular/core';
import { UNIVERSITY_AUTH } from './auth-config';
import { PlannerSnapshot, ScheduleService } from './schedule.service';
import { UniversityAuthService } from './university-auth.service';

interface RemoteState { revision: number; state: PlannerSnapshot | null; updatedAt?: string | null; }

/** Opt-in cloud sync. Revision checks prevent silent overwrites from another device. */
@Injectable({ providedIn: 'root' })
export class CloudSyncService {
  readonly stage = signal<'guest'|'review'|'connected'|'error'>('guest');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly remote = signal<RemoteState | null>(null);
  readonly revision = signal(0);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private latest: PlannerSnapshot | null = null;
  private writing = false;
  private session = 0;

  constructor(private auth: UniversityAuthService, private store: ScheduleService) {
    effect(() => {
      if (this.stage() !== 'connected') return;
      // Captures all three signals: edits anywhere in the app are automatically queued.
      const snapshot = this.store.snapshot();
      this.enqueue(snapshot);
    });
  }

  private async request(method: 'GET'|'PUT'|'DELETE', body?: unknown): Promise<any> {
    const token = await this.auth.token();
    const response = await fetch(`${UNIVERSITY_AUTH.apiBase}/api/state`, {
      method, headers: { 'Authorization': `Bearer ${token}`,
        ...(body ? { 'Content-Type':'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(result.error || `Server returned ${response.status}`) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }
    return result;
  }

  async inspect(): Promise<void> {
    this.stop(false);
    this.busy.set(true);
    this.error.set('');
    try {
      const info = await this.request('GET') as RemoteState;
      this.remote.set(info);
      this.revision.set(info.revision);
      this.stage.set('review');
      this.notice.set(info.state ? 'Cloud data found. Choose which schedule you want to use.'
        : 'No cloud schedule exists yet. You can upload your guest schedule or start empty.');
      // Once this browser tab has explicitly chosen cloud mode, restore it after refresh.
      if (this.optInKey() && sessionStorage.getItem(this.optInKey()!) === 'yes') this.useCloud();
    } catch(e) { this.error.set(message(e)); this.stage.set('error'); }
    finally { this.busy.set(false); }
  }

  /** Restore without merging: explicit decision prevents accidental data loss. */
  useCloud(): void {
    if (this.stage() !== 'review' || !this.remote()) return;
    this.store.enterCloudMode();
    this.store.applyCloudSnapshot(this.remote()!.state || emptyPlanner());
    this.revision.set(this.remote()!.revision);
    this.stage.set('connected');
    if(this.optInKey()) sessionStorage.setItem(this.optInKey()!, 'yes');
    this.notice.set('Cloud schedule loaded. Edits now sync automatically.');
  }

  async uploadGuest(): Promise<void> {
    if (this.stage() !== 'review' || !this.remote()) return;
    this.busy.set(true); this.error.set('');
    try {
      const snapshot = this.store.snapshot();
      const result = await this.request('PUT', { revision: this.remote()!.revision, state: snapshot });
      this.revision.set(result.revision);
      this.store.enterCloudMode();
      this.stage.set('connected');
      if(this.optInKey()) sessionStorage.setItem(this.optInKey()!, 'yes');
      this.notice.set('Device schedule uploaded. Future edits sync automatically.');
    } catch(e) { this.error.set(message(e)); }
    finally { this.busy.set(false); }
  }

  private enqueue(snapshot: PlannerSnapshot): void {
    this.latest = snapshot;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer=undefined; void this.flush(); }, 650);
  }
  private async flush(): Promise<void> {
    if (this.writing || this.stage() !== 'connected' || !this.latest) return;
    this.writing = true;
    const snapshot = this.latest;
    this.latest = null;
    const ownerSession = this.session;
    try {
      const result = await this.request('PUT', { revision: this.revision(), state:snapshot });
      if (this.session===ownerSession) {
        this.revision.set(result.revision);
        this.notice.set('All changes saved to your account.');
        this.error.set('');
      }
    } catch(e) {
      if(this.session===ownerSession) {
        this.error.set(message(e));
        this.stage.set('error');
        this.latest = null;
        this.notice.set('Automatic cloud sync paused. Your current session is still on screen; review before leaving.');
      }
    } finally {
      this.writing = false;
      if (this.latest && this.stage()==='connected') void this.flush();
    }
  }

  async deleteCloud(): Promise<void> {
    this.busy.set(true);
    this.stage.set('guest');
    this.session++;
    if(this.timer) clearTimeout(this.timer);
    this.timer=undefined;
    this.latest=null;
    // Wait for any authorized in-flight write to finish before deleting the data.
    while(this.writing) await new Promise<void>(resolve=>setTimeout(resolve,50));
    try {
      await this.request('DELETE');
      if(this.optInKey()) sessionStorage.removeItem(this.optInKey()!);
      this.stop(true);
      this.remote.set({revision:0,state:null});
      this.stage.set('review');
      this.notice.set('Cloud planner was deleted. Guest data is still on this browser.');
      this.error.set('');
    } catch(e) { this.error.set(message(e)); this.stage.set('error'); }
    finally { this.busy.set(false); }
  }

  stop(restoreGuest=true): void {
    this.session++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.latest = null;
    this.stage.set('guest');
    if (restoreGuest) this.store.leaveCloudMode();
  }

  private optInKey(): string | null {
    const id = this.auth.account()?.homeAccountId;
    return id ? `campusflow_cloud_optin_${id}` : null;
  }

  async logOut(): Promise<void> {
    if(this.optInKey()) sessionStorage.removeItem(this.optInKey()!);
    this.stop(true);
    await this.auth.signOut();
    this.remote.set(null);
    this.error.set('');
    this.notice.set('Signed out; your guest schedule is back.');
  }
}

function emptyPlanner():PlannerSnapshot {
  return {events:[],tasks:[],reminderSettings:{assignments:true,shifts:true,campus:false}};
}
function message(value:unknown):string { return value instanceof Error ? value.message : 'Unable to connect to the cloud service.'; }
