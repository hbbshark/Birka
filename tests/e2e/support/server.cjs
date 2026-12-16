/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test launcher. */
// Runs an isolated copy of the app against a synthetic local HTTP provider.
// NEVER copies .env files, uses real credentials, or touches the hosted database.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const project = path.resolve(__dirname, '../../..');
fs.mkdirSync(path.join(project,'test-results'),{recursive:true});
const qa = fs.mkdtempSync(path.join(project, 'test-results/workspace-'));
const users = {
  guest: { id: '22222222-2222-4222-8222-222222222222', email: 'guest@example.invalid', role: 'guest', name: 'Гость А', room: '312' },
  guestB: { id: '55555555-5555-4555-8555-555555555555', email: 'guest-b@example.invalid', role: 'guest', name: 'Гость Б', room: '205' },
  staff: { id: '33333333-3333-4333-8333-333333333333', email: 'staff@example.invalid', role: 'staff' },
};
let rows = [], tokens = new Map(), failWrite = false, failRead = false, time = Date.now();
const bookings = new Map();
const chat = [];
let oldSchema=false;
const ts=require('typescript');const vm=require('node:vm');const definitions={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(project,'lib/service-order.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:definitions});
const prices={pillow:100,blanket:100,linen:400,towels:150,cleaning:500,toiletries:100,breakfast:900,minibar:200,wifi:0,early:0,late:0};
const services=Object.entries(definitions.serviceDefinitions).map(([slug,def],i)=>({id:'44444444-4444-4444-8444-'+String(i+1).padStart(12,'0'),slug,name:def.title,price:prices[slug],is_active:true,pricing_mode:['early','late'].includes(slug)?'on_request':slug==='wifi'?'free':'fixed'}));
let app;
const env = { ...process.env, BIRKA_DEMO_LOGIN_ENABLED:'false', BIRKA_TEST_LOGIN_ENABLED:'true', BIRKA_TEST_GUEST_A_EMAIL:'guest@example.invalid', BIRKA_TEST_GUEST_A_PASSWORD:'Synthetic-password-123', BIRKA_TEST_GUEST_B_EMAIL:'guest-b@example.invalid', BIRKA_TEST_GUEST_B_PASSWORD:'Synthetic-password-123', BIRKA_TEST_STAFF_EMAIL:'staff@example.invalid', BIRKA_TEST_STAFF_PASSWORD:'Synthetic-password-123', NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:55433', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_local_test', NEXT_TELEMETRY_DISABLED: '1' };
const next = path.join(project, 'node_modules/next/dist/bin/next');
// Test the guarded Preview drill against synthetic sessions, never hosted data.
env.VERCEL_ENV = 'preview';
env.BIRKA_MONITORING_DRILL_ENABLED = 'true';
function userRecord(user) { return { id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email, email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: { display_name: user.name || 'Администратор', contact_phone: '+79991234567' }, identities: [], created_at: '2026-01-01T00:00:00Z' }; }
function issue(user) {
  user.signedInAt = new Date().toISOString();
  const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const token = enc({ alg: 'HS256', typ: 'JWT' }) + '.' + enc({ sub: user.id, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now()/1000)+3600, iat: Math.floor(Date.now()/1000), iss: 'http://127.0.0.1:55433/auth/v1' }) + '.' + Buffer.from('synthetic-signature-not-valid-elsewhere').toString('base64url');
  tokens.set(token, user);
  return { access_token: token, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now()/1000)+3600, user: userRecord(user) };
}
const provider = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:55433');
  let text = ''; for await (const chunk of req) text += chunk;
  const body = text ? JSON.parse(text) : {};
  const user = tokens.get(String(req.headers.authorization || '').replace(/^Bearer /, ''));
  function send(status, value, total) {
    res.setHeader('content-type', 'application/json');
    if (total !== undefined) res.setHeader('content-range', `${total ? '0-' + (total-1) : '*'}/${total}`);
    res.writeHead(status); res.end(value === undefined ? '' : JSON.stringify(value));
  }
  function result(value, total) {
    if (Array.isArray(value) && String(req.headers.accept).includes('application/vnd.pgrst.object+json')) {
      if (value.length !== 1) return send(406, { code: 'PGRST116', message: 'not one row', details: `The result contains ${value.length} rows` });
      value = value[0];
    }
    send(200, value, total);
  }
  if(url.pathname==='/qa/reset'){chat.length=0;bookings.clear();rows=[];failWrite=false;failRead=false;return send(200,{ok:true});}
  if(url.pathname==='/qa/first-stay'){bookings.set(users.guest.id,[]);return send(200,{ok:true});}
  if(url.pathname==='/qa/new-schema'){oldSchema=false;return send(200,{ok:true});}
  if (url.pathname === '/qa/fail-write') { failWrite = true; return send(200, { ok: true }); }
  if (url.pathname === '/qa/fail-read') { failRead = true; return send(200, { ok: true }); }
  if (url.pathname === '/qa/recover-read') { failRead = false; return send(200, { ok: true }); }
  if (url.pathname === '/auth/v1/token') return send(200, issue(Object.values(users).find(u=>u.email===body.email) || users.guest));
  if (url.pathname === '/auth/v1/user') return user ? send(200, {...userRecord(user), last_sign_in_at:user.signedInAt}) : send(401, { code: 'bad_jwt', message: 'synthetic unauthenticated' });
  if (url.pathname === '/auth/v1/logout') return send(204);
  if (url.pathname.includes('jwks')) return send(200, { keys: [] });
  if (!user) return send(401, { code: '42501', message: 'synthetic unauthenticated' });
  if (!bookings.has(user.id)) bookings.set(user.id, [
    {id:user.id, code:'1001', state:'active', room_number:user.room, floor:3, city:'Санкт-Петербург', address:'Садовая, 67', dates:'12–16 октября 2026', guests:2, entered:false},
    {id:crypto.randomUUID(), code:'1002', state:'hidden', room_number:'206', floor:2, city:'Москва', address:'Персиковая, 151', dates:'14–18 декабря 2026', guests:1, entered:false}
  ]);
  const list = bookings.get(user.id), active = list.find(b=>b.state==='active');
  if(url.pathname==='/rest/v1/chat_messages'){
    if(req.method==='POST'){
      chat.push({...body,id:chat.length+1,from_staff:user.role==='staff',created_at:new Date().toISOString(),order:rows.find(r=>r.id===body.request_id)});
      return send(201);
    }
    const filter=url.searchParams.get('request_id');
    const after=Number(url.searchParams.get('id')?.slice(3)||0);
    const matching=chat.filter(m=>m.id>after && m.guest_id===url.searchParams.get('guest_id').slice(3) && (!filter || filter==='eq.'+m.request_id));
    if(url.searchParams.get('limit')==='1') return result(matching.slice(-1));
    return result(matching);
  }
  if (url.pathname === '/rest/v1/bookings') return result(list.filter(b=>b.state!=='hidden'));
  if (url.pathname === '/rest/v1/rpc/prepare_first_stay') {
    if(!list.length) list.push({id:crypto.randomUUID(),code:'684219',state:'upcoming',welcome_pending:true,room_number:'312',floor:3,city:'Санкт-Петербург',address:'Садовая, 67',dates:'12–16 октября 2026',guests:2,entered:false});
    return result('ready');
  }
  if (url.pathname === '/rest/v1/rpc/change_stay') {
    const stay = list.find(b => b.code === body.target);
    if (!stay) return result(false);
    if(body.operation==='add') stay.state='upcoming';
    if(body.operation==='select') {if(active)active.state='upcoming'; stay.state='active';stay.welcome_pending=false;}
    if(body.operation==='remove') stay.state='hidden';
    if(body.operation==='enter') stay.entered=true;
    return result(true);
  }
  if (url.pathname === '/rest/v1/inspections') {
    if (body.answers.some(v => v.rating === 3 && (v.comment || v.photos.length))) return send(400,{code:'23514'});
    if(body.booking_id !== active.id || body.answers.length!==7 || body.answers.some(v=>!v.rating) || body.answers[0].photos.length!==1) return send(400,{code:'23514'});
    return send(201);
  }
  if (url.pathname === '/rest/v1/profiles') return result([{ id: user.id, display_name: user.name || 'Администратор', email: user.email, role: user.role, room_number: active?.room_number || user.room || '312' }]);
  if(url.pathname==='/rest/v1/services'){if(oldSchema && url.searchParams.get('select')?.includes('pricing_mode'))return send(400,{code:'42703'});const slug=url.searchParams.get('slug')?.slice(3);return result(services.filter(s=>!slug||s.slug===slug).filter(s=>!url.searchParams.has('is_active')||s.is_active));}
  if (url.pathname === '/rest/v1/service_requests') {
    if(oldSchema && /pricing_pending|requested_time/.test(url.searchParams.get('select')||''))return send(400,{code:'42703'});
    let selected = rows.filter(row => user.role === 'staff' || row.user_id === user.id);
    for (const column of ['id', 'updated_at', 'user_id', 'service_id', 'status']) {
      const filter = url.searchParams.get(column);
      if (filter?.startsWith('eq.')) selected = selected.filter(row => row[column] === filter.slice(3));
    }
    if(url.searchParams.has('service.slug'))selected=selected.filter(row=>row.service.slug===url.searchParams.get('service.slug').slice(3));
    if (url.searchParams.get('status') === 'neq.cancelled') selected = selected.filter(row => row.status !== 'cancelled');
    if (url.searchParams.get('status')?.startsWith('in.(')) selected = selected.filter(row => url.searchParams.get('status').slice(4,-1).split(',').includes(row.status));
    if (req.method === 'GET') {
      if (failRead) return send(503, { code: 'synthetic_down', message: 'synthetic outage' });
      const offset = Number(url.searchParams.get('offset') || 0), limit = Number(url.searchParams.get('limit') || 20);
      return result(selected.slice(offset, offset+limit), selected.length);
    }
    if (failWrite) { failWrite = false; return send(400, { code: '23514', message: 'raw database detail synthetic' }); }
    if (req.method === 'POST') {
      const service=services.find(s=>s.id===body.service_id);if(!service?.is_active)return send(400,{code:'23514'});
      const row = { ...body, request_number:1042+rows.length, pricing_pending: service.pricing_mode==='on_request', requested_time: body.requested_time ? body.requested_time+':00' : null, id: crypto.randomUUID(), room_number: active.room_number || '312', guest: {display_name:user.name || 'Гость'}, unit_price: service.price, total_amount: service.price * body.quantity, status: 'pending', created_at: new Date(++time).toISOString(), updated_at: new Date(++time).toISOString(), service: { name: service.name, slug:service.slug } };
      rows.push(row); return result([row]);
    }
    selected = selected.filter(row => user.role === 'staff' || row.status === 'pending');
    if (req.method === 'PATCH') {
      selected.forEach(row => Object.assign(row, body, { ...(body.quantity !== undefined ? { total_amount: row.unit_price * body.quantity } : {}), updated_at: new Date(++time).toISOString() }));
      return result(selected);
    }
    if (req.method === 'DELETE') { rows = rows.filter(row => !selected.includes(row)); return result(selected); }
  }
  send(404, { message: 'unknown synthetic endpoint' });
});

function start(args) {
  const child = spawn(process.execPath, [next, ...args], { cwd: qa, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', b => output = (output + b).slice(-6000));
  child.stderr.on('data', b => output = (output + b).slice(-6000));
  child.summary = () => output;
  return child;
}

async function stop() { if(app)app.kill(); provider.closeAllConnections(); provider.close(); }
process.on('SIGTERM',()=>{stop();setTimeout(()=>process.exit(0),500);});process.on('SIGINT',()=>{stop();setTimeout(()=>process.exit(0),500);});
(async()=>{
 for(const folder of ['app','components','lib','public'])fs.cpSync(path.join(project,folder),path.join(qa,folder),{recursive:true});
 for(const file of ['package.json','tsconfig.json','next-env.d.ts','next.config.ts','proxy.ts'])if(fs.existsSync(path.join(project,file)))fs.copyFileSync(path.join(project,file),path.join(qa,file));
 fs.symlinkSync(path.join(project,'node_modules'),path.join(qa,'node_modules'),process.platform==='win32'?'junction':'dir');
 fs.writeFileSync(path.join(qa,'next.config.ts'),fs.readFileSync(path.join(qa,'next.config.ts'),'utf8').replace('turbopack: {','turbopack: { root: '+JSON.stringify(project)+','));
 await new Promise(resolve=>provider.listen(55433,'127.0.0.1',resolve));
 const build=start(['build']);if(await new Promise(resolve=>build.on('exit',resolve)))throw Error(build.summary());
 app=start(['start','--port','3103','--hostname','127.0.0.1']);app.on('exit',code=>{provider.close();process.exitCode=code||0;});
})().catch(()=>{console.error('Isolated E2E server failed. No private environment or provider output is printed.');stop();process.exitCode=1;});
