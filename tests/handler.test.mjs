// Run: npm test
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const fixtures = Object.fromEntries(Object.entries({
  '/waitlist.html':'Join the waitlist', '/index.html':'Swarm demo', '/swarm.js':'private script', '/welcome-assets/logo.svg':'public logo'
}).map(([k,v])=>[k,{mime:'text/plain', b64:Buffer.from(v).toString('base64')}]));
const script = 'const FILES = '+JSON.stringify(fixtures)+';\n'+readFileSync(new URL('../worker/handler.mjs',import.meta.url),'utf8');
const worker = (await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'))).default;
function setup() {
 const sql = new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../drizzle/0000_waitlist.sql',import.meta.url),'utf8'));
 const env = {DB:{
   prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args),execute:()=>sql.prepare(q).run(...args)})}),
   batch:stmts=>{sql.exec('BEGIN');try{const a=stmts.map(x=>x.execute());sql.exec('COMMIT');return a;}catch(e){sql.exec('ROLLBACK');throw e;}}
 }};
 const call=(path,opts={})=>worker.fetch(new Request('https://vecaid.test'+path,opts),env);
 const submit=(email, headers={})=>call('/api/waitlist',{method:'POST',headers:{'content-type':'application/json','origin':'https://vecaid.test',...headers},body:JSON.stringify({email})});
 return {call,submit,sql};
}
test('guest routes only expose the signup page and its assets', async()=>{
 const {call}=setup();
 assert.equal(await (await call('/')).text(),'Join the waitlist');
 assert.equal(await (await call('/welcome-assets/logo.svg')).text(),'public logo');
 for (const path of ['/swarm','/swarm/','/index.html','/swarm.js','/assets/demo.png','/welcome-assets/%2e%2e/index.html']){
   const r=await call(path);assert.equal(r.headers.get('location'),'/waitlist');assert.equal(r.status,303);assert.equal(await r.text(),'');
 }
 assert.equal((await call('/api/waitlist')).status,405);
});
test('signup is durable, normalized, duplicate-safe, session-gated and expires', async()=>{
 const {call,submit,sql}=setup();
 const r=await submit('  HELLO@example.com ');assert.equal(r.status,200);
 const set=r.headers.get('set-cookie');assert.match(set,/HttpOnly; Secure; SameSite=Lax/);
 const cookie=set.split(';')[0], pass={headers:{cookie}};
 assert.equal((await call('/',pass)).headers.get('location'),'/swarm');
 assert.equal(await (await call('/swarm',pass)).text(),'Swarm demo');
 assert.equal(await (await call('/swarm.js',pass)).text(),'private script');
 assert.equal(await (await call('/waitlist',pass)).text(),'Join the waitlist');
 assert.equal((await submit('hello@example.com')).status,200);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM waitlist').get().n,1);
 assert.equal(sql.prepare('SELECT email FROM waitlist').get().email,'hello@example.com');
 assert.notEqual(sql.prepare('SELECT token_hash FROM waitlist_sessions LIMIT 1').get().token_hash,cookie.split('=')[1]);
 const fake={headers:{cookie:cookie.split('=')[0]+'='+'b'.repeat(64)}};
 assert.equal((await call('/swarm',fake)).status,303);
 sql.exec('UPDATE waitlist_sessions SET expires_at=0');
 assert.equal((await call('/swarm',pass)).status,303);
});
test('invalid, oversized, cross-site or failed writes do not grant access',async()=>{
 const {call,submit,sql}=setup();
 assert.equal((await submit('nope')).status,400);
 assert.equal((await submit('a@some..com')).status,400);
 assert.equal((await submit('a'.repeat(2100)+'@test.com')).status,400);
 assert.equal((await submit('x@example.com',{'origin':'https://other.test'})).status,403);
 assert.equal((await submit('x@example.com',{'content-type':'text/plain'})).status,415);
 sql.exec('DROP TABLE waitlist_sessions');
 const r=await submit('good@example.com');assert.equal(r.status,503);assert.equal(r.headers.get('set-cookie'),null);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM waitlist').get().n,0);
});
