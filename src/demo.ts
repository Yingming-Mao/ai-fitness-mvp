import type {WorkoutPlan} from './plans';

export const demoKey = 'ai-fitness:public-demo:v1';
export const exercises: WorkoutPlan['exercises'] = [
  {id:'chest_press', name:'器械推胸', muscle:'胸', unit:'machine_total', targetSets:2, targetReps:10, weight:20, restSec:60},
  {id:'lat_pulldown', name:'高位下拉', muscle:'背', unit:'machine_total', targetSets:2, targetReps:10, weight:25, restSec:60},
  {id:'plank', name:'平板支撑', muscle:'核心', unit:'bodyweight', trackingMode:'duration', targetSets:2, targetReps:30, weight:0, restSec:45},
];
export const planTitle = '全身力量 A';

export type DemoSet = {
  exercise: string; weight: number | null; reps: number; rpe: number | null; completedAt: string;
};
export type DemoSession = {
  id: string; startedAt: string; finished: boolean; sets: DemoSet[];
};

function sample(): DemoSession {
  const previous = new Date();
  previous.setDate(previous.getDate()-2);
  previous.setHours(18, 0, 0, 0);
  return {id:'example', startedAt:previous.toISOString(), finished:true, sets:exercises.map(ex => ({
    exercise:ex.id, weight:ex.unit === 'bodyweight' ? null : ex.weight,
    reps:ex.targetReps, rpe:7, completedAt:previous.toISOString(),
  }))};
}

export function readDemo(): DemoSession[] {
  const stored = localStorage.getItem(demoKey);
  if (stored === null) return [sample()];
  const rows = JSON.parse(stored) as DemoSession[];
  if (!Array.isArray(rows) || !rows.every(row => row && typeof row.id === 'string' &&
      typeof row.finished === 'boolean' && Number.isFinite(Date.parse(row.startedAt)) &&
      Array.isArray(row.sets) && row.sets.every(set => set && exercises.some(ex => ex.id === set.exercise) &&
        Number.isFinite(set.reps) && (set.weight === null || Number.isFinite(set.weight)) &&
        (set.rpe === null || Number.isFinite(set.rpe)) && Number.isFinite(Date.parse(set.completedAt))))) {
    throw new Error('无法读取体验记录');
  }
  return rows;
}

export function setDetail(set: DemoSet) {
  const amount = set.weight === null ? `${set.reps} 秒` : `${set.weight} kg × ${set.reps} 次`;
  return set.rpe === null ? amount : `${amount} · RPE ${set.rpe}`;
}

export function reviewText(session: DemoSession) {
  const heading = `${planTitle} · ${new Date(session.startedAt).toLocaleDateString('zh-CN')}`;
  const lines = exercises.flatMap(ex => {
    const sets = session.sets.filter(set => set.exercise === ex.id);
    if (!sets.length) return [];
    const target = `目标 ${ex.targetSets} 组 × ${ex.targetReps} ${ex.unit === 'bodyweight' ? '秒' : '次'}`;
    return [`${ex.name}（${target}）`, ...sets.map((set, i) => `第 ${i+1} 组：${setDetail(set)}`)];
  });
  return ['这是 AI Fitness 体验版的训练记录。', heading, ...lines, '', '请对照每个动作的目标和实际完成量。下次调整计划前，你还需要了解什么？'].join('\n');
}
