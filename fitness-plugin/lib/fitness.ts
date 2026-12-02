import {findConnection} from '../db';
import {recordSchemas} from './records';

export const URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'');
export const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

class TrainingConnectionRevoked extends Error {}

export async function rpc(name: string, payload: unknown, bearer?: string) {
  if (!URL || !KEY || KEY.startsWith('sb_secret_')) throw new Error('Configure the Supabase URL and publishable key.');
  const response = await fetch(`${URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {apikey: KEY, 'Content-Type': 'application/json', ...(bearer ? {Authorization: `Bearer ${bearer}`} : {})},
    body: JSON.stringify(payload), signal: AbortSignal.timeout(20000), cache: 'no-store'
  });
  if (response.status >= 500) {
    throw new Error('The training data service is unavailable. Check the Supabase project status and configured URL.');
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (error?.message === 'Connection expired or revoked') {
      throw new TrainingConnectionRevoked('The training connection expired or was replaced. Reconnect on the bridge.');
    }
    throw new Error('Fitness request rejected. Check authorization and plan fields.');
  }
  return response.json();
}

export async function connectionStatus(userId: string) {
  const row = findConnection(userId);
  if (!row || Date.parse(row.expiresAt) <= Date.now()) return { connected: false };
  // The phone can rotate or revoke the shared token independently of this database.
  try {
    await rpc('fitness_agent', {p_token: row.token, p_action: 'list_exercises', p_payload: {}});
  } catch (error) {
    if (error instanceof TrainingConnectionRevoked) return { connected: false };
    throw error;
  }
  return {connected: true, email: row.email, expiresAt: row.expiresAt};
}

export async function callFitness(userId: string, name: string, args: unknown) {
  const row = findConnection(userId);
  if (!row || Date.parse(row.expiresAt) <= Date.now()) throw new Error('Connect your Fitness account on the bridge authorization page first.');
  if (name === 'create_custom_exercise') return rpc('create_personal_exercise', {p_token: row.token, p_payload: args});
  const method = Object.hasOwn(recordSchemas, name) ? 'agent_training_records'
    : name === 'import_activity_records' || name === 'list_activity_records' ? 'fitness_activities' : 'fitness_agent';
  return rpc(method, {p_token: row.token, p_action: name, p_payload: args});
}
