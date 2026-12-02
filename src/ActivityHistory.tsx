import {cloudKey} from './nativeProfile';
import {useEffect,useState} from 'react';
import {Bike,Footprints,Waves,Activity,Plus} from 'lucide-react';
import {ManualActivity} from './ManualActivity';
import {supabase} from './supabase';
type ActivityRecord={id:string;activity_type:string;started_at:string;duration_sec:number;distance_m:number|null;active_energy_kcal:number|null;avg_heart_rate:number|null;rpe:number|null;source:string;source_detail:string;notes:string};
const names:Record<string,string>={swimming:'游泳',running:'跑步',cycling:'骑行',walking:'步行',rowing:'划船',elliptical:'椭圆机',other:'其他运动'};
const sources:Record<string,string>={apple_health:'Apple Health',user_reported:'手动记录',other:'其他来源'};
export function ActivityHistory({user}:{user:string}){
 const [editing,setEditing]=useState(false),[revision,setRevision]=useState(0);
 const [rows,setRows]=useState<ActivityRecord[]>([]),[limit,setLimit]=useState(20),[more,setMore]=useState(false),[message,setMessage]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{
  let alive=true;const key=cloudKey(`fitness:activities:${user}`);
  try{const cache=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(cache))setRows(cache)}catch{}
  async function load(){
   if(!navigator.onLine){if(alive){setMessage('离线 · 显示本机缓存');setLoading(false)}return}
   try{const {data,error,count}=await supabase!.from('activities').select('*',{count:'exact'}).order('started_at',{ascending:false}).order('id').range(0,limit-1);
    if(!alive)return;if(error)throw error;
    setRows(data||[]);setMore((count||0)>limit);setMessage('');try{localStorage.setItem(key,JSON.stringify(data||[]))}catch{setMessage('云端记录已读取，本机缓存空间不足')}
   }catch{if(alive)setMessage('运动记录暂时无法读取，请稍后重试')}finally{if(alive)setLoading(false)}
  }
  void load();const timer=setInterval(()=>void load(),15000);window.addEventListener('online',load);window.addEventListener('focus',load);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('online',load);window.removeEventListener('focus',load)};
 },[user,limit,revision]);
 return <section className="activity-history"><header><h2>有氧运动</h2><button onClick={()=>setEditing(true)}><Plus size={16}/>补记运动</button></header>{editing&&<ManualActivity onClose={()=>setEditing(false)} onSaved={()=>{setEditing(false);setRevision(n=>n+1)}}/>}{message&&<p role="status">{message}</p>}{rows.length===0&&<p>{loading?'正在读取运动记录…':'暂无运动记录'}</p>}
 {rows.map(row=>{const Icon=row.activity_type==='swimming'?Waves:row.activity_type==='cycling'?Bike:row.activity_type==='walking'||row.activity_type==='running'?Footprints:Activity;return <article className="activity-row" key={row.id}>
  <div className="activity-heading"><Icon size={20}/><b>{names[row.activity_type]||'其他运动'}</b><time>{new Date(row.started_at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time></div>
  <div className="activity-metrics"><strong>{Math.floor(row.duration_sec/60)} 分 {row.duration_sec%60?`${row.duration_sec%60} 秒`:''}</strong>{row.distance_m!==null&&<span>{row.distance_m>=1000?`${(row.distance_m/1000).toFixed(2)} km`:`${row.distance_m} m`}</span>}{row.avg_heart_rate!==null&&<span>平均心率 {row.avg_heart_rate}</span>}{row.active_energy_kcal!==null&&<span>活动能量 {row.active_energy_kcal} kcal</span>}{row.rpe!==null&&<span>RPE {row.rpe}</span>}</div>
  <small>{sources[row.source]||row.source}{row.source_detail&&` · ${row.source_detail}`}</small>{row.notes&&<p>{row.notes}</p>}
 </article>})}{more&&<button onClick={()=>{setLoading(true);setLimit(n=>n+20)}} disabled={loading}>加载更多运动</button>}</section>;
}
