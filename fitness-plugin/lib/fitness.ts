import {findConnection} from '../db';
import {recordSchemas} from './records';
export const URL=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'');
export const KEY=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export async function rpc(name:string,payload:unknown,bearer?:string){
 if(!URL||!KEY||KEY.startsWith('sb_secret_'))throw new Error('Configure the Supabase URL and publishable key.');
 const response=await fetch(`${URL}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(bearer?{Authorization:`Bearer ${bearer}`}:{})},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
 const result=await response.json();
 if(!response.ok)throw new Error('Fitness request rejected. Check authorization and plan fields.');
 return result;
}
export const connection=findConnection;
export async function callFitness(userId:string,name:string,args:unknown){
 const c=await connection(userId);
 if(!c||Date.parse(c.expiresAt)<Date.now())throw new Error('Connect your Fitness account on the bridge authorization page first.');
 if(name==='create_custom_exercise')return rpc('create_personal_exercise',{p_token:c.token,p_payload:args});
 if(Object.hasOwn(recordSchemas,name))return rpc('agent_training_records',{p_token:c.token,p_action:name,p_payload:args});
 return rpc(name==='import_activity_records'||name==='list_activity_records'?'fitness_activities':'fitness_agent',{p_token:c.token,p_action:name,p_payload:args});
}
