const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createRequire}=require('node:module');
const ts=require('typescript');

// Isolated globals and SDK doubles: no browser, Google requests or server required.
const env={NEXT_PUBLIC_GOOGLE_MAPS_API_KEY:'test-key-private',NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID:'test-map-private'};
function load(relative,globals={},overrides={}){
 const file=path.resolve(__dirname,'..',relative);
 const localRequire=createRequire(file);
 const compiledModule={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(code,{module:compiledModule,exports:compiledModule.exports,require:name=>Object.hasOwn(overrides,name)?overrides[name]:localRequire(name),process:{env},console,URL,URLSearchParams,Event,Error,...globals},{filename:file});
 return compiledModule.exports;
}
function browser(){
 const timers=new Map(),events=new Map(),scripts=[];
 let id=0;
 const window={
  setTimeout(callback,delay){assert.equal(delay,12000);timers.set(++id,callback);return id},
  clearTimeout(timer){timers.delete(timer)},
  addEventListener(name,callback){if(!events.has(name))events.set(name,new Set());events.get(name).add(callback)},
  removeEventListener(name,callback){events.get(name)?.delete(callback)},
  dispatchEvent(event){for(const callback of events.get(event.type)||[])callback(event);return true},
 };
 const document={createElement(tag){assert.equal(tag,'script');return{remove(){scripts.splice(scripts.indexOf(this),1)}}},head:{appendChild(script){scripts.push(script)}}};
 return{window,document,timers,events,scripts,timeout(){for(const callback of [...timers.values()])callback()}};
}
function sdk(){
 const maps=[],markers=[],bounds=[];
 class Map{
  constructor(element,options){this.element=element;this.options=options;this.moves=[];maps.push(this)}
  fitBounds(value,padding){this.moves.push(['bounds',value.points,padding])}
  setCenter(value){this.moves.push(['center',value])}
  setZoom(value){this.moves.push(['zoom',value])}
  panTo(value){this.moves.push(['pan',value])}
 }
 class LatLngBounds{constructor(){this.points=[];bounds.push(this)}extend(point){this.points.push(point)}}
 class AdvancedMarkerElement{
  constructor(options){Object.assign(this,options);markers.push(this)}
  addListener(name,callback){assert.equal(name,'click');this.click=callback;return{remove:()=>{this.removed=true}}}
 }
 const libraries={maps:{Map},core:{LatLngBounds},markers:{AdvancedMarkerElement}};
 const imports=[];
 const google={maps:{async importLibrary(name){imports.push(name);return name==='marker'?libraries.markers:libraries[name]}}};
 return{libraries,google,imports,maps,markers,bounds};
}
function loader(options={}){
 const surface=browser(),fake=sdk();
 if(options.existing)surface.window.google=fake.google;
 return{...surface,...fake,...load('src/lib/google-maps.ts',surface)};
}
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return{promise,resolve,reject}}

test('SDK loads only on demand, shares a promise, imports core, and retains success',async()=>{
 const h=loader();
 assert.equal(h.scripts.length,0);
 const first=h.loadGoogleMaps();
 assert.equal(h.loadGoogleMaps(),first);
 assert.equal(h.scripts.length,1);
 h.window.google=h.google;
 h.window.__alwosabeMapsReady();
 const libraries=await first;
 assert.equal(libraries.core,h.libraries.core);
 assert.equal(libraries.maps.LatLngBounds,undefined);
 assert.deepEqual(h.imports,['maps','core','marker']);
 assert.equal(h.loadGoogleMaps(),first);
 assert.equal(h.timers.size,0);
 assert.equal(h.window.__alwosabeMapsReady,undefined);
 assert.equal(h.scripts[0].onerror,null);
});

for(const failure of ['network','timeout','authorization'])test(`SDK ${failure} failure cleans up and retries without a page reload`,async()=>{
 const h=loader();
 const first=h.loadGoogleMaps();
 const rejected=assert.rejects(first,/Maps (network unavailable|request timed out|authorization unavailable)/);
 if(failure==='network')h.scripts[0].onerror();
 else if(failure==='timeout')h.timeout();
 else h.window.gm_authFailure();
 await rejected;
 assert.equal(h.scripts.length,0);
 assert.equal(h.timers.size,0);
 assert.equal(h.window.__alwosabeMapsReady,undefined);
 const second=h.loadGoogleMaps();
 assert.notEqual(second,first);
 assert.equal(h.scripts.length,1);
 h.window.google=h.google;
 h.window.__alwosabeMapsReady();
 assert.equal((await second).core,h.libraries.core);
});

test('SDK library rejection and stalled library imports both allow fresh attempts',async()=>{
 for(const stalled of [false,true]){
  const h=loader({existing:true});
  const importLibrary=h.google.maps.importLibrary;
  h.google.maps.importLibrary=name=>name==='core'?(stalled?new Promise(()=>{}):Promise.reject(new TypeError('core import failed'))):importLibrary(name);
  const first=h.loadGoogleMaps();
  const rejected=assert.rejects(first,stalled?/timed out/:/core import failed/);
  if(stalled)h.timeout();
  await rejected;
  h.google.maps.importLibrary=importLibrary;
  const second=h.loadGoogleMaps();
  assert.notEqual(second,first);
  assert.equal((await second).core,h.libraries.core);
  assert.equal(h.scripts.length,0);
  assert.equal(h.timers.size,0);
 }
});

test('late authorization failure invalidates a previously successful SDK promise',async()=>{
 const h=loader({existing:true});
 let errors=0;
 h.window.addEventListener('alwosabe-maps-error',()=>errors++);
 const first=h.loadGoogleMaps();
 await first;
 h.window.gm_authFailure();
 assert.equal(errors,1);
 const second=h.loadGoogleMaps();
 assert.notEqual(second,first);
 await second;
});

test('missing configuration is retryable and diagnostics redact credentials and URLs',async()=>{
 const h=browser(),errors=[],settings={};
 const api=load('src/lib/google-maps.ts',{...h,process:{env:settings},console:{error:message=>errors.push(message)}});
 await assert.rejects(api.loadGoogleMaps(),/configuration unavailable/);
 Object.assign(settings,env);
 const next=api.loadGoogleMaps();
 assert.equal(h.scripts.length,1);
 h.window.google=sdk().google;
 h.window.__alwosabeMapsReady();
 await next;
 api.reportGoogleMapsError('markers',new TypeError(`core.LatLngBounds is not a constructor ${env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} ${env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID} https://maps.googleapis.com/maps/api/js?key=other-secret token=token-secret`));
 assert.match(errors[0],/TypeError: core.LatLngBounds is not a constructor/);
 for(const secret of [...Object.values(env),'other-secret','token-secret','https://'])assert.equal(errors[0].includes(secret),false);
});

const website=load('src/lib/website.ts');
const branch={id:'a',code:'a',name:'Branch A',address:'Address',contacts:[],latitude:15,longitude:44,locationVerified:true,sortOrder:1};
const secondBranch={...branch,id:'b',code:'b',name:'Branch B',latitude:16,longitude:45};
const directory={unavailable:false,cities:[
 {id:'one',key:'one',name:'One',sortOrder:1,legacyContacts:[],branches:[branch]},
 {id:'two',key:'two',name:'Two',sortOrder:2,legacyContacts:[],branches:[secondBranch]},
 {id:'empty',key:'empty',name:'Empty',sortOrder:3,legacyContacts:[],branches:[{...branch,id:'unverified',locationVerified:false}]},
]};
function nodes(tree){if(Array.isArray(tree))return tree.flatMap(nodes);if(!tree||typeof tree!=='object')return[];return[tree,...nodes(tree.props?.children)]}

// Minimal hook scheduler to exercise the component's actual effects and their cleanups.
// JSX stays as element objects; this is a unit test, not a browser or E2E environment.
function component(options={}){
 const surface=browser(),fake=sdk(),slots=[],errors=[],selections=[];
 const context={locale:options.locale||'en',directory,city:'',branch:'',selectBranch:id=>selections.push(id)};
 const element={clears:0,replaceChildren(){this.clears++}};
 let cursor=0,pending=[],dirty=true,mounted=true,tree,calls=0,lateUpdates=0;
 let importMaps=options.load||(()=>Promise.resolve(fake.libraries));
 const changed=(a,b)=>!a||a.length!==b.length||a.some((value,index)=>!Object.is(value,b[index]));
 const react={
  createContext:()=>({}),useContext:()=>context,
  useState(initial){const index=cursor++;if(!slots[index])slots[index]={value:initial};return[slots[index].value,value=>{if(!mounted){lateUpdates++;return}const next=typeof value==='function'?value(slots[index].value):value;if(!Object.is(next,slots[index].value)){slots[index].value=next;dirty=true}}]},
  useRef(initial){const index=cursor++;if(!slots[index])slots[index]={current:initial};return slots[index]},
  useMemo(factory,deps){const index=cursor++;if(changed(slots[index]?.deps,deps))slots[index]={value:factory(),deps};return slots[index].value},
  useEffect(effect,deps){const index=cursor++;if(changed(slots[index]?.deps,deps))pending.push(()=>{slots[index]?.cleanup?.();slots[index]={deps,cleanup:effect()}})},
 };
 const ui=load('src/components/branches/BranchLocator.tsx',{window:surface.window},{
  react,'@/lib/website':website,'@/components/ui/Container':{Container:()=>null},
  '@/lib/google-maps':{loadGoogleMaps:()=>{calls++;return importMaps(fake.libraries)},reportGoogleMapsError:(...args)=>errors.push(args)},
 });
 function render(){cursor=0;pending=[];dirty=false;tree=ui.BranchMap();for(const node of nodes(tree))if(node.props?.ref)node.props.ref.current=element;for(const effect of pending)effect()}
 async function flush(){for(let step=0;step<16;step++){if(dirty&&mounted)render();await Promise.resolve()}}
 render();
 return{...surface,...fake,context,errors,selections,element,
  flush,get calls(){return calls},get lateUpdates(){return lateUpdates},
  button(){return nodes(tree).find(node=>node.type==='button')},
  text(){return nodes(tree).filter(node=>node.type==='p').map(node=>node.props.children).join(' ')},
  async click(){assert.ok(this.button());this.button().props.onClick();await flush()},
  async update(values){Object.assign(context,values);dirty=true;await flush()},
  setLoader(callback){importMaps=callback},
  unmount(){mounted=false;for(const slot of slots)slot?.cleanup?.()},
  replayEffects(){for(const slot of slots)if(slot&&Object.hasOwn(slot,'cleanup')){slot.cleanup?.();slot.deps=undefined;slot.cleanup=undefined}dirty=true},
 };
}

test('map stays lazy, uses core bounds for multiple branches, and keeps the selected branch centered',async()=>{
 const h=component();
 await h.update({branch:'b'});
 assert.equal(h.calls,0);
 assert.equal(h.button().props.children,'Show map');
 await h.click();
 assert.equal(h.maps.length,1);
 assert.equal(h.markers.length,2);
 assert.equal(h.bounds.length,1);
 assert.equal(h.maps[0].moves.find(move=>move[0]==='bounds')[1].length,2);
 assert.equal(h.maps[0].moves.at(-1)[0],'pan');
 assert.equal(h.maps[0].moves.at(-1)[1].lat,16);
 h.markers[0].click();
 assert.deepEqual(h.selections,['a']);
 const count=h.markers.length;
 await h.update({branch:'a'});
 assert.equal(h.markers.length,count);
 assert.equal(h.maps[0].moves.at(-1)[1].lat,15);
 h.unmount();
 assert.ok(h.markers.every(marker=>marker.map===null&&marker.removed));
 assert.equal(h.events.get('alwosabe-maps-error').size,0);
});

test('city changes clean up old markers; one branch and no verified coordinates are supported',async()=>{
 const h=component();
 await h.click();
 await h.update({city:'one'});
 assert.ok(h.markers.slice(0,2).every(marker=>marker.map===null&&marker.removed));
 assert.deepEqual(h.maps[0].moves.at(-1),['zoom',14]);
 assert.equal(h.maps[0].moves.at(-2)[0],'center');
 await h.update({city:'empty'});
 assert.ok(h.markers.every(marker=>marker.map===null&&marker.removed));
 assert.match(h.text(),/locations have not been confirmed/);
 assert.equal(h.button(),undefined);
 await h.update({city:'two',branch:'b'});
 assert.equal(h.maps.length,1);
 assert.equal(h.markers.at(-1).map,h.maps[0]);
 assert.equal(h.maps[0].moves.at(-1)[1].lat,16);
 h.unmount();
});

test('an initial city without verified coordinates never requests the SDK',async()=>{
 const h=component();
 await h.update({city:'empty'});
 assert.equal(h.calls,0);
 assert.equal(h.button(),undefined);
 assert.match(h.text(),/locations have not been confirmed/);
 h.unmount();
});

test('failed map initialization presents an Arabic retry button and succeeds without reload',async()=>{
 const h=component({locale:'ar',load:()=>Promise.reject(new TypeError('initialization failed'))});
 await h.click();
 assert.equal(h.errors[0][0],'initialize');
 assert.equal(h.button().props.children,'إعادة محاولة تحميل الخريطة');
 h.setLoader(libraries=>Promise.resolve(libraries));
 await h.click();
 assert.equal(h.maps.length,1);
 assert.equal(h.markers.length,2);
 assert.equal(h.button(),undefined);
 h.unmount();
});

test('marker programming errors release partial markers and allow retry; authorization failures also recover',async()=>{
 const h=component();
 const Original=h.libraries.markers.AdvancedMarkerElement;
 let count=0;
 h.libraries.markers.AdvancedMarkerElement=class extends Original{constructor(options){if(++count===2)throw new TypeError('marker construction failed');super(options)}};
 await h.click();
 assert.equal(h.errors[0][0],'markers');
 assert.ok(h.markers.every(marker=>marker.map===null&&marker.removed));
 assert.equal(h.button().props.children,'Retry loading map');
 h.libraries.markers.AdvancedMarkerElement=Original;
 await h.click();
 assert.equal(h.maps.length,2);
 assert.equal(h.button(),undefined);
 h.window.dispatchEvent(new Event('alwosabe-maps-error'));
 await h.flush();
 assert.ok(h.markers.every(marker=>marker.map===null&&marker.removed));
 assert.equal(h.button().props.children,'Retry loading map');
 await h.click();
 assert.equal(h.maps.length,3);
 assert.equal(h.button(),undefined);
 h.unmount();
});

test('pending SDK work cannot create maps or update state after unmount',async()=>{
 const delayed=deferred(),h=component({load:()=>delayed.promise});
 await h.click();
 h.unmount();
 delayed.resolve(h.libraries);
 await h.flush();
 assert.equal(h.maps.length,0);
 assert.equal(h.lateUpdates,0);
 assert.equal(h.events.get('alwosabe-maps-error').size,0);
});

test('authorization failure cancels pending initialization even if its SDK promise later resolves',async()=>{
 const delayed=deferred(),h=component({load:()=>delayed.promise});
 await h.click();
 h.window.dispatchEvent(new Event('alwosabe-maps-error'));
 await h.flush();
 assert.equal(h.button().props.children,'Retry loading map');
 h.setLoader(libraries=>Promise.resolve(libraries));
 await h.click();
 delayed.resolve(h.libraries);
 await h.flush();
 assert.equal(h.maps.length,1);
 assert.equal(h.markers.length,2);
 assert.equal(h.button(),undefined);
 h.unmount();
});

test('rapid city changes ignore stale marker imports and stale errors',async()=>{
 const h=component();
 await h.click();
 const delayed=deferred();
 h.setLoader(()=>delayed.promise);
 await h.update({city:'one'});
 h.setLoader(libraries=>Promise.resolve(libraries));
 await h.update({city:'two'});
 const count=h.markers.length;
 delayed.reject(new Error('stale import failed'));
 await h.flush();
 assert.equal(h.errors.length,0);
 assert.equal(h.button(),undefined);
 assert.equal(h.markers.length,count);
 assert.equal(h.markers.at(-1).position.lat,16);
 h.unmount();
});

test('effect replay cleans map DOM and leaves a single live set of markers and listeners',async()=>{
 const h=component();
 await h.click();
 h.replayEffects();
 await h.flush();
 assert.equal(h.maps.length,2);
 assert.equal(h.markers.filter(marker=>marker.map!==null).length,2);
 assert.equal(h.events.get('alwosabe-maps-error').size,1);
 assert.ok(h.element.clears>0);
 h.unmount();
 assert.ok(h.markers.every(marker=>marker.map===null&&marker.removed));
});
