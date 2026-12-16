const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const vm = require('node:vm');
const granted = { version:1, analytics:true, ads:true };
const denied = { version:1, analytics:false, ads:false };
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(providers = ['ga4'], diagnostics = true) {
  const scripts = [], reports = [], timers = new Map(), storage = new Map();
  const location = {pathname:'/ar/products/private',search:'',origin:'https://example.test'};
  const window = {location,addEventListener(){}};
  const context = vm.createContext({
    window,location,URLSearchParams,AbortController,AbortSignal,crypto, process:{env:{}},
    document:{createElement:()=>({remove(){this.removed=true;}}),head:{appendChild:s=>scripts.push(s)},addEventListener(){}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    fetch:async (_,o)=>{ reports.push(...JSON.parse(o.body).records);throw Error('offline'); },
    setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn),
  });
  const cache = {};
  function read(name) {
    if (cache[name]) return cache[name];
    const code = fs.readFileSync(__dirname+'/../src/lib/'+name+'.ts','utf8');
    const js = ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
    const exports = cache[name] = {};
    vm.runInContext('(function(exports,require){'+js+'})',context)(exports,read);
    return exports;
  }
  const m = read('./marketing');
  m.configureMarketing({
    providers:Object.fromEntries(providers.map(p=>[p,{enabled:true,mode:'browser',environment:'production',
      publicConfig:{measurementId:'G-QA',conversionId:'AW-QA',containerId:'GTM-QA'}}])),
    eventRules:providers.map(provider=>({provider,eventName:'page_view',browserEnabled:true,conversionLabel:'qa'})),
    observability:{enabled:true,sdkDiagnostics:diagnostics,batchSize:10,flushMs:0,maxQueue:100,retries:0},
  });
  async function fire(delay) {
    await tick();
    const keys = [...timers.keys()].filter(fn=>timers.get(fn)===delay);
    assert.ok(keys.length,'missing timer '+delay);
    for (const fn of keys) {timers.delete(fn);fn();}
    await tick();
  }
  return {m,window,location,storage,scripts,reports,fire,timers,
    calls:name=>window.dataLayer.filter(args=>args[0]===name),
    page:id=>m.trackEvent('page_view',{eventId:id})};
}

test('navigation shares one Google download and start per library, even with offline reports',async()=>{
  const f=fixture(['ga4','google_ads','gtm']);
  const first=f.m.applyConsent(granted);
  await tick();
  f.location.pathname='/ar/blog/private';
  const second=f.m.applyConsent(granted);
  f.page('one');f.page('one');
  assert.equal(f.scripts.length,2);
  for(const s of f.scripts)s.onload();
  await Promise.all([first,second]);
  await f.fire(0);
  assert.equal(f.page('one'),false);
  await f.m.applyConsent(granted);
  f.page('two');
  assert.equal(f.calls('js').length,1);
  assert.equal(f.calls('config').length,2);
  assert.ok(f.calls('config').every(c=>c[2].send_page_view===false));
  assert.equal(f.window.dataLayer.filter(v=>v['gtm.start']).length,1);
  assert.equal(f.calls('event').filter(v=>v[1]==='page_view').length,2);
  assert.equal(f.scripts.length,2);
  assert.equal(f.reports[0].sourcePath,'/ar/blog');
});
for(const timeout of [true,false])test('recover after '+(timeout?'timeout':'error'),async()=>{
  const f=fixture();
  const ready=f.m.applyConsent(granted);
  await tick();
  if(timeout) await f.fire(8000);else f.scripts[0].onerror();
  await f.fire(500);
  assert.ok(f.scripts[0].removed);
  assert.equal(f.scripts[0].onload,null);
  f.scripts[1].onload();
  await ready;
  assert.equal(f.timers.size,0);
  f.page('one');await f.fire(0);
  assert.equal(f.reports[0].status,'dispatched');
  assert.equal(f.calls('config').length,1);
});
for(const status of ['sdk_timeout','sdk_load_failed','sdk_unavailable'])test(status+' then recover on later navigation without replay',async()=>{
  const f=fixture(['ga4'],status!=='sdk_unavailable');
  const ready=f.m.applyConsent(granted);
  for(let i=0;i<2;i++){
    await tick();
    if(status==='sdk_timeout') await f.fire(8000);else f.scripts[i].onerror();
    if(!i)await f.fire(500);
  }
  await ready;
  f.page('lost');await f.fire(0);
  assert.equal(f.reports[0].status,status);
  const next=f.m.applyConsent(granted);await tick();
  f.scripts[2].onload();await next;
  assert.equal(f.page('lost'),false);
  f.page('new');
  assert.equal(f.calls('event').length,1);
  assert.equal(f.calls('config').length,1);
});
test('deny, withdraw during backoff and cancel in-flight script',async()=>{
  const f=fixture();
  await f.m.applyConsent(denied);
  assert.equal(f.scripts.length,0);
  for(const backoff of [true,false]){
    const ready=f.m.applyConsent(granted);await tick();
    if(backoff){f.scripts[0].onerror();await tick();}
    await f.m.applyConsent(denied);await ready;
    assert.equal(f.timers.size,0);
    assert.equal(f.page('denied'),false);
  }
  assert.equal(f.scripts.length,2);
  assert.ok(f.scripts.every(s=>s.removed));
});
test('missing function, uncertain SDK call and independent provider',async()=>{
  const f=fixture(['ga4','gtm']);
  const ready=f.m.applyConsent(granted);await tick();
  for(const s of f.scripts)s.onload();
  await ready;
  delete f.window.gtag;
  f.page('missing');await f.fire(0);
  let count=0;
  f.window.gtag=()=>{count++;throw Error();};
  f.page('uncertain');f.page('uncertain');await f.fire(0);
  assert.equal(count,1);
  assert.deepEqual(f.reports.map(r=>r.status),['sdk_not_ready','dispatched','error','dispatched']);
});
test('route change during consent persistence preserves withdrawal and reload',async()=>{
  const f=fixture();
  let reloads=0;
  f.location.reload=()=>reloads++;
  const ready=f.m.applyConsent(granted);await tick();
  f.scripts[0].onload();await ready;
  const saving=f.m.applyConsent(denied,true);
  await Promise.all([saving,f.m.applyConsent(denied)]);
  assert.equal(reloads,1);
  assert.equal(f.storage.has('aw-marketing-client-v1'),false);
  assert.equal(f.page('after'),false);
});
