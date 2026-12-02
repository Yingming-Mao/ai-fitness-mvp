import {PLAN} from './data';
import type {WorkoutPlan} from './plans';

export const demoKey = 'ai-fitness:public-demo:v2';
export const legacyKey = 'ai-fitness:public-demo:v1';
export type DemoExercise = WorkoutPlan['exercises'][number];
export type DemoPlan = {id: string; title: string; exercises: DemoExercise[]};
export const examplePlan: DemoPlan = {
  id: 'example-plan', title: '全身力量 A', exercises: [
    {id:'chest_press', name:'器械推胸', muscle:'胸', unit:'machine_total', targetSets:2, targetReps:10, weight:20, restSec:60},
    {id:'lat_pulldown', name:'高位下拉', muscle:'背', unit:'machine_total', targetSets:2, targetReps:10, weight:25, restSec:60},
    {id:'plank', name:'平板支撑', muscle:'核心', unit:'bodyweight', trackingMode:'duration', targetSets:2, targetReps:30, weight:0, restSec:45},
  ],
};
export const catalog: DemoExercise[] = PLAN.map(ex => examplePlan.exercises.find(item => item.id === ex.id) ?? {...ex, restSec:60});
export type DemoSet = {
  exercise: string; weight: number | null; reps: number; rpe: number | null; completedAt: string;
};
export type DemoSession = {
  id: string; startedAt: string; finished: boolean; sets: DemoSet[]; plan: DemoPlan;
};
export type DemoState = {plans: DemoPlan[]; selectedId: string; sessions: DemoSession[]};

function sample(): DemoSession {
  const previous = new Date();
  previous.setDate(previous.getDate()-2);
  previous.setHours(18, 0, 0, 0);
  return {id:'example', startedAt:previous.toISOString(), finished:true, plan:examplePlan, sets:examplePlan.exercises.map(ex => ({
    exercise:ex.id, weight:ex.unit === 'bodyweight' ? null : ex.weight,
    reps:ex.targetReps, rpe:7, completedAt:previous.toISOString(),
  }))};
}

function validPlan(plan: DemoPlan) {
  return plan && typeof plan.id === 'string' && typeof plan.title === 'string' && plan.title.trim().length > 0 &&
    Array.isArray(plan.exercises) && plan.exercises.length > 0 && plan.exercises.every(ex => ex &&
      typeof ex.id === 'string' && typeof ex.name === 'string' && typeof ex.muscle === 'string' &&
      ['machine_total','per_dumbbell','bodyweight'].includes(ex.unit) &&
      Number.isInteger(ex.targetSets) && ex.targetSets > 0 && Number.isInteger(ex.targetReps) && ex.targetReps > 0 &&
      Number.isFinite(ex.weight) && Number.isFinite(ex.restSec)) &&
    new Set(plan.exercises.map(ex => ex.id)).size === plan.exercises.length;
}
function validSession(row: DemoSession) {
  return row && typeof row.id === 'string' && typeof row.finished === 'boolean' && Number.isFinite(Date.parse(row.startedAt)) &&
    validPlan(row.plan) && Array.isArray(row.sets) && row.sets.every(set => set &&
      row.plan.exercises.some(ex => ex.id === set.exercise) && Number.isFinite(set.reps) &&
      (set.weight === null || Number.isFinite(set.weight)) && (set.rpe === null || Number.isFinite(set.rpe)) &&
      Number.isFinite(Date.parse(set.completedAt)));
}
export function readDemo(): DemoState {
  const current = localStorage.getItem(demoKey);
  if (current !== null) {
    const state: DemoState = JSON.parse(current);
    if (Array.isArray(state?.plans) && state.plans.every(validPlan) && state.plans.some(p => p.id === state.selectedId) &&
        Array.isArray(state.sessions) && state.sessions.every(validSession)) return state;
    throw new Error('无法读取训练记录');
  }
  // All v1 workouts used exactly this fixed plan. Preserve it for both active and completed sessions.
  const legacy = localStorage.getItem(legacyKey);
  const rows: Omit<DemoSession, 'plan'>[] = legacy === null ? [sample()] : JSON.parse(legacy);
  if (!Array.isArray(rows)) throw new Error('无法读取体验记录');
  const sessions = rows.map(row => ({...row, plan:examplePlan}));
  if (!sessions.every(validSession)) throw new Error('无法读取体验记录');
  return {plans:[examplePlan], selectedId:examplePlan.id, sessions};
}
export function selectedPlan(state: DemoState) {
  return state.plans.find(plan => plan.id === state.selectedId)!;
}
export function timed(ex: DemoExercise) { return ex.trackingMode === 'duration' || ex.id === 'plank'; }
export function setDetail(set: DemoSet) {
  const amount = set.weight === null ? `${set.reps} 秒` : `${set.weight} kg × ${set.reps} 次`;
  return set.rpe === null ? amount : `${amount} · RPE ${set.rpe}`;
}
export function reviewText(session: DemoSession) {
  const heading = `${session.plan.title} · ${new Date(session.startedAt).toLocaleDateString('zh-CN')}`;
  const lines = session.plan.exercises.flatMap(ex => {
    const sets = session.sets.filter(set => set.exercise === ex.id);
    const target = `目标 ${ex.targetSets} 组 × ${ex.targetReps} ${timed(ex) ? '秒' : '次'}`;
    const actuals = sets.length ? sets.map((set, i) => `第 ${i+1} 组：${setDetail(set)}`) : ['本次无已记录组'];
    return [`${ex.name}（${target}）`, ...actuals];
  });
  return ['这是 AI Fitness 体验版的训练记录。', heading, ...lines, '', '请对照每个动作的目标和实际完成量。下次调整计划前，你还需要了解什么？'].join('\n');
}
