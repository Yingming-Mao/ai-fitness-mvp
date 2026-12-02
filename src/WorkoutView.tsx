import {ArrowLeft, ArrowRight, Check, Minus, Plus} from 'lucide-react';
import type {Exercise, SetPayload} from './data';
import type {WorkoutPlan} from './plans';

type Props = {
  plan: Exercise[];
  title: string;
  index: number;
  onIndex: (index: number) => void;
  activeSet: number;
  weight: number;
  onWeight: (weight: number) => void;
  reps: number;
  onReps: (reps: number) => void;
  rpe: string;
  onRpe: (rpe: string) => void;
  completedIds: string[];
  latest?: Pick<SetPayload, 'weight_kg' | 'reps' | 'completed_at'>;
  prescription?: WorkoutPlan['exercises'][number];
  busy?: boolean;
  onSave: () => void;
  onFinish: () => void;
  finishLabel: string;
};

function Counter({label, value, onChange, min, max, step, disabled, names}: {
  label: string; value: number; onChange: (v: number) => void;
  min: number; max: number; step: number; disabled?: boolean;
  names: [string, string, string];
}) {
  const change = (v: number) => onChange(Math.max(min, Math.min(max, step === 1 ? Math.round(v) : v)));
  return <div><label>{label}</label><div className="counter">
    <button aria-label={names[0]} onClick={() => change(value-1)} disabled={disabled}><Minus size={20}/></button>
    <input aria-label={names[1]} type="number" min={min} max={max} step={step} disabled={disabled} value={value} onChange={e => change(Number(e.target.value))}/>
    <button aria-label={names[2]} onClick={() => change(value+1)} disabled={disabled}><Plus size={20}/></button>
  </div></div>;
}

export function WorkoutView(props: Props) {
  const {plan, activeSet, latest, prescription} = props;
  const index = Math.min(props.index, plan.length-1);
  const exercise = plan[index];
  const timed = exercise.trackingMode === 'duration' || exercise.id === 'plank';
  const done = activeSet > exercise.targetSets;
  return <>
    <h2>{props.title}</h2>
    <div className="progress">{plan.map((item, i) => <button key={item.id} className={i === index ? 'here' : props.completedIds.includes(item.id) ? 'past' : ''} onClick={() => props.onIndex(i)} title={item.name} aria-label={item.name}/>)}</div>
    <section className="panel">
      <div className="upper">动作 {index+1} / {plan.length}<span>第 {Math.min(activeSet, exercise.targetSets)} / {exercise.targetSets} 组</span></div>
      <h2>{exercise.name}</h2>
      <p>{exercise.muscle} · 目标 {exercise.targetReps} {timed ? '秒' : '次'} × {exercise.targetSets} 组</p>
      {prescription && <p>{!timed && <>建议 {exercise.weight} kg · </>}休息 {prescription.restSec} 秒{prescription.notes && <><br/>{prescription.notes}</>}</p>}
      {latest && <div className="last">历史参考：{latest.weight_kg} kg × {latest.reps} 次（{new Date(latest.completed_at).toLocaleDateString('zh-CN')}）</div>}
      <div className="two">
        <Counter label={timed ? '自重' : exercise.unit === 'per_dumbbell' ? '单只哑铃 kg' : '器械显示 kg'} value={props.weight} onChange={props.onWeight} min={0} max={99999} step={0.5} disabled={timed} names={['减少重量','实际重量','增加重量']}/>
        <Counter label={timed ? '秒数' : '次数'} value={props.reps} onChange={props.onReps} min={1} max={1000} step={1} names={['减少次数','实际次数或秒数','增加次数']}/>
      </div>
      <label htmlFor="rpe">RPE（可选）</label>
      <select id="rpe" value={props.rpe} onChange={e => props.onRpe(e.target.value)}><option value="">不记录</option>{[6,7,8,9,10].map(n => <option key={n}>{n}</option>)}</select>
      <button className="primary" onClick={props.onSave} disabled={props.busy || done}><Check/>{done ? '此动作已完成' : '完成这一组'}</button>
    </section>
    <div className="nav">
      <button onClick={() => props.onIndex(index-1)} disabled={index === 0}><ArrowLeft size={16}/>上一动作</button>
      <button onClick={() => props.onIndex(index+1)} disabled={index === plan.length-1}>下一动作<ArrowRight size={16}/></button>
    </div>
    <button className="finish" disabled={props.busy} onClick={props.onFinish}>{props.finishLabel}</button>
  </>;
}
