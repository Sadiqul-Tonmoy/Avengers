import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyMicrosoftToken, validateState } from '../server/security.mjs';
const TENANT='01234567-89ab-4def-8abc-0123456789ab';
const OID='abcdefab-1234-4000-8000-abcdefabcdef';
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'test',use:'sig'};
const config={audience:'api-app',spaClientId:'spa-app',allowedTenants:[]};
function token(changes={}) {
 const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'test'})).toString('base64url');
 const claims=Buffer.from(JSON.stringify({tid:TENANT,oid:OID,iss:`https://login.microsoftonline.com/${TENANT}/v2.0`,aud:'api-app',scp:'access_as_user',azp:'spa-app',iat:Math.floor(Date.now()/1000)-10,exp:Math.floor(Date.now()/1000)+3600,...changes})).toString('base64url');
 const contents=`${header}.${claims}`;
 return `${contents}.${sign('RSA-SHA256',Buffer.from(contents),privateKey).toString('base64url')}`;
}
const keys=async()=>[jwk];
test('valid Microsoft-style signed access token is accepted',async()=>{
 const identity=await verifyMicrosoftToken(token(),config,keys);
 assert.equal(identity.userId,`${TENANT}:${OID}`);
});
test('reject forged or corrupted signature',async()=>{const good=token();const parts=good.split('.');const sig=parts[2];parts[2]=sig.slice(0,10)+(sig[10]==='A'?'B':'A')+sig.slice(11);await assert.rejects(()=>verifyMicrosoftToken(parts.join('.'),config,keys));});
test('reject wrong audience, scope, tenant, client and expired token',async()=>{
 for (const value of [{aud:'wrong'},{scp:'User.Read'},{tid:'00000000-0000-0000-0000-000000000000'},{azp:'bad'},{exp:1}])
  await assert.rejects(()=>verifyMicrosoftToken(token(value),config,keys));
});
test('server validates planner data and never accepts arbitrary properties',()=>{
 const valid={events:[{id:'1',title:'Class',type:'class',date:'2026-11-18',start:'10:00',end:'11:00',course:'',status:'Not started',notes:'',secret:'remove'}],tasks:[],reminderSettings:{assignments:true,shifts:true,campus:false}};
 const clean=validateState(valid);
 assert.equal(clean.events[0].title,'Class'); assert.equal('secret' in clean.events[0],false);
 assert.throws(()=>validateState({...valid,events:[{id:1}]}));
});
