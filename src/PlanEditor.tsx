import {useEffect,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Plus,Save,Trash2,X} from 'lucide-react';
import {supabase} from './supabase';
import type {WorkoutPlan} from './plans';
import {CustomExercise,type Catalog} from './CustomExercise';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
export function PlanEditor({user,plan,copy,onClose,onSaved}:{user:string;plan:WorkoutPlan|null;copy:boolean;onClose:()=>void;onSaved:(plan:WorkoutPlan)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),saving=useRef(false);
 const [title,setTitle]=useState(plan?`${plan.title}${copy?'（副本）':''}`:'');
 const [date,setDate]=useState(copy?today():plan?.scheduled_on||today());
 const [notes,setNotes]=useState(plan?.notes||''),[exercises,setExercises]=useState<WorkoutPlan['exercises']>(()=>structuredClone(plan?.exercises||[]));
 const [catalog,setCatalog]=useState<Catalog[]>([]),[addId,setAddId]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 useEffect(()=>{dialog.current?.showModal();let alive=true;void supabase!.from('exercises').select('*').then(({data,error})=>{if(!alive)return;if(error)setError('动作目录读取失败，请关闭后重试');else setCatalog(data||[])});return()=>{alive=false}},[]);
 function close(){if(!busy&&(!dirty||window.confirm('放弃尚未保存的计划修改？')))onClose()}
 function patch(index:number,key:string,value:unknown){setDirty(true);setExercises(rows=>rows.map((row,i)=>i===index?{...row,[key]:value}:row))}
 function move(index:number,delta:number){setDirty(true);setExercises(rows=>{const next=[...rows];[next[index],next[index+delta]]=[next[index+delta],next[index]];return next})}
 function add(e:Catalog){setExercises(rows=>rows.some(x=>x.id===e.id)?rows:[...rows,{id:e.id,name:e.name,muscle:e.muscle,unit:e.weight_unit,trackingMode:e.tracking_mode||(e.id==='plank'?'duration':'reps'),targetSets:3,targetReps:e.tracking_mode==='duration'||e.id==='plank'?40:10,weight:0,restSec:90}]);setAddId('');setDirty(true)}
 async function save(event:React.FormEvent){event.preventDefault();if(saving.current)return;if(!navigator.onLine){setError('请联网后保存，当前编辑内容仍保留');return}if(!exercises.length){setError('请至少添加一个动作');return}
  saving.current=true;setBusy(true);setError('');
  try{const payload={title:title.trim(),scheduled_on:date,notes:notes.trim(),exercises,status:'published'};if(!payload.title)throw new Error('请输入计划名称');
   const query=plan&&!copy?supabase!.from('workout_plans').update(payload).eq('id',plan.id).eq('user_id',user).eq('revision',plan.revision||1):supabase!.from('workout_plans').insert({...payload,user_id:user});
   const {data,error}=await query.select('*').maybeSingle();if(error){if(error.message.includes('Plan already used'))throw new Error('该计划已经开始执行，请关闭编辑，使用“复制计划”调整下一次训练。');throw error}
   if(!data)throw new Error('计划已被另一端修改。请关闭编辑并刷新，核对最新版本后再修改。');onSaved(data);
  }catch(error){setError(error instanceof Error?error.message:'保存失败，请稍后重试')}finally{saving.current=false;setBusy(false)}
 }
 return <dialog ref={dialog} className="plan-dialog" onCancel={e=>{e.preventDefault();close()}} aria-labelledby="editor-title"><form onSubmit={save} onChange={()=>setDirty(true)}>
  <header><h2 id="editor-title">{copy?'复制计划':plan?'编辑计划':'新建计划'}</h2><button type="button" title="关闭编辑" aria-label="关闭编辑" disabled={busy} onClick={close}><X size={20}/></button></header>
  <fieldset disabled={busy}><label htmlFor="plan-title">计划名称</label><input id="plan-title" required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/>
  <label htmlFor="plan-date">训练日期</label><input id="plan-date" type="date" required value={date} onChange={e=>setDate(e.target.value)}/>
  <label htmlFor="plan-notes">备注</label><textarea id="plan-notes" maxLength={4000} value={notes} onChange={e=>setNotes(e.target.value)}/>
  {exercises.map((ex,i)=><section className="exercise-editor" key={ex.id}><header><h3>{i+1}. {ex.name}</h3><div className="editor-tools"><button type="button" title="上移动作" aria-label={`上移${ex.name}`} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button><button type="button" title="下移动作" aria-label={`下移${ex.name}`} disabled={i===exercises.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button><button type="button" title="移除动作" aria-label={`移除${ex.name}`} onClick={()=>{setDirty(true);setExercises(rows=>rows.filter((_,n)=>n!==i))}}><Trash2 size={16}/></button></div></header>
   <div className="target-grid">{[{key:'targetSets',label:'组数',min:1,max:30,step:1},{key:'targetReps',label:(ex.trackingMode==='duration'||ex.id==='plank')?'每组秒数':'每组次数',min:1,max:1000,step:1},{key:'weight',label:ex.unit==='per_dumbbell'?'单只哑铃 kg':'建议重量 kg',min:0,max:99999,step:0.5},{key:'restSec',label:'组间休息（秒）',min:0,max:1800,step:1}].map(field=><label key={field.key}>{field.label}<input aria-label={`${ex.name} ${field.label}`} type="number" required min={field.min} max={field.max} step={field.step} disabled={field.key==='weight'&&ex.unit==='bodyweight'} value={ex[field.key as 'weight']} onChange={e=>patch(i,field.key,e.target.value===''?'':Number(e.target.value))}/></label>)}</div>
   <label>动作备注<input aria-label={`${ex.name} 动作备注`} maxLength={1000} value={ex.notes||''} onChange={e=>patch(i,'notes',e.target.value)}/></label>
  </section>)}
  <div className="add-exercise"><select aria-label="添加动作" value={addId} onChange={e=>setAddId(e.target.value)}><option value="">选择动作</option>{catalog.filter(e=>!exercises.some(x=>x.id===e.id)).map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select><button type="button" title="添加动作" aria-label="添加所选动作" disabled={!addId} onClick={()=>{const e=catalog.find(x=>x.id===addId)!;add(e)}}><Plus size={20}/></button></div>
  <CustomExercise onCreated={e=>{setCatalog(rows=>rows.some(x=>x.id===e.id)?rows:[...rows,e]);add(e)}}/>
  </fieldset><p role="alert" className="notice">{error}</p><button className="primary" disabled={busy||!catalog.length}><Save size={18}/>{busy?'正在保存…':'保存计划'}</button>
 </form></dialog>;
}
