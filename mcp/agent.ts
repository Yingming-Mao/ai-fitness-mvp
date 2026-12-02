import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
const exercise=z.object({id:z.string().min(1),name:z.string().min(1).max(100),muscle:z.string().max(100),unit:z.enum(['machine_total','per_dumbbell','bodyweight']),trackingMode:z.enum(['reps','duration']).optional(),targetSets:z.number().int().min(1).max(30),targetReps:z.number().int().min(1).max(1000),weight:z.number().min(0).max(99999),restSec:z.number().int().min(0).max(1800),notes:z.string().max(1000).optional()});
const plan=z.object({title:z.string().min(1).max(120),scheduled_on:z.iso.date(),notes:z.string().max(4000).default(''),exercises:z.array(exercise).min(1).max(20)});
export const tools={
 list_exercises:{description:'Read allowed exercise IDs and units before making a plan.',schema:z.object({})},
 list_plans:{description:'Read up to 100 plans for the connected account.',schema:z.object({})},
 get_training_history:{description:'Read last 100 training sessions with immutable plan snapshots and actual sets. Unrecorded sets are not confirmed completed.',schema:z.object({})},
 create_workout_plan:{description:'Create a draft training plan. Use exercise IDs from list_exercises. Requires publish_workout_plan to appear on phone.',schema:plan},
 update_workout_plan:{description:'Replace an unused draft; published or executed plans must be replaced with a new plan.',schema:plan.extend({id:z.uuid()})},
 publish_workout_plan:{description:'Publish a plan to the phone. Only publish when user requested writing or publishing a plan.',schema:z.object({id:z.uuid()})},
 archive_workout_plan:{description:'Remove a plan from phone selection without deleting execution history.',schema:z.object({id:z.uuid()})},
};
export async function callAgent(action:string,payload:unknown){
 const tool=tools[action as keyof typeof tools];if(!tool)throw new Error('Unknown fitness tool');
 const token=process.env.FITNESS_AGENT_TOKEN;
 if(!token)throw new Error('Missing FITNESS_AGENT_TOKEN. Generate a connection code in the phone app and store it in .env.agent.local.');
 const url=process.env.VITE_SUPABASE_URL;
 const key=process.env.VITE_SUPABASE_ANON_KEY;
 if(!url||!key)throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.');
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.rpc('fitness_agent',{p_token:token,p_action:action,p_payload:tool.schema.parse(payload)});
 if(error)throw new Error(error.message);return data;
}
