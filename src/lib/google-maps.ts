export interface MapPoint {lat:number;lng:number}
export interface MapsListener {remove():void}
export interface GoogleMap {
  fitBounds(bounds:GoogleBounds,padding?:number):void;
  setCenter(point:MapPoint):void;
  setZoom(zoom:number):void;
  panTo(point:MapPoint):void;
}
export interface GoogleBounds {extend(point:MapPoint):void}
export interface GoogleMarker {map:GoogleMap|null;addListener(name:string,listener:()=>void):MapsListener}
export interface MapsLibrary {Map:new(element:HTMLElement,options:{center:MapPoint;zoom:number;mapId:string;colorScheme?:'LIGHT'})=>GoogleMap}
export interface CoreLibrary {LatLngBounds:new()=>GoogleBounds}
export interface MarkerLibrary {AdvancedMarkerElement:new(options:{map:GoogleMap;position:MapPoint;title:string})=>GoogleMarker}
interface MapsSdk {
  importLibrary(name:'maps'):Promise<MapsLibrary>;
  importLibrary(name:'core'):Promise<CoreLibrary>;
  importLibrary(name:'marker'):Promise<MarkerLibrary>;
}
interface GoogleMapsLibraries {maps:MapsLibrary;core:CoreLibrary;markers:MarkerLibrary}
declare global {
  interface Window {google?:{maps:MapsSdk};__alwosabeMapsReady?:()=>void;gm_authFailure?:()=>void}
}

export function reportGoogleMapsError(stage:'initialize'|'markers'|'authorization',reason:unknown) {
  // Keep the programming error useful without logging SDK objects, script URLs or stacks.
  let message=reason instanceof Error?`${reason.name}: ${reason.message}`:'Unknown Maps error';
  for(const secret of [process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID]) {
    if(secret)message=message.split(secret).join('[redacted]');
  }
  message=message.replace(/https?:\/\/[^\s)]+/gi,'[URL redacted]')
    .replace(/\b(key|api[_-]?key|token|secret|signature|map[_-]?id)\s*[=:]\s*[^\s&,;]+/gi,'$1=[redacted]');
  console.error(`[Google Maps: ${stage}] ${message}`);
}

let mapsPromise:Promise<GoogleMapsLibraries>|undefined;

export function loadGoogleMaps():Promise<GoogleMapsLibraries> {
  if(mapsPromise)return mapsPromise;
  const attempt=new Promise<GoogleMapsLibraries>((resolve,reject)=>{
    let settled=false;
    let importing=false;
    let script:HTMLScriptElement|undefined;
    const cleanup=(failed:boolean)=>{
      window.clearTimeout(timer);
      if(window.__alwosabeMapsReady===ready)delete window.__alwosabeMapsReady;
      if(script) {
        script.onerror=null;
        if(failed)script.remove();
      }
      if(failed&&window.gm_authFailure===authorizationFailure)delete window.gm_authFailure;
    };
    const fail=(reason:unknown)=>{
      if(settled)return;
      settled=true;
      cleanup(true);
      reject(reason);
    };
    const authorizationFailure=()=>{
      mapsPromise=undefined;
      fail(new Error('Maps authorization unavailable'));
      // Authorization can fail after the SDK promise has already resolved.
      window.dispatchEvent(new Event('alwosabe-maps-error'));
    };
    const ready=()=>{
      if(settled||importing)return;
      importing=true;
      void (async()=>{
        const sdk=window.google?.maps;
        if(!sdk)throw new Error('Maps unavailable');
        const [maps,core,markers]=await Promise.all([
          sdk.importLibrary('maps'),sdk.importLibrary('core'),sdk.importLibrary('marker'),
        ]);
        if(settled)return;
        settled=true;
        cleanup(false);
        resolve({maps,core,markers});
      })().catch(fail);
    };
    // Bound both script loading and library imports, so a stalled import is retryable too.
    const timer=window.setTimeout(()=>fail(new Error('Maps request timed out')),12000);
    window.gm_authFailure=authorizationFailure;
    if(window.google?.maps) {ready();return}
    const key=process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if(!key) {fail(new Error('Maps configuration unavailable'));return}
    window.__alwosabeMapsReady=ready;
    script=document.createElement('script');
    script.id='alwosabe-google-maps';
    script.async=true;
    script.src=`https://maps.googleapis.com/maps/api/js?${new URLSearchParams({key,v:'quarterly',loading:'async',callback:'__alwosabeMapsReady'})}`;
    script.onerror=()=>fail(new Error('Maps network unavailable'));
    document.head.appendChild(script);
  }).catch((reason:unknown)=>{
    // Do not let a rejected promise permanently poison subsequent user retries.
    if(mapsPromise===attempt)mapsPromise=undefined;
    throw reason;
  });
  mapsPromise=attempt;
  return attempt;
}
