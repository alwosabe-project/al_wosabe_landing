'use client';
import {createContext,useContext,useEffect,useRef,useState,useMemo,type ReactNode} from 'react';
import {ArrowUpRight, Building2, Check, ChevronDown, Clock3, LocateFixed, Mail, MapPin, MessageCircle, Navigation, Network, Phone} from 'lucide-react';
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
export function CitySelector({variant = 'tabs'}: {variant?: 'tabs' | 'list'}) {
 const {locale,directory,city,selectCity} = useLocator();
 const ar = locale === 'ar';
 return <div className={`locator-cities locator-cities--${variant}`} role="group" aria-label={ar?'اختر المدينة':'Choose a city'}>
  <button type="button" aria-pressed={!city} className="focus-ring locator-city" onClick={()=>selectCity('')}>
   <Network size={18} aria-hidden="true"/><span>{ar?'كل المدن':'All cities'}</span>
   <span className="locator-city-count">{directory.cities.length.toLocaleString(locale)}</span>
  </button>
  {directory.cities.map(c=><button key={c.id} type="button" aria-pressed={city===c.key} className="focus-ring locator-city" onClick={()=>selectCity(c.key)}>
   <MapPin size={17} aria-hidden="true"/><span>{c.name}</span>
   {city===c.key&&<Check size={15} className="locator-city-check" aria-hidden="true"/>}
  </button>)}
 </div>
}

export function BranchCard({branch,showMap=true}: {branch:PublicBranch;showMap?:boolean}) {
 const {locale,selectBranch,branch:selected} = useLocator();
 const ar = locale==='ar';
 const directions = directionsHref(branch);
 const contacts = [...branch.contacts].sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||a.sortOrder-b.sortOrder);
 const whatsapp = branch.whatsapp||contacts.find(c=>c.type==='whatsapp')?.value;
 return <article id={`${showMap?"branch-":"branch-map-"}${branch.id}`} tabIndex={-1} className={`locator-branch ${selected===branch.id?'locator-branch--selected':''}`}>
  <h4 className="locator-branch-name"><Building2 size={18} aria-hidden="true"/>{branch.name}</h4>
  {branch.address&&<p className="locator-address">{branch.address}</p>}
  {branch.workingHours&&<p className="locator-hours"><Clock3 size={15} aria-hidden="true"/>{branch.workingHours}</p>}
  <div className="locator-contact-list">
   {contacts.filter(c=>c.type==='phone').map(c=><a key={c.id} className="focus-ring locator-phone" href={contactHref(c.value)}>
    <span className="locator-phone-icon"><Phone size={16} aria-hidden="true"/></span>
    <span className="locator-phone-copy"><span>{c.label||(ar?'اتصال':'Call')}</span><bdi>{c.value}</bdi></span>
    <ArrowUpRight size={17} className="locator-link-arrow" aria-hidden="true"/>
   </a>)}
  </div>
  {(whatsapp||branch.email||directions)&&<div className="locator-actions">
   {whatsapp&&<a className="focus-ring locator-action" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp.replace(/\D/g,'').replace(/^00/,'')}`}><MessageCircle size={16} aria-hidden="true"/>{ar?'واتساب':'WhatsApp'}</a>}
   {branch.email&&<a className="focus-ring locator-action locator-email" href={`mailto:${branch.email}`}><Mail size={16} aria-hidden="true"/>{branch.email}</a>}
   {directions&&<a className="focus-ring locator-action" href={directions} target="_blank" rel="noopener noreferrer"><Navigation size={16} aria-hidden="true"/>{ar?'الاتجاهات':'Directions'}</a>}
   {directions&&showMap&&<a className="focus-ring locator-action" href={branch.locationType==="distributor"?"#distributor-map":"#branch-map"} onClick={()=>selectBranch(branch.id)}><MapPin size={16} aria-hidden="true"/>{ar?'عرض على الخريطة':'Show on map'}</a>}
  </div>}
  {!directions&&<p className="locator-caption">{ar?'الموقع قيد التحديث':'Location is being updated'}</p>}
 </article>
}

function CityContacts({numbers,hasBranches}: {numbers:string[];hasBranches:boolean}) {
 const {locale} = useLocator();
 const ar = locale==='ar';
 const visible = hasBranches?[]:numbers.slice(0,2);
 const remaining = hasBranches?numbers:numbers.slice(2);
 const phone = (number:string) => <a key={number} href={contactHref(number)} className="focus-ring locator-phone">
  <span className="locator-phone-icon"><Phone size={16} aria-hidden="true"/></span><bdi>{number}</bdi><ArrowUpRight size={16} className="locator-link-arrow" aria-hidden="true"/>
 </a>;
 return <div className="locator-legacy">
  {visible.length>0&&<div className="locator-contact-list">{visible.map(phone)}</div>}
  {remaining.length>0&&<details className="locator-more">
   <summary className="focus-ring"><span>{hasBranches?(ar?'أرقام التواصل بالمدينة':'City contact numbers'):(ar?'المزيد من أرقام التواصل':'More contact numbers')} <span className="locator-more-count">({remaining.length.toLocaleString(locale)})</span></span><ChevronDown size={16} aria-hidden="true"/></summary>
   <div className="locator-contact-list">{remaining.map(phone)}</div>
  </details>}
  {!hasBranches&&<p className="locator-caption">{ar?'تفاصيل الفروع قيد التحديث':'Branch details are being updated'}</p>}
 </div>
}

export function BranchesSection({heading}: {heading:ReactNode}) {
 const {locale,directory,city,notice} = useLocator();
 const cities = directory.cities.filter(c=>!city||c.key===city);
 const ar = locale==='ar';
 return <section id="branches" className="locator-section locator-directory">
  <Container>
   <div className="locator-section-heading">
    {heading}
    <div className="locator-nearest-panel"><span className="locator-icon"><LocateFixed size={24} aria-hidden="true"/></span><div><p>{ar?'ابدأ من موقعك':'Start with your location'}</p><NearestBranchButton/></div></div>
   </div>
   {directory.unavailable&&<div role="status" className="locator-notice">{ar?'تعذر تحميل تحديثات الفروع. أرقام التواصل التاريخية متاحة أدناه.':'Branch updates are unavailable. Historical city contact numbers remain available below.'} <button type="button" className="focus-ring font-bold text-brand-text" onClick={()=>window.location.reload()}>{ar?'إعادة المحاولة':'Retry'}</button></div>}
   {notice&&<p role="status" className="locator-notice">{notice}</p>}
   <div id="branch-map">{directory.cities.some(c=>c.branches.length>0)&&<BranchMap/>}</div>
   <div className="locator-directory-toolbar"><span className="locator-label">{ar?'دليل المدن':'City directory'}</span><CitySelector/></div>
   {!cities.length&&<p className="locator-notice">{ar?'لا توجد مدن أو فروع ظاهرة حاليًا.':'No cities or branches are currently visible.'}</p>}
   <div className="locator-directory-grid">
    {cities.map(c=><div className="locator-city-card" key={c.id}>
     <div className="locator-city-card-heading"><span className="locator-icon"><MapPin size={23} aria-hidden="true"/></span><div><h3>{c.name}</h3><span className="locator-caption">{c.branches.length>0?(ar?'الفروع وأرقام التواصل':'Branches & contact'):(ar?'تواصل معنا في المدينة':'Contact us in the city')}</span></div></div>
     {c.branches.length>0&&<div className="locator-branch-list">{c.branches.map(b=><BranchCard key={b.id} branch={b}/>)}</div>}
     {c.legacyContacts.length>0&&<CityContacts numbers={c.legacyContacts} hasBranches={c.branches.length>0}/>}
     {!c.branches.length&&!c.legacyContacts.length&&<p className="locator-caption">{ar?'بيانات التواصل قيد التحديث.':'Contact details are being updated.'}</p>}
    </div>)}
   </div>
   <p className="locator-directory-note"><Phone size={15} aria-hidden="true"/>{ar?'تواصل مباشر مع فريقنا، أينما كنت. اضغط على الرقم للاتصال.':'A direct line to our team, wherever you are. Tap any number to call.'}</p>
  </Container>
 </section>
}

export function BranchMap({distributor=false}:{distributor?:boolean}={}){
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
   const instance=new maps.Map(element,{center:{lat:15.35,lng:44.2},zoom:6,mapId:process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID!,colorScheme:'LIGHT'});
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
 return <div className="locator-map"><div className="locator-map-canvas">
  {requested&&configuration&&!map&&!error&&points.length>0&&<p role="status" className="absolute inset-x-4 top-4 z-10 rounded-lg bg-surface p-3">{ar?'جارٍ تحميل الخريطة…':'Loading map…'}</p>}
  <div ref={container} role="region" aria-label={ar?'خريطة المواقع':'Location map'} className={requested&&configuration&&!error&&points.length>0?'locator-google-map':'hidden'}/>
  {(!requested||!configuration||error||!points.length)&&<div className="locator-map-placeholder"><div className="locator-map-symbol" aria-hidden="true"><MapPin size={30}/></div><h4>{ar?'استكشف المواقع':'Explore locations'}</h4><p className="locator-map-description">{!points.length?(ar?'لم تُعتمد الإحداثيات بعد. اختر مدينة لعرض أرقام التواصل.':distributor?'Distributor locations have not been confirmed. Choose a city for contact numbers.':'Branch locations have not been confirmed. Choose a city for contact numbers.'):!configuration||error?(ar?'الخريطة غير متاحة حاليًا. يمكنك الاتصال أو فتح الاتجاهات من بطاقة الموقع.':'The map is unavailable. You can still call or open directions from a location card.'):(ar?'عند عرض الخريطة يتم الاتصال بخدمة Google Maps الخارجية. حساب المسافة يبقى على جهازك.':'Loading the map connects to Google Maps. Distance calculations stay on your device.')}</p>
   {points.length>0&&configuration&&<button type="button" className="focus-ring locator-primary-button" onClick={error?retry:()=>setRequested(true)}>{error?(ar?'إعادة محاولة تحميل الخريطة':'Retry loading map'):(ar?'عرض الخريطة':'Show map')}</button>}
  </div>}
 </div></div>
}
export function DistributionSection({heading}: {heading:ReactNode}) {
 const {locale,directory,city,branch,notice} = useLocator();
 const selected = directory.cities.flatMap(c=>c.branches).find(b=>b.id===branch);
 const selectedCity = directory.cities.find(c=>c.key===city);
 const ar = locale==='ar';
 return <section id="distribution" className="locator-section locator-distribution">
  <Container>
   <div className="locator-section-heading">
    {heading}
    <div className="locator-coverage"><span className="locator-coverage-number">{directory.cities.length.toLocaleString(locale,{minimumIntegerDigits:2})}</span><div><Network size={22} aria-hidden="true"/><span>{ar?'مدن في شبكة تواصلنا':'Cities in our network'}</span></div></div>
   </div>
   {!directory.cities.length ? <p className="locator-notice">{directory.unavailable ? (ar?'تعذر تحميل شبكة الموزعين.':'Distributor network unavailable.') : (ar?'لا توجد مواقع موزعين منشورة حالياً.':'No distributors are listed yet.')}</p> : <>
   <div className="locator-network-panel">
    <aside className="locator-network-sidebar" aria-label={ar?'مدن شبكة التوزيع':'Distribution cities'}>
     <div className="locator-sidebar-heading"><span className="locator-label">{ar?'وجهتك الأقرب':'Your nearest destination'}</span><h3>{ar?'حضورنا في اليمن':'Our presence in Yemen'}</h3><p>{ar?'اختر المدينة لاستكشاف مواقع الموزعين وطرق التواصل.':'Choose a city to explore distributor locations and contact details.'}</p></div>
     <CitySelector variant="list"/>
     <NearestBranchButton distributor/>
     {notice&&<p role="status" className="locator-notice">{notice}</p>}
    </aside>
    <div id="distributor-map" className="locator-map-panel">
     <div className="locator-map-heading"><span><MapPin size={18} aria-hidden="true"/>{selectedCity?.name||(ar?'الجمهورية اليمنية':'Republic of Yemen')}</span><span className="locator-map-tag">{ar?'دليل المواقع':'Location guide'}</span></div>
     <BranchMap distributor/>
     {selected&&<div className="locator-selected-card"><BranchCard branch={selected} showMap={false}/></div>}
    </div>
   </div>
   <div className="locator-directory-grid mt-6" id="distributor-list">
     {(selectedCity?[selectedCity]:directory.cities).map(c=><div className="locator-city-card" key={c.id}>
       <h3>{c.name} · {c.branches.length.toLocaleString(locale)}</h3>
       <div className="locator-branch-list">{c.branches.map(b=><BranchCard key={b.id} branch={b}/>)}</div>
     </div>)}
   </div></>}
  </Container>
 </section>
}

export function NearestBranchButton({distributor=false}:{distributor?:boolean}={}){
 const{locale,directory,selectBranch,setNotice}=useLocator();const[busy,setBusy]=useState(false);const alive=useRef(true);const request=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const ar=locale==='ar';
 async function locate(){const current=++request.current;setBusy(true);const result=await requestNearestBranch(directory.cities,navigator.geolocation,window.isSecureContext);if(!alive.current||current!==request.current)return;setBusy(false);
  if(result.status==='unconfirmed')setNotice(ar?'لم تُعتمد الإحداثيات بعد. اختر المدينة للتواصل.':'Locations have not been confirmed. Choose a city to contact us.');
  else if(result.status==='unavailable')setNotice(geolocationMessage(result.code,locale));
  else{selectBranch(result.match.branch.id);const distance=result.match.distance.toFixed(1);setNotice(ar?`حوالي ${distance} كم (مسافة مباشرة)${result.accuracy>1000?' — دقة الموقع تقريبية':''}`:`About ${distance} km (straight-line distance)${result.accuracy>1000?' — approximate location accuracy':''}`)}
  document.getElementById(distributor?'distribution':'branches')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <button type="button" disabled={busy} onClick={locate} className="focus-ring locator-nearest-button">{busy?(ar?'جارٍ تحديد الموقع…':'Finding your location…'):distributor?(ar?'أقرب موزع':'Nearest distributor'):(ar?'تواصل مع أقرب فرع':'Contact nearest branch')}</button>
}
