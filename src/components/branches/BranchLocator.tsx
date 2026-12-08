'use client';
import {createContext,useContext,useEffect,useRef,useState,useMemo,type ReactNode} from 'react';
import type {Locale} from '@/lib/locales';
import {contactHref,directionsHref,geolocationMessage,locatedBranches,requestNearestBranch,type BranchDirectory,type PublicBranch} from '@/lib/website';
import {loadGoogleMaps,reportGoogleMapsError,type GoogleMap,type GoogleMarker,type MapsListener} from '@/lib/google-maps';
import {Container} from '@/components/ui/Container';
import {cityHref} from '@/lib/website';
type LocatorState={locale:Locale;directory:BranchDirectory;city:string;branch:string;selectCity:(key:string)=>void;selectBranch:(id:string)=>void;notice:string;setNotice:(text:string)=>void};
const LocatorContext=createContext<LocatorState|null>(null);
function useLocator(){const value=useContext(LocatorContext);if(!value)throw new Error('Branch locator unavailable');return value}
export function CityLink({locale,cityKey,children,className}:{locale:Locale;cityKey:string;children:ReactNode;className?:string}){const locator=useContext(LocatorContext);return <a href={cityHref(locale,cityKey)} className={className} onClick={event=>{if(locator&&locator.locale===locale&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();locator.selectCity(cityKey);document.getElementById('branches')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}}}>{children}</a>}
export function BranchLocatorProvider({locale,directory,initialCity='',children}:{locale:Locale;directory:BranchDirectory;initialCity?:string;children:ReactNode}){const[city,setCity]=useState(()=>directory.cities.some(c=>c.key===initialCity)?initialCity:'');const[branch,setBranch]=useState('');const[notice,setNotice]=useState('');return <LocatorContext.Provider value={{locale,directory,city,branch,notice,setNotice,selectCity:key=>{setCity(key);setBranch('')},selectBranch:id=>{const selected=directory.cities.find(c=>c.branches.some(b=>b.id===id));if(selected){setCity(selected.key);setBranch(id)}}}}>{children}</LocatorContext.Provider>}
export function CitySelector(){const{locale,directory,city,selectCity}=useLocator();return <div className="my-6 flex flex-wrap gap-2" role="group" aria-label={locale==='ar'?'اختر المدينة':'Choose a city'}><button type="button" aria-pressed={!city} className="focus-ring rounded-lg border border-outline bg-surface px-4 py-2 text-sm font-bold aria-pressed:border-brand aria-pressed:bg-surface-brand" onClick={()=>selectCity('')}>{locale==='ar'?'كل المدن':'All cities'}</button>{directory.cities.map(c=><button key={c.id} type="button" aria-pressed={city===c.key} className="focus-ring rounded-lg border border-outline bg-surface px-4 py-2 text-sm font-bold aria-pressed:border-brand aria-pressed:bg-surface-brand" onClick={()=>selectCity(c.key)}>{c.name} <span className="text-content-muted">({c.branches.length})</span></button>)}</div>}
export function BranchCard({branch,showMap=true}:{branch:PublicBranch;showMap?:boolean}){const{locale,selectBranch,branch:selected}=useLocator();const ar=locale==='ar';const directions=directionsHref(branch);const contacts=[...branch.contacts].sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||a.sortOrder-b.sortOrder);const whatsapp=branch.whatsapp||contacts.find(c=>c.type==='whatsapp')?.value;return <article id={`${showMap?"branch-":"branch-map-"}${branch.id}`} tabIndex={-1} className={`scroll-mt-28 rounded-2xl border bg-surface p-6 ${selected===branch.id?'border-brand ring-2 ring-brand/20':'border-outline'}`}><h3 className="text-xl font-bold">{branch.name}</h3><p className="mt-2 leading-7 text-content-muted">{branch.address}</p>{branch.workingHours&&<p className="mt-2 text-sm">{branch.workingHours}</p>}<div className="mt-4 flex flex-wrap gap-3">{contacts.filter(c=>c.type==='phone').map(c=><a key={c.id} className="focus-ring rounded-lg border border-outline px-3 py-2 font-bold text-brand-text" href={contactHref(c.value)}><span>{c.label|| (ar?'اتصال':'Call')}: </span><bdi>{c.value}</bdi></a>)}{whatsapp&&<a className="focus-ring rounded-lg border border-outline px-3 py-2" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp.replace(/\D/g,'').replace(/^00/,'')}`}>WhatsApp</a>}{branch.email&&<a className="focus-ring break-all rounded-lg px-3 py-2" href={`mailto:${branch.email}`}>{branch.email}</a>}{directions&&<a className="focus-ring rounded-lg px-3 py-2 font-bold text-brand-text" href={directions} target="_blank" rel="noopener noreferrer">{ar?'الاتجاهات':'Directions'}</a>}{directions&&showMap&&<a className="focus-ring rounded-lg px-3 py-2 font-bold" href="#distribution" onClick={()=>selectBranch(branch.id)}>{ar?'عرض على الخريطة':'Show on map'}</a>}</div>{!directions&&<p className="mt-3 text-sm text-content-muted">{ar?'الموقع قيد التحديث':'Location is being updated'}</p>}</article>}
export function BranchesSection({heading}:{heading:ReactNode}){const{locale,directory,city,notice}=useLocator();const cities=directory.cities.filter(c=>!city||c.key===city);const ar=locale==='ar';return <section id="branches" className="scroll-mt-24 bg-page py-20 sm:py-28"><Container>{heading}{directory.unavailable&&<div role="status" className="mt-5 rounded-xl border border-outline bg-surface p-4">{ar?'تعذر تحميل تحديثات الفروع. أرقام التواصل التاريخية متاحة أدناه.':'Branch updates are unavailable. Historical city contact numbers remain available below.'} <button type="button" className="focus-ring font-bold text-brand-text" onClick={()=>window.location.reload()}>{ar?'إعادة المحاولة':'Retry'}</button></div>}{notice&&<p role="status" className="mt-4 rounded-xl bg-surface-brand p-4">{notice}</p>}<CitySelector/>{!cities.length&&<p>{ar?'لا توجد مدن أو فروع ظاهرة حاليًا.':'No cities or branches are currently visible.'}</p>}<div className="space-y-8">{cities.map(c=><div key={c.id}><h3 className="mb-4 text-2xl font-bold">{c.name}</h3>{c.branches.length>0&&<div className="grid gap-4 md:grid-cols-2">{c.branches.map(b=><BranchCard key={b.id} branch={b}/>)}</div>}{c.legacyContacts.length>0&&<div className="mt-4 rounded-2xl border border-outline bg-surface p-5"><p className="mb-3 text-sm text-content-muted">{ar?'أرقام التواصل بالمدينة — تفاصيل الفروع قيد التحديث':'City contact numbers — branch details are being updated'}</p><div className="flex flex-wrap gap-3">{c.legacyContacts.map(number=><a key={number} href={contactHref(number)} className="focus-ring rounded-lg border border-outline px-4 py-3 font-bold text-brand-text"><bdi>{number}</bdi></a>)}</div></div>}{!c.branches.length&&!c.legacyContacts.length&&<p className="text-content-muted">{ar?'بيانات التواصل قيد التحديث.':'Contact details are being updated.'}</p>}</div>)}</div></Container></section>}
export function BranchMap(){
 const{locale,directory,city,branch,selectBranch}=useLocator();
 const[requested,setRequested]=useState(false);
 const[error,setError]=useState(false);
 const[attempt,setAttempt]=useState(0);
 const[map,setMap]=useState<GoogleMap|null>(null);
 const container=useRef<HTMLDivElement>(null);
 const selectedCallback=useRef(selectBranch);
 const selectedBranch=useRef(branch);
 useEffect(()=>{selectedCallback.current=selectBranch;selectedBranch.current=branch},[selectBranch,branch]);
 const points=useMemo(()=>locatedBranches(directory.cities).filter(b=>!city||b.cityKey===city),[directory,city]);
 const configuration=Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY&&process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID);
 useEffect(()=>{
  if(!requested||!configuration||!container.current)return;
  let active=true;
  const element=container.current;
  const fail=(reason:unknown,stage:'initialize'|'authorization'='initialize')=>{
   if(!active)return;
   active=false;
   reportGoogleMapsError(stage,reason);
   setError(true);
   setMap(null);
  };
  const authorizationFailure=()=>fail(new Error('Maps authorization unavailable'),'authorization');
  window.addEventListener('alwosabe-maps-error',authorizationFailure);
  loadGoogleMaps().then(({maps})=>{
   if(!active)return;
   const instance=new maps.Map(element,{center:{lat:15.35,lng:44.2},zoom:6,mapId:process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID!});
   setMap(instance);
  }).catch(fail);
  return()=>{
   active=false;
   window.removeEventListener('alwosabe-maps-error',authorizationFailure);
   element.replaceChildren();
  };
 },[requested,configuration,attempt]);
 useEffect(()=>{
  if(!map||!points.length)return;
  let active=true;
  const markers:GoogleMarker[]=[];
  const listeners:MapsListener[]=[];
  const clear=()=>{
   listeners.splice(0).forEach(listener=>listener.remove());
   markers.splice(0).forEach(marker=>{marker.map=null});
  };
  loadGoogleMaps().then(({core,markers:library})=>{
   if(!active)return;
   const bounds=new core.LatLngBounds();
   for(const b of points){
    const position={lat:b.latitude!,lng:b.longitude!};
    const marker=new library.AdvancedMarkerElement({map,position,title:b.name});
    markers.push(marker);
    listeners.push(marker.addListener('click',()=>selectedCallback.current(b.id)));
    bounds.extend(position);
   }
   if(points.length===1){
    map.setCenter({lat:points[0].latitude!,lng:points[0].longitude!});
    map.setZoom(14);
   }else map.fitBounds(bounds,48);
   // Apply the latest selection after async marker creation and viewport fitting.
   const selected=points.find(point=>point.id===selectedBranch.current);
   if(selected)map.panTo({lat:selected.latitude!,lng:selected.longitude!});
  }).catch((reason:unknown)=>{
   if(!active)return;
   clear();
   reportGoogleMapsError('markers',reason);
   setError(true);
   setMap(null);
  });
  return()=>{active=false;clear()};
 },[map,points]);
 useEffect(()=>{
  const selected=points.find(point=>point.id===branch);
  if(selected&&map)map.panTo({lat:selected.latitude!,lng:selected.longitude!});
 },[branch,points,map]);
 const retry=()=>{setError(false);setMap(null);setAttempt(value=>value+1)};
 const ar=locale==='ar';
 return <div className="overflow-hidden rounded-2xl border border-outline bg-surface"><div className="relative flex min-h-[360px] flex-col items-center justify-center text-center sm:min-h-[440px]">
  {requested&&configuration&&!map&&!error&&points.length>0&&<p role="status" className="absolute inset-x-4 top-4 z-10 rounded-lg bg-surface p-3">{ar?'جارٍ تحميل الخريطة…':'Loading map…'}</p>}
  <div ref={container} role="region" aria-label={ar?'خريطة الفروع':'Branch map'} className={requested&&configuration&&!error&&points.length>0?'h-[360px] w-full sm:h-[440px]':'hidden'}/>
  {(!requested||!configuration||error||!points.length)&&<div className="max-w-xl p-8"><p className="mb-4 leading-8 text-content-muted">{!points.length?(ar?'لم تُعتمد مواقع الفروع بعد. اختر مدينة لعرض أرقام التواصل.':'Branch locations have not been confirmed. Choose a city for contact numbers.'):!configuration||error?(ar?'الخريطة غير متاحة حاليًا. يمكنك الاتصال أو فتح الاتجاهات من بطاقة الفرع.':'The map is unavailable. You can still call or open directions from a branch card.'):(ar?'عند عرض الخريطة يتم الاتصال بخدمة Google Maps الخارجية. حساب أقرب فرع يبقى على جهازك.':'Loading the map connects to Google Maps. Nearest branch calculations stay on your device.')}</p>
   {points.length>0&&configuration&&<button type="button" className="focus-ring rounded-xl bg-brand px-6 py-3 font-bold text-ink-950" onClick={error?retry:()=>setRequested(true)}>{error?(ar?'إعادة محاولة تحميل الخريطة':'Retry loading map'):(ar?'عرض الخريطة':'Show map')}</button>}
  </div>}
 </div></div>
}
export function DistributionSection({heading}:{heading:ReactNode}){const{locale,directory,city,branch}=useLocator();const selected=directory.cities.flatMap(c=>c.branches).find(b=>b.id===branch);const ar=locale==='ar';return <section id="distribution" className="scroll-mt-24 bg-page py-20 sm:py-28"><Container>{heading}<CitySelector/><BranchMap/>{selected&&<div className="mt-5"><BranchCard branch={selected} showMap={false}/></div>}<a href="#branches" className="focus-ring mt-5 inline-flex rounded-lg px-3 py-2 font-bold text-brand-text">{city?(ar?'استعراض فروع المدينة':'Browse city branches'):(ar?'استعراض الفروع':'Browse branches')}</a></Container></section>}
export function NearestBranchButton(){
 const{locale,directory,selectBranch,setNotice}=useLocator();const[busy,setBusy]=useState(false);const alive=useRef(true);const request=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const ar=locale==='ar';
 async function locate(){const current=++request.current;setBusy(true);const result=await requestNearestBranch(directory.cities,navigator.geolocation,window.isSecureContext);if(!alive.current||current!==request.current)return;setBusy(false);
  if(result.status==='unconfirmed')setNotice(ar?'لم تُعتمد مواقع الفروع بعد. اختر المدينة للتواصل.':'Branch locations have not been confirmed. Choose a city to contact us.');
  else if(result.status==='unavailable')setNotice(geolocationMessage(result.code,locale));
  else{selectBranch(result.match.branch.id);const distance=result.match.distance.toFixed(1);setNotice(ar?`حوالي ${distance} كم (مسافة مباشرة)${result.accuracy>1000?' — دقة الموقع تقريبية':''}`:`About ${distance} km (straight-line distance)${result.accuracy>1000?' — approximate location accuracy':''}`)}
  document.getElementById('branches')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <button type="button" disabled={busy} onClick={locate} className="focus-ring inline-flex min-h-12 items-center justify-center rounded-lg border border-outline bg-surface-alt px-6 py-3 font-bold disabled:opacity-60">{busy?(ar?'جارٍ تحديد الموقع…':'Finding your location…'):(ar?'تواصل مع أقرب فرع':'Contact nearest branch')}</button>
}
