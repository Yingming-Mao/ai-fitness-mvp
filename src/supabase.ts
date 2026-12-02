import {createClient,type SupabaseClient} from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured=!!url&&!!key;
export const supabase:SupabaseClient|null=configured?createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true}}):null;
