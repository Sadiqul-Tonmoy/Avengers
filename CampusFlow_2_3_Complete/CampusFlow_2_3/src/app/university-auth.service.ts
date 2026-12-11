import { Injectable, signal } from '@angular/core';
import { AccountInfo, PublicClientApplication } from '@azure/msal-browser';
import { UNIVERSITY_AUTH, universityAuthConfigured } from './auth-config';

/** Microsoft Entra/OIDC via supported MSAL Authorization Code + PKCE. */
@Injectable({ providedIn: 'root' })
export class UniversityAuthService {
  readonly configured = universityAuthConfigured;
  readonly account = signal<AccountInfo | null>(null);
  readonly error = signal('');
  private client?: PublicClientApplication;
  private initializePromise?: Promise<void>;

  async initialize(): Promise<void> {
    if (!this.configured) return;
    if (!this.initializePromise) {
      this.client = new PublicClientApplication({
        auth: { clientId: UNIVERSITY_AUTH.clientId,
          authority: `https://login.microsoftonline.com/${UNIVERSITY_AUTH.tenant}`,
          redirectUri: UNIVERSITY_AUTH.redirectUri },
        cache: { cacheLocation: 'sessionStorage' }
      });
      this.initializePromise = this.client.initialize().then(async () => {
        await this.client!.handleRedirectPromise();
        this.account.set(this.client!.getAllAccounts()[0] || null);
      });
    }
    await this.initializePromise;
  }

  async signIn(): Promise<void> {
    if (!this.configured) throw new Error('Microsoft university sign-in is not configured yet.');
    await this.initialize();
    const result = await this.client!.loginPopup({ scopes: [UNIVERSITY_AUTH.apiScope], prompt: 'select_account' });
    this.client!.setActiveAccount(result.account);
    this.account.set(result.account);
    this.error.set('');
  }

  async token(): Promise<string> {
    await this.initialize();
    const account = this.account();
    if (!account || !this.client) throw new Error('Please sign in first.');
    const result = await this.client.acquireTokenSilent({ scopes: [UNIVERSITY_AUTH.apiScope], account });
    return result.accessToken;
  }

  async signOut(): Promise<void> {
    if (this.client && this.account()) await this.client.logoutPopup({ account: this.account()! });
    this.account.set(null);
  }
}
