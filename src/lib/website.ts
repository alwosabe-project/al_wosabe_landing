import type { Locale } from './locales';

export const navigationKeys = ['home','about','brands','catalog','branches','distribution','blog','completed-tenders'] as const;
export type NavigationKey = typeof navigationKeys[number];
export interface NavigationItem {key:NavigationKey;sortOrder:number;visibleInHeader:boolean;visibleInFooter:boolean}
export interface Navigation {version:1;items:NavigationItem[]}
export const defaultNavigation:Navigation = {version:1,items:navigationKeys.map((key,index)=>({key,sortOrder:index+1,visibleInHeader:key!=='completed-tenders',visibleInFooter:['about','brands','catalog','branches','blog'].includes(key)}))};
const labels:Record<NavigationKey,[string,string]>={home:['الرئيسية','Home'],about:['من نحن','About us'],brands:['العلامات التجارية','Brands'],catalog:['الكتالوج','Catalog'],branches:['الفروع','Branches'],distribution:['شبكة الموزعين','Distributor network'],blog:['المدونة','Blog'],'completed-tenders':['المناقصات المنفذة','Completed tenders']};
export function navigationLabel(key:NavigationKey,locale:Locale){return labels[key][locale==='ar'?0:1]}
export function navigationHref(key:NavigationKey,locale:Locale){return ['home','branches','distribution'].includes(key)?`/${locale}#${key}`:`/${locale}/${key==='catalog'?'products':key}`}
export function navigationActive(key:NavigationKey,locale:Locale,pathname:string,section:string){const path=pathname.replace(/\/$/,'');if(['home','branches','distribution'].includes(key))return path===`/${locale}`&&section===key;const segments=path.split('/');if(segments[1]!==locale)return false;return key==='catalog'?['products','categories'].includes(segments[2]):segments[2]===key}
export function parseNavigation(input:unknown):Navigation|null{if(!input||typeof input!=='object'||!('version'in input)||input.version!==1||!('items'in input)||!Array.isArray(input.items))return null;const items:NavigationItem[]=[];for(const item of input.items){if(!item||typeof item!=='object'||!navigationKeys.includes(item.key)||!Number.isSafeInteger(item.sortOrder)||typeof item.visibleInHeader!=='boolean'||typeof item.visibleInFooter!=='boolean')return null;items.push({key:item.key,sortOrder:item.sortOrder,visibleInHeader:item.visibleInHeader,visibleInFooter:item.visibleInFooter})}if(new Set(items.map(i=>i.key)).size!==items.length||new Set(items.map(i=>i.sortOrder)).size!==items.length||!items.some(i=>i.visibleInHeader))return null;for(const item of defaultNavigation.items)if(!items.some(i=>i.key===item.key))items.push({...item,sortOrder:Math.max(0,...items.map(i=>i.sortOrder))+1});return{version:1,items:items.sort((a,b)=>a.sortOrder-b.sortOrder).map((i,index)=>({...i,sortOrder:index+1}))}}
export interface BranchContact{id:string;type:'phone'|'whatsapp';value:string;label?:string;isPrimary:boolean;sortOrder:number}
export interface PublicBranch{locationType?:'branch'|'distributor';id:string;code:string;name:string;address:string;contacts:BranchContact[];latitude:number|null;longitude:number|null;locationVerified:boolean;whatsapp?:string|null;email?:string|null;workingHours?:string|null;mapUrl?:string|null;image?:{url:string;altAr?:string;altEn?:string}|null;sortOrder:number}
export interface PublicCity{id:string;key:string;name:string;sortOrder:number;legacyContacts:string[];branches:PublicBranch[]}
export interface BranchDirectory{cities:PublicCity[];unavailable:boolean}
export function locationDirectory(source:BranchDirectory, type:'branch'|'distributor'):BranchDirectory {
  const cities = source.cities.map(city=>({
    ...city,
    legacyContacts: type==='branch' ? city.legacyContacts : [],
    branches:city.branches.filter(site=>(site.locationType ?? 'branch')===type)
  })).filter(city=>city.branches.length || city.legacyContacts.length);
  return {cities,unavailable:source.unavailable};
}
export function validCoordinates(latitude:unknown,longitude:unknown):latitude is number{return typeof latitude==='number'&&typeof longitude==='number'&&Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180&&!(latitude===0&&longitude===0)}
export function locatedBranches(cities:PublicCity[]){return cities.flatMap(city=>city.branches.map(branch=>({...branch,cityKey:city.key}))).filter(branch=>branch.locationVerified&&validCoordinates(branch.latitude,branch.longitude))}
export function haversine(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}){const radians=(n:number)=>n*Math.PI/180;const p=Math.sin(radians(b.latitude-a.latitude)/2)**2+Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(radians(b.longitude-a.longitude)/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,p))))}
export function nearestBranch(cities:PublicCity[],position:{latitude:number;longitude:number}){return locatedBranches(cities).map(branch=>({branch,distance:haversine(position,{latitude:branch.latitude!,longitude:branch.longitude!})})).sort((a,b)=>a.distance-b.distance||a.branch.sortOrder-b.branch.sortOrder||a.branch.code.localeCompare(b.branch.code))[0]??null}
export function directionsHref(branch:PublicBranch){
 if(!branch.locationVerified||!validCoordinates(branch.latitude,branch.longitude))return null;
 if(branch.mapUrl){try{const u=new URL(branch.mapUrl);if(u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&(['www.google.com','google.com'].includes(u.hostname)&&u.pathname.startsWith('/maps/')||u.hostname==='maps.google.com'||u.hostname==='maps.app.goo.gl'||u.hostname==='goo.gl'&&u.pathname.startsWith('/maps/')))return u.href}catch{}}
 return `https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`;
}
export function contactHref(value:string){return `tel:${value.replace(/\s/g,'').replace(/^00/,'+')}`}
export function cityHref(locale:Locale,key:string){return `/${locale}?city=${encodeURIComponent(key)}#branches`}
export function catalogListingHref(path:string,query:Record<string,string|undefined>,page:number,scope?:{brand?:string;category?:string}){const params=new URLSearchParams();for(const[key,value]of Object.entries(query))if(value&&(['search','sort','brand','category'].includes(key)||key.startsWith('attr.'))&&!(key==='brand'&&scope?.brand)&&!(key==='category'&&scope?.category))params.set(key,value);params.set('page',String(page));return `${path}?${params}`}
export function geolocationMessage(code:number|undefined,locale:Locale){return locale==='ar'?(code===1?'لم يُسمح بتحديد الموقع. اختر المدينة والفرع يدويًا.':code===3?'انتهت مهلة تحديد الموقع. اختر المدينة يدويًا.':'تعذر تحديد موقعك. اختر المدينة والفرع يدويًا.'):(code===1?'Location permission was declined. Choose a city and branch.':code===3?'Location timed out. Choose a city manually.':'Your location is unavailable. Choose a city and branch.')}
export type NearestResult={status:'unconfirmed'}|{status:'unavailable';code?:number}|{status:'found';match:NonNullable<ReturnType<typeof nearestBranch>>;accuracy:number};
/** Visitor coordinates are used only in this call and never returned, persisted or sent. */
export function requestNearestBranch(cities:PublicCity[],geolocation:Pick<Geolocation,'getCurrentPosition'>|undefined,secure:boolean):Promise<NearestResult>{if(!locatedBranches(cities).length)return Promise.resolve({status:'unconfirmed'});if(!secure||!geolocation)return Promise.resolve({status:'unavailable'});return new Promise(resolve=>{try{geolocation.getCurrentPosition(position=>{const{latitude,longitude,accuracy}=position.coords;if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180){resolve({status:'unavailable'});return}const match=nearestBranch(cities,{latitude,longitude});resolve(match?{status:'found',match,accuracy}:{status:'unconfirmed'})},error=>resolve({status:'unavailable',code:error.code}),{timeout:10000,maximumAge:60000,enableHighAccuracy:false})}catch{resolve({status:'unavailable'})}})}
export function categoryCatalogHref(locale: Locale, category: string) {
  return catalogListingHref(navigationHref('catalog', locale), { category }, 1);
}
