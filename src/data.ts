import {cloudKey} from './nativeProfile';
export type Exercise={id:string,name:string,muscle:string,unit:'machine_total'|'per_dumbbell'|'bodyweight',trackingMode?:'reps'|'duration',targetSets:number,targetReps:number,weight:number};
export const PLAN:Exercise[]=[
{id:'leg_press',name:'腿举机',muscle:'腿/臀',unit:'machine_total',targetSets:3,targetReps:10,weight:0},
{id:'chest_press',name:'器械推胸',muscle:'胸',unit:'machine_total',targetSets:3,targetReps:10,weight:0},
{id:'lat_pulldown',name:'高位下拉',muscle:'背',unit:'machine_total',targetSets:3,targetReps:10,weight:0},
{id:'db_rdl',name:'哑铃罗马尼亚硬拉',muscle:'臀/大腿后侧',unit:'per_dumbbell',targetSets:2,targetReps:10,weight:0},
{id:'shoulder_press',name:'器械推肩',muscle:'肩',unit:'machine_total',targetSets:2,targetReps:10,weight:26},
{id:'plank',name:'平板支撑',muscle:'核心',unit:'bodyweight',targetSets:3,targetReps:40,weight:0}];
export type SetPayload={id:string,client_event_id:string,user_id:string,session_id:string,exercise_id:string,set_index:number,weight_kg:number|null,reps:number|null,duration_sec:number|null,rpe:number|null,completed_at:string};
export const KEY=cloudKey('fitness:queue:v1');
export function outboxRead():SetPayload[]{const rows=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(rows))throw new Error('本地训练队列损坏，请勿清除网站数据');return rows}
export function outboxAppend(x:SetPayload){const q=outboxRead();if(!q.some(a=>a.client_event_id===x.client_event_id))q.push(x);localStorage.setItem(KEY,JSON.stringify(q))}
export function outboxRemove(id:string){localStorage.setItem(KEY,JSON.stringify(outboxRead().filter(a=>a.client_event_id!==id)))}
export function mergeSets(remote:SetPayload[],local:SetPayload[]):SetPayload[]{return [...remote,...local.filter(q=>!remote.some(d=>d.client_event_id===q.client_event_id))].sort((a,b)=>b.completed_at.localeCompare(a.completed_at))}
export function readHistory(user:string):SetPayload[]{return JSON.parse(localStorage.getItem(cloudKey(`fitness:history:${user}`))||'[]')}
export function writeHistory(user:string,rows:SetPayload[]){localStorage.setItem(cloudKey(`fitness:history:${user}`),JSON.stringify(rows))}

// Persist the acknowledged row before removing it from the durable outbox.
export async function flushOutbox(user:string,send:(row:SetPayload)=>Promise<void>){
 for(const row of outboxRead().filter(q=>q.user_id===user)){
  await send(row);
  writeHistory(user,mergeSets(readHistory(user),[row]));
  outboxRemove(row.client_event_id);
 }
}
