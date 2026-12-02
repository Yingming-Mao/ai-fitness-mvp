import {defineConfig,loadEnv} from 'vite';
export default defineConfig(({mode})=>{
 const env={...loadEnv(mode,process.cwd(),''),...process.env};
 const key=env.VITE_SUPABASE_ANON_KEY||'';
 let role='';
 try{role=JSON.parse(Buffer.from(key.split('.')[1]||'','base64url').toString()).role}catch{}
 if(key.startsWith('sb_secret_')||role==='service_role')throw new Error('Private Supabase keys must never be included in browser builds.');
 return {base:'./'};
});
