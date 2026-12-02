import {readFileSync} from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';
const sql=readFileSync('supabase/schema.sql','utf8');
test('RLS enforced',()=>{assert.match(sql,/alter table public\.workout_sets enable row level security/);assert.match(sql,/auth\.uid\(\)/)});
test('sets deduplicated and session ownership validated',()=>{assert.match(sql,/unique\(user_id, client_event_id\)/);assert.match(sql,/verify_set_session_owner/)});
