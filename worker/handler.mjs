// FILES is compiled into the worker. Only the welcome page and its own assets are public.
const SESSION = '__Host-vecaid_joined';
const DAYS_30 = 30 * 24 * 60 * 60;
const SAFE_HEADERS = {
  'cache-control': 'private, no-store',
  'vary': 'Cookie',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-content-type-options': 'nosniff'
};
const seconds = () => Math.floor(Date.now() / 1000);
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
const digest = async token => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
function json(status, data, extra = {}) {
  return new Response(JSON.stringify(data), {status, headers:{...SAFE_HEADERS, 'content-type':'application/json; charset=utf-8', ...extra}});
}
function redirect(path) {
  return new Response(null, {status:303, headers:{...SAFE_HEADERS, location:path}});
}
function file(path, head, range=null) {
  if (!Object.hasOwn(FILES, path)) return new Response(head ? null : 'Not found', {status:404, headers:SAFE_HEADERS});
  const {b64, mime} = FILES[path];
  let status=200,start=0,total=(b64.length/4)*3-(b64.endsWith('==')?2:b64.endsWith('=')?1:0),end=total-1;
  const headers={...SAFE_HEADERS,'content-type':mime};
  if(mime==='video/mp4'){
    headers['accept-ranges']='bytes';
    const m=range && /^bytes=(\d*)-(\d*)$/.exec(range);
    if(m && (m[1]||m[2])){
      start=m[1]?Number(m[1]):Math.max(0,total-Number(m[2]));
      end=m[1]&&m[2]?Math.min(end,Number(m[2])):end;
      if(start>end||start>=total)return new Response(null,{status:416,headers:{...headers,'content-range':'bytes */'+total}});
      status=206;headers['content-range']='bytes '+start+'-'+end+'/'+total;
    }
    headers['content-length']=String(end-start+1);
  }
  let bytes = null;
  if (!head) {
    // Decode only the requested byte window, including its base64 alignment.
    const block=Math.floor(start/3), offset=start-3*block;
    const raw=atob(b64.slice(block*4,Math.ceil((end+1)/3)*4));
    bytes = new Uint8Array(end-start+1);
    for (let i=0;i<bytes.length;i++) bytes[i]=raw.charCodeAt(i+offset);
  }
  return new Response(bytes, {status,headers});
}
async function hasAccess(req, db) {
  const value = (req.headers.get('cookie') || '').split(';').map(pair => pair.trim()).find(pair => pair.startsWith(SESSION + '='));
  if (!value) return false;
  const token = value.slice(SESSION.length + 1);
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const match = await db.prepare('SELECT 1 AS joined FROM waitlist_sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await digest(token), seconds()).first();
  return Boolean(match);
}
async function readSmallJson(req) {
  if (Number(req.headers.get('content-length')) > 2048 || !req.body) return null;
  const r = req.body.getReader(), bytes = new Uint8Array(2048);
  let n = 0;
  try {
    while (true) {
      const {done,value} = await r.read();
      if (done) break;
      if (n + value.byteLength > bytes.length) { await r.cancel(); return null; }
      bytes.set(value,n); n += value.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0,n)));
  } catch { return null; }
  finally { r.releaseLock(); }
}
function validEmail(s) {
  if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(s) || /[\u0000-\u001f\u007f]/.test(s)) return false;
  const [local, domain] = s.split('@');
  return local.length <= 64 && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..') &&
    domain.split('.').every(label => label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label));
}
async function join(req, env) {
  const origin = req.headers.get('origin');
  if ((origin !== null && origin !== new URL(req.url).origin) || req.headers.get('sec-fetch-site') === 'cross-site')
    return json(403, {error:'Please join from the Vecaid waitlist page.'});
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return json(415, {error:'Send the form as JSON.'});
  const body = await readSmallJson(req);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!validEmail(email)) return json(400, {error:'Enter a valid email address.'});
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const db = env.DB, now = seconds();
  await db.batch([
    db.prepare('DELETE FROM waitlist_sessions WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO waitlist (email) VALUES (?) ON CONFLICT(email) DO NOTHING').bind(email),
    db.prepare('INSERT INTO waitlist_sessions (token_hash, expires_at) VALUES (?, ?)').bind(await digest(token), now + DAYS_30)
  ]);
  return json(200, {ok:true, redirect:'/swarm'}, {
    'set-cookie': SESSION + '=' + token + '; Max-Age=' + DAYS_30 + '; Path=/; HttpOnly; Secure; SameSite=Lax'
  });
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname, head = req.method === 'HEAD';
    try {
      if (path === '/api/waitlist') {
        if (req.method !== 'POST') return json(405,{error:'Method not allowed.'},{allow:'POST'});
        return await join(req, env);
      }
      if (req.method !== 'GET' && !head) return json(405,{error:'Method not allowed.'},{allow:'GET, HEAD'});
      if (path === '/waitlist' || path === '/waitlist/' || path === '/waitlist.html') return file('/waitlist.html', head);
      if (path.startsWith('/welcome-assets/')) return file(path, head, req.headers.get('range'));
      const joined = await hasAccess(req, env.DB);
      if (path === '/') return joined ? redirect('/swarm') : file('/waitlist.html', head);
      if (!joined) return redirect('/waitlist');
      // Canonical slashless URL keeps the bundled demo's relative asset links at site root.
      if (path === '/swarm/' || path === '/index.html') return redirect('/swarm');
      return file(path === '/swarm' ? '/index.html' : path, head);
    } catch {
      // Do not return or log submitted addresses or session tokens on errors.
      return json(503, {error:'Vecaid is temporarily unavailable. Please try again.'});
    }
  }
};
