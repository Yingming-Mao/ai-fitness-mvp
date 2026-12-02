import {ExternalLink,Settings} from 'lucide-react';

export function AccountSettings(){
 const bridgeUrl=import.meta.env.VITE_FITNESS_BRIDGE_URL;
 return <details className="account-settings">
  <summary><Settings size={16} aria-hidden="true"/>账号设置</summary>
  {bridgeUrl&&<a href={bridgeUrl} target="_blank" rel="noopener noreferrer">ChatGPT 授权管理<ExternalLink size={15} aria-hidden="true"/></a>}
  <a href="/update.html">检查应用更新</a>
 </details>;
}
