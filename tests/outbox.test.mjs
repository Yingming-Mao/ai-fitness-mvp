import test from 'node:test';
import assert from 'node:assert/strict';
import {KEY,outboxAppend,outboxRead,flushOutbox,readHistory,mergeSets} from '../src/data.ts';
const storage=new Map();
globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
const row={id:'set-1',client_event_id:'event-1',user_id:'alice',session_id:'session-1',exercise_id:'leg_press',set_index:1,weight_kg:26,reps:10,duration_sec:null,rpe:null,completed_at:'2026-11-07T00:00:00Z'};
test('save, failure, reload, retry and history are durable and idempotent',async()=>{
 storage.clear();outboxAppend(row);outboxAppend(row);assert.equal(outboxRead().length,1);
 await assert.rejects(flushOutbox('alice',async()=>{throw new Error('offline')}));
 assert.equal(outboxRead().length,1);assert.equal(mergeSets(readHistory('alice'),outboxRead()).length,1);
 const server=new Map();
 await assert.rejects(flushOutbox('alice',async entry=>{server.set(entry.client_event_id,entry);throw new Error('response lost')}));
 await flushOutbox('alice',async entry=>{server.set(entry.client_event_id,entry)});
 assert.equal(server.size,1);assert.equal(outboxRead().length,0);assert.equal(readHistory('alice')[0].weight_kg,26);
});
test('account isolation',async()=>{storage.clear();outboxAppend(row);await flushOutbox('bob',async()=>assert.fail('wrong account'));assert.equal(outboxRead().length,1)});
test('corrupt storage is not silently replaced',()=>{storage.set(KEY,'broken');assert.throws(()=>outboxAppend(row));assert.equal(storage.get(KEY),'broken');storage.clear()});
test('quota failure retains queue',async()=>{
 outboxAppend(row);const original=localStorage.setItem;localStorage.setItem=()=>{throw new Error('quota')};
 try{await assert.rejects(flushOutbox('alice',async()=>{}));assert.equal(outboxRead().length,1)}finally{localStorage.setItem=original;storage.clear()}
});
