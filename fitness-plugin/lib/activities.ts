import {z} from 'zod';
const timestamp=z.string().datetime({offset:true});
export const activitySchemas={
 import_activity_records:z.object({confirmed:z.literal(true),records:z.array(z.object({
  activity_type:z.enum(['swimming','running','cycling','walking','rowing','elliptical','other']),
  started_at:timestamp,duration_sec:z.number().int().min(1).max(604800),
  distance_m:z.number().min(0).max(1000000).nullable().optional(),
  active_energy_kcal:z.number().min(0).max(100000).nullable().optional(),
  avg_heart_rate:z.number().int().min(20).max(250).nullable().optional(),rpe:z.number().min(1).max(10).nullable().optional(),
  source:z.enum(['apple_health','user_reported','other']),source_record_id:z.string().min(1).max(200).nullable().optional(),
  source_detail:z.string().max(500).default(''),notes:z.string().max(2000).default(''),
 }).strict()).min(1).max(100)}).strict(),
 list_activity_records:z.object({from:timestamp.optional(),to:timestamp.optional(),limit:z.number().int().min(1).max(100).default(50),offset:z.number().int().min(0).default(0)}).strict(),
};
export const activityDescriptions={
 import_activity_records:'Import completed aerobic activities explicitly requested by the user. This tool DOES NOT read Health itself. Only use Apple Health source if actual Health records were supplied by an authorized source; user descriptions use user_reported. Never invent times, source IDs, distance, energy or heart rate. Exact start time with timezone and duration are required; ask if missing. Preview and obtain confirmation unless the user already explicitly requested this import. confirmed must be true. Prefer original source_record_id; otherwise dedupe by source/type/start/duration. Existing records are skipped, not overwritten. Do not import strength sessions as cardio or claim background sync.',
 list_activity_records:'Read completed swimming/running/cycling/walking and other aerobic records with provenance. Use alongside get_training_history before planning. Optional [from,to) ISO timestamps with timezone; pagination limit<=100, offset. total indicates remaining records.',
};
export const activityInputSchemas={
 import_activity_records:{type:'object',properties:{confirmed:{type:'boolean',const:true},records:{type:'array',minItems:1,maxItems:100,items:{type:'object',additionalProperties:false,required:['activity_type','started_at','duration_sec','source'],properties:{
  activity_type:{type:'string',enum:['swimming','running','cycling','walking','rowing','elliptical','other']},
  started_at:{type:'string',format:'date-time',description:'Exact start time including UTC offset; never invent midnight if only date is known.'},
  duration_sec:{type:'integer',minimum:1,maximum:604800},distance_m:{type:['number','null'],minimum:0,maximum:1000000},
  active_energy_kcal:{type:['number','null'],minimum:0,maximum:100000},avg_heart_rate:{type:['integer','null'],minimum:20,maximum:250},rpe:{type:['number','null'],minimum:1,maximum:10},
  source:{type:'string',enum:['apple_health','user_reported','other']},source_record_id:{type:['string','null'],maxLength:200},source_detail:{type:'string',maxLength:500},notes:{type:'string',maxLength:2000},
 }}}},required:['confirmed','records'],additionalProperties:false},
 list_activity_records:{type:'object',properties:{from:{type:'string',format:'date-time'},to:{type:'string',format:'date-time'},limit:{type:'integer',minimum:1,maximum:100,default:50},offset:{type:'integer',minimum:0,default:0}},additionalProperties:false},
};
