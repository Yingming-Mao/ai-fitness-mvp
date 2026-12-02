import type {WorkoutPlan} from './plans';
import {useEffect,useState} from 'react';
import {Copy,Plus,Pencil} from 'lucide-react';
import {PlanEditor} from './PlanEditor';
import {supabase} from './supabase';
export function PlanPicker({plans,selected,onSelect,user,onSaved}:{plans:WorkoutPlan[];selected:WorkoutPlan|null;onSelect:(p:WorkoutPlan)=>void;user:string;onSaved:(p:WorkoutPlan)=>void}){
 const [editor,setEditor]=useState<{plan:WorkoutPlan|null;copy:boolean}|null>(null),[used,setUsed]=useState<boolean|null>(null);
 useEffect(()=>{let alive=true;setUsed(null);if(selected)void supabase!.from('workout_sessions').select('id').eq('plan_id',selected.id).limit(1).then(({data,error})=>{if(alive&&!error)setUsed(!!data?.length)});return()=>{alive=false}},[selected?.id,selected?.revision]);
 return <section className="plan-picker">
  <h2>训练计划</h2>
  <div className="plan-actions"><button onClick={()=>setEditor({plan:null,copy:false})}><Plus size={17}/>新建计划</button>{selected&&<><button disabled={used!==false} title={used?'已执行的计划请复制后调整':'编辑计划'} onClick={()=>setEditor({plan:structuredClone(selected),copy:false})}><Pencil size={17}/>编辑</button><button onClick={()=>setEditor({plan:structuredClone(selected),copy:true})}><Copy size={17}/>复制计划</button></>}</div>
  {selected&&used&&<p>已执行的计划保留原目标，可复制后安排下一次训练。</p>}
  {plans.length===0?<p>暂无已发布计划</p>:<><select aria-label="训练计划" value={selected?.id||''} onChange={e=>onSelect(plans.find(p=>p.id===e.target.value)!)}><option value="" disabled>选择计划</option>{plans.map(p=><option key={p.id} value={p.id}>{p.scheduled_on} · {p.title}</option>)}</select>{selected&&<><p>{selected.notes}</p>{selected.exercises.map(e=><div className="history" key={e.id}><b>{e.name}</b><span>{e.targetSets} 组 × {e.targetReps}{(e.trackingMode==='duration'||e.id==='plank')?'秒':'次'} · {e.weight} kg<br/>休息 {e.restSec} 秒 {e.notes}</span></div>)}</>}</>}
  {editor&&<PlanEditor user={user} plan={editor.plan} copy={editor.copy} onClose={()=>setEditor(null)} onSaved={p=>{setEditor(null);onSaved(p)}}/>}
 </section>
}
