import {z} from 'zod';
const timestamp=z.string().datetime({offset:true});
const common={request_id:z.string().uuid(),confirmed:z.literal(true)};
const set={exercise_id:z.string().min(1).max(100),weight_kg:z.number().min(0).max(99999).nullable(),amount:z.number().int().min(1).max(1000),rpe:z.number().min(1).max(10).nullable(),completed_at:timestamp};
export const recordSchemas={
 backfill_training_sets:z.object({...common,session_id:z.string().uuid().optional(),title:z.string().min(1).max(1000).optional(),started_at:timestamp.optional(),sets:z.array(z.object(set).strict()).min(1).max(100)}).strict(),
 update_training_set:z.object({...common,...set,session_id:z.string().uuid(),id:z.string().uuid(),updated_at:timestamp}).strict(),
 delete_training_set:z.object({...common,session_id:z.string().uuid(),id:z.string().uuid()}).strict(),
 delete_training_session:z.object({...common,session_id:z.string().uuid()}).strict(),
 undo_training_deletion:z.object({...common,batch:z.string().uuid()}).strict(),
};
const commonJson={request_id:{type:'string',format:'uuid',description:'Generate once for this operation; reuse EXACT same ID and payload on retry.'},confirmed:{type:'boolean',const:true}};
const setJson={exercise_id:{type:'string'},weight_kg:{type:['number','null'],minimum:0,maximum:99999,description:'Actual displayed load; per-dumbbell uses one dumbbell, bodyweight null. Never infer from plan.'},amount:{type:'integer',minimum:1,maximum:1000,description:'Actual reps or seconds based on catalog tracking_mode.'},rpe:{type:['number','null'],minimum:1,maximum:10},completed_at:{type:'string',format:'date-time',description:'Actual time with offset. Ask when missing; do not invent per-set times.'}};
const id={type:'string',format:'uuid'};
const instructions=' Requires explicit user request/confirmation for these actual records, not just plan generation. Never fabricate execution from plan targets. Read catalog and history first. Retry with identical request_id and payload. If more than one real set shared the same reported time, repeat that reported time; do not invent individual times. Existing active/deleted sessions are rejected. ';
const definitions=[
 {name:'backfill_training_sets',description:'Record COMPLETED strength training, without creating a plan. Omit session_id to create a completed standalone session (title and started_at required); or pass a completed session_id to append missing sets. Each array item is one actual set: 26 kg x 10 x 3 means three array items, not one set with 30 reps. Batch is atomic; limit 100 sets, 30 lifetime slots per exercise/session. Read history to avoid a duplicate session across separate requests.'+instructions,properties:{...commonJson,session_id:id,title:{type:'string'},started_at:{type:'string',format:'date-time'},sets:{type:'array',minItems:1,maxItems:100,items:{type:'object',properties:setJson,required:Object.keys(setJson),additionalProperties:false}}},required:['request_id','confirmed','sets']},
 {name:'update_training_set',description:'Correct one actual set, preserving the original plan. Read history and provide exact id, session_id, exercise_id and updated_at for optimistic concurrency. Cannot change the exercise ID.'+instructions,properties:{...commonJson,...setJson,session_id:id,id,updated_at:{type:'string',format:'date-time'}},required:[...Object.keys(commonJson),...Object.keys(setJson),'session_id','id','updated_at']},
 {name:'delete_training_set',description:'Soft-delete one actual set. Return batch token for undo. Only when user explicitly requests deletion.'+instructions,properties:{...commonJson,session_id:id,id},required:['request_id','confirmed','session_id','id']},
 {name:'delete_training_session',description:'Soft-delete an entire completed session and its sets. Confirm the exact session and all-set deletion scope. Return batch token for undo.'+instructions,properties:{...commonJson,session_id:id},required:['request_id','confirmed','session_id']},
 {name:'undo_training_deletion',description:'Undo deletion using the exact batch returned by a previous delete operation. Restores only connected-account records.'+instructions,properties:{...commonJson,batch:id},required:['request_id','confirmed','batch']},
];
export const recordTools=definitions.map(({properties,required,...tool})=>({...tool,inputSchema:{type:'object',properties,required,additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:tool.name.startsWith('delete_'),idempotentHint:true,openWorldHint:false}}));
