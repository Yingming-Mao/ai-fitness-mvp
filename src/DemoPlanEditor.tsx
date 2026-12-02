import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Minus, Plus, X} from 'lucide-react';
import {catalog, examplePlan, timed, type DemoExercise, type DemoPlan} from './demo';

type Props = {
  source: DemoPlan; onClose: () => void; onSave: (plan: DemoPlan) => Promise<boolean>;
};

export function DemoPlanEditor({source, onClose, onSave}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState(source.exercises);
  const [addition, setAddition] = useState('');
  const [customName, setCustomName] = useState('');
  const [customMode, setCustomMode] = useState('reps');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const fromExample = source.id === examplePlan.id;
  useEffect(() => { dialog.current?.showModal(); }, []);

  function addExercise() {
    let exercise = catalog.find(ex => ex.id === addition);
    if (addition === 'custom') {
      const name = customName.trim();
      if (!name) { setMessage('请填写动作名称。'); return; }
      if (items.some(ex => ex.name === name)) { setMessage('计划中已经有这个动作。'); return; }
      const duration = customMode === 'duration';
      exercise = {id:crypto.randomUUID(), name, muscle:'自定义动作', unit:duration ? 'bodyweight' : 'machine_total',
        trackingMode:duration ? 'duration' : 'reps', targetReps:duration ? 30 : 10, targetSets:2, weight:0, restSec:60};
    }
    if (!exercise) return;
    setItems([...items, exercise]); setMessage(''); setAddition(''); setCustomName('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title') ?? '').trim();
    if (!title || !items.length) { setMessage('请填写计划名称，并至少保留一个动作。'); return; }
    const exercises = items.map(ex => ({...ex,
      targetSets:Number(fields.get(`${ex.id}-targetSets`)), targetReps:Number(fields.get(`${ex.id}-targetReps`)),
      weight:timed(ex) ? 0 : Number(fields.get(`${ex.id}-weight`)), restSec:Number(fields.get(`${ex.id}-restSec`)),
    }));
    setSaving(true);
    const saved = await onSave({id:fromExample ? crypto.randomUUID() : source.id, title, exercises});
    if (!saved) { setMessage('计划未保存。请检查浏览器存储，或关闭编辑后重试。'); setSaving(false); }
  }

  return <dialog ref={dialog} className="plan-dialog demo-editor" aria-labelledby="demo-editor-title"
    onCancel={event => {event.preventDefault(); if (!saving) onClose();}}>
    <form onSubmit={event => void submit(event)}>
      <header><h2 id="demo-editor-title">{fromExample ? '改成我的计划' : '编辑计划'}</h2>
        <button type="button" aria-label="关闭编辑" onClick={onClose} disabled={saving}><X size={18}/></button></header>
      <fieldset disabled={saving}>
        <label>计划名称<input name="title" maxLength={80} required defaultValue={fromExample ? '我的全身力量' : source.title}/></label>
        {items.map(ex => <section className="exercise-editor" key={ex.id}>
          <header><h3>{ex.name}</h3><button type="button" aria-label={`移除${ex.name}`} onClick={() => setItems(items.filter(item => item.id !== ex.id))}><Minus size={16}/>移除</button></header>
          <div className="target-grid">
            <Target exercise={ex} field="targetSets" label="组数" min={1} max={30}/>
            <Target exercise={ex} field="targetReps" label={timed(ex) ? '每组秒数' : '每组次数'} min={1} max={1000}/>
            {!timed(ex) && <Target exercise={ex} field="weight" label={ex.unit === 'per_dumbbell' ? '单只哑铃 kg' : '建议重量 kg'} min={0} max={99999} step={0.5}/>}
            <Target exercise={ex} field="restSec" label="休息秒数" min={0} max={1800}/>
          </div>
        </section>)}
        <div className="demo-add"><label>添加动作<select aria-label="添加动作" value={addition} onChange={e => setAddition(e.target.value)}>
          <option value="">选择动作</option>{catalog.filter(ex => !items.some(item => item.id === ex.id)).map(ex => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
          <option value="custom">自定义动作</option>
        </select></label>
        {addition === 'custom' && <><label>动作名称<input value={customName} maxLength={60} onChange={e => setCustomName(e.target.value)}/></label>
          <label>记录方式<select aria-label="记录方式" value={customMode} onChange={e => setCustomMode(e.target.value)}><option value="reps">重量和次数</option><option value="duration">时长（秒）</option></select></label></>}
        <button type="button" disabled={!addition} onClick={addExercise}><Plus size={16}/>添加到计划</button></div>
      </fieldset>
      {message && <p role="alert">{message}</p>}
      <button className="primary" disabled={saving}>保存计划</button>
    </form>
  </dialog>;
}

function Target({exercise, field, label, min, max, step = 1}: {
  exercise: DemoExercise; field: 'targetSets' | 'targetReps' | 'weight' | 'restSec'; label: string; min: number; max: number; step?: number;
}) {
  return <label>{label}<input type="number" required min={min} max={max} step={step} name={`${exercise.id}-${field}`}
    aria-label={`${exercise.name} ${label}`} defaultValue={exercise[field]}/></label>;
}
