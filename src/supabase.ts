import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {cloudKey, isNative, nativeProfile} from './nativeProfile';

const url = isNative ? nativeProfile?.supabaseUrl : import.meta.env.VITE_SUPABASE_URL;
const key = isNative ? nativeProfile?.publishableKey : import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);
export const supabase: SupabaseClient | null = configured ? createClient(url, key, {
  auth:{persistSession:true, autoRefreshToken:true, ...(isNative && {storageKey:cloudKey('auth'), detectSessionInUrl:false})},
}) : null;
