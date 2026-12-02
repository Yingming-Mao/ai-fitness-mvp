import {getChatGPTUser} from '../../chatgpt-auth';
import {connectionStatus,URL as SUPABASE_URL,KEY,rpc} from '../../../lib/fitness';
import {z} from 'zod';
import {saveConnection, deleteConnection} from '../../../db';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET() {
 const user = await getChatGPTUser();
 if (!user) return json({error:'Sign in required'},401);
 try {
  return json(await connectionStatus(user.userId));
 } catch {
  return json({error:'Training connection status is temporarily unavailable'},503);
 }
}
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'Sign in required'},401);
 if(request.headers.get('origin')!==(process.env.FITNESS_BRIDGE_ORIGIN||new URL(request.url).origin))return json({error:'Invalid origin'},403);
 try{
  if(!SUPABASE_URL||!KEY||KEY.startsWith('sb_secret_'))return json({error:'Supabase configuration unavailable'},503);
  const bearer=request.headers.get('authorization')?.replace(/^Bearer /,'');
  if(!bearer)return json({error:'Fitness login required'},401);
  const response=await fetch(`${SUPABASE_URL}/auth/v1/user`,{headers:{apikey:KEY,Authorization:`Bearer ${bearer}`},signal:AbortSignal.timeout(10000)});
  if(!response.ok)return json({error:'Fitness login expired'},401);
  const fitness=z.object({id:z.string().uuid(),email:z.string().email(),email_confirmed_at:z.string()}).parse(await response.json());
  const token=z.string().regex(/^[a-f0-9]{64}$/).parse(await rpc('issue_fitness_agent_token',{},bearer));
  const row={userId:user.userId,fitnessUserId:fitness.id,email:fitness.email,token,expiresAt:new Date(Date.now()+89*86400000).toISOString()};
  saveConnection(row);
  return json({connected:true,email:fitness.email});
 }catch{return json({error:'Connection failed. Please sign in again.'},400)}
}
export async function DELETE(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'Sign in required'},401);
 if(request.headers.get('origin')!==(process.env.FITNESS_BRIDGE_ORIGIN||new URL(request.url).origin))return json({error:'Invalid origin'},403);
 deleteConnection(user.userId);return json({connected:false});
}
