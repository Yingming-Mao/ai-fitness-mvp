import {isNative} from './nativeProfile';
import {useEffect,useState} from 'react';
import {RefreshCw} from 'lucide-react';
export function AppUpdate(){
 const [available,setAvailable]=useState(false);
 useEffect(()=>{
  if(isNative || !('serviceWorker' in navigator))return;
  let alive=true;let registration:ServiceWorkerRegistration|undefined;
  const wasControlled=!!navigator.serviceWorker.controller;
  const changed=()=>{if(alive&&wasControlled)setAvailable(true)};
  navigator.serviceWorker.addEventListener('controllerchange',changed);
  void navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{registration=r;if(r.waiting)setAvailable(true);r.addEventListener('updatefound',()=>{const worker=r.installing;worker?.addEventListener('statechange',()=>{if(alive&&worker.state==='installed'&&navigator.serviceWorker.controller)setAvailable(true)})});return r.update()}).catch(()=>{});
  const update=()=>{if(document.visibilityState==='visible')void registration?.update().catch(()=>{})};
  document.addEventListener('visibilitychange',update);
  return()=>{alive=false;navigator.serviceWorker.removeEventListener('controllerchange',changed);document.removeEventListener('visibilitychange',update)};
 },[]);
 if(!available)return null;
 return <aside className="update-banner" role="status"><span>新版本已就绪</span><a href={new URLSearchParams(location.search).get('demo') === '1' ? './update.html?demo=1' : './update.html'}><RefreshCw size={16}/>更新应用</a></aside>;
}
