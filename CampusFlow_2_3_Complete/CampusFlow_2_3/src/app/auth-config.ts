/**
 * Microsoft Entra app registration settings.
 * These values are PUBLIC identifiers, never put client secrets here.
 * Register your Angular SPA redirect URI exactly as below.
 * Learn how to configure the companion API in README.md.
 */
export const UNIVERSITY_AUTH = {
  clientId: 'REPLACE_WITH_SPA_CLIENT_ID',
  tenant: 'organizations',
  apiScope: 'api://REPLACE_WITH_API_APP_ID/access_as_user',
  redirectUri: 'http://localhost:4300',
  apiBase: 'http://localhost:4310'
};
export const universityAuthConfigured = !UNIVERSITY_AUTH.clientId.startsWith('REPLACE_')
  && !UNIVERSITY_AUTH.apiScope.includes('REPLACE_');
