import {isNative, openNativeMode} from './nativeProfile';
import {useEffect, useState} from 'react';
import {ArrowRight, Clipboard, Dumbbell, History, MonitorSmartphone, Pencil} from 'lucide-react';
import {AppUpdate} from './AppUpdate';
import {DemoPlanEditor} from './DemoPlanEditor';
import {WorkoutView} from './WorkoutView';
import {demoKey, legacyKey, examplePlan, readDemo, selectedPlan, reviewText, setDetail, timed, type DemoPlan, type DemoSession, type DemoState} from './demo';
import './demo.css';

const repo = 'https://github.com/Yingming-Mao/ai-fitness-mvp';
const dateLabel = (value: string) => new Date(value).toLocaleDateString('zh-CN', {month:'long', day:'numeric'});

function SessionSummary({session}: {session: DemoSession}) {
  const [showText, setShowText] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(reviewText(session));
      setCopyMessage('已复制，可以粘贴到 AI 对话。');
    } catch {
      setCopyMessage('请选中上方文本并复制。');
    }
  }
  return <article className="demo-session">
    <div className="demo-session-head"><h3>{session.plan.title}</h3><span>{session.id === 'example' ? '示例记录' : session.finished ? '已结束' : '进行中'}</span></div>
    <p>{dateLabel(session.startedAt)} · {session.sets.length} 组</p>
    {session.plan.exercises.map(ex => {
      const sets = session.sets.filter(set => set.exercise === ex.id);
      if (!sets.length) return null;
      return <div className="demo-record" key={ex.id}><b>{ex.name}</b>{sets.map((set, i) => <div key={i}>第 {i+1} 组 · {setDetail(set)}</div>)}</div>;
    })}
    {session.sets.length > 0 && <><button className="review-toggle" aria-expanded={showText} onClick={() => setShowText(v => !v)}><Clipboard size={16}/>生成复盘文本</button>
    {showText && <div className="demo-export"><label>可粘贴到 AI 对话<textarea readOnly value={reviewText(session)} onFocus={e => e.target.select()}/></label><button onClick={() => void copy()}>复制文本</button><p role="status">{copyMessage}</p></div>}</>}
  </article>;
}

function LastSession({session}: {session: DemoSession}) {
  return <section className="demo-last" aria-label="上次训练"><div><h2>上次训练</h2><span>{dateLabel(session.startedAt)} · {session.plan.title}</span></div>
    <ul>{session.plan.exercises.map(ex => {
      const sets = session.sets.filter(set => set.exercise === ex.id);
      if (!sets.length) return null;
      return <li key={ex.id}><b>{ex.name}</b><span>{sets.length > 1 && `${sets.length} 组，末组 `}{setDetail(sets[sets.length - 1])}</span></li>;
    })}</ul>
  </section>;
}

export default function DemoApp() {
  const [state, setState] = useState<DemoState | null>(null);
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [tab, setTab] = useState<'plan' | 'history'>('plan');
  const [editing, setEditing] = useState<DemoPlan | null>(null);
  const [index, setIndex] = useState(0);
  const [weight, setWeight] = useState(examplePlan.exercises[0].weight);
  const [reps, setReps] = useState(examplePlan.exercises[0].targetReps);
  const [rpe, setRpe] = useState('');
  const session = state?.sessions.find(s => !s.finished);
  const plan = session?.plan ?? (state && selectedPlan(state)) ?? examplePlan;
  const currentIndex = Math.min(index, plan.exercises.length - 1);
  const exercise = plan.exercises[currentIndex];

  useEffect(() => {
    const restore = () => {
      try { setState(readDemo()); setStorageError(false); }
      catch { setStorageError(true); }
    };
    const changed = (event: StorageEvent) => { if (event.key === demoKey || event.key === legacyKey || event.key === null) restore(); };
    restore();
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  useEffect(() => {
    setWeight(exercise.weight); setReps(exercise.targetReps); setRpe('');
  }, [exercise.id, exercise.weight, exercise.targetReps, session?.id]);

  async function save(changes: (previous: DemoState) => DemoState | null) {
    const update = () => {
      const current = readDemo();
      const next = changes(current);
      if (!next) { setState(current); setNotice('另一页更新了训练，请核对当前记录。'); return false; }
      localStorage.setItem(demoKey, JSON.stringify(next));
      setState(next);
      return true;
    };
    try { return navigator.locks ? await navigator.locks.request(demoKey, update) : update(); }
    catch { setNotice(isNative ? '无法保存，请检查设备存储空间后重试。' : '浏览器无法保存，请检查网站存储空间或权限。'); return false; }
  }
  async function savePlan(updated: DemoPlan) {
    const saved = await save(current => {
      const original = current.plans.find(item => item.id === editing?.id);
      if (!original || JSON.stringify(original) !== JSON.stringify(editing) || current.sessions.some(s => !s.finished)) return null;
      const plans = updated.id === original.id ? current.plans.map(item => item.id === updated.id ? updated : item) : [...current.plans, updated];
      return {...current, plans, selectedId:updated.id};
    });
    if (saved) { setEditing(null); setNotice(isNative ? '计划已保存在本机。' : '计划已保存在当前浏览器。'); }
    return saved;
  }
  async function start() {
    const started = await save(current => {
      if (current.sessions.some(s => !s.finished) || current.selectedId !== plan.id) return null;
      const workout = {id:crypto.randomUUID(), startedAt:new Date().toISOString(), finished:false, sets:[], plan:selectedPlan(current)};
      return {...current, sessions:[workout, ...current.sessions]};
    });
    if (started) { setIndex(0); setNotice(''); }
  }
  const exerciseSets = session?.sets.filter(set => set.exercise === exercise.id) ?? [];
  const activeSet = exerciseSets.length+1;
  async function addSet() {
    if (!session || activeSet > exercise.targetSets) return;
    const set = {exercise:exercise.id, weight:timed(exercise) ? null : weight, reps, rpe:rpe ? Number(rpe) : null, completedAt:new Date().toISOString()};
    const saved = await save(current => {
      const live = current.sessions.find(s => s.id === session.id && !s.finished);
      if (!live || live.sets.filter(item => item.exercise === exercise.id).length !== exerciseSets.length) return null;
      return {...current, sessions:current.sessions.map(s => s.id === live.id ? {...s, sets:[...s.sets, set]} : s)};
    });
    if (saved) {
      setNotice(isNative ? '这一组已保存到本机。' : '这一组已保存到当前浏览器。');
      if (activeSet === exercise.targetSets && currentIndex < plan.exercises.length-1) setIndex(currentIndex+1);
    }
  }
  async function finish() {
    if (session && await save(current => ({...current, sessions:current.sessions.map(s => s.id === session.id ? {...s, finished:true} : s)}))) {
      setTab('history'); setNotice('训练已结束。');
    }
  }
  const lastSession = state?.sessions.find(s => s.id !== 'example' && s.finished && s.sets.length > 0);
  const previous = state?.sessions.filter(s => s.id !== 'example' && s.finished).flatMap(s => s.sets.slice().reverse()).find(s => s.exercise === exercise.id && s.weight !== null);
  const latest = previous && {weight_kg:previous.weight, reps:previous.reps, completed_at:previous.completedAt};

  return <main className="shell demo-shell">
    <header className="demo-header"><h1>训练日志</h1>{isNative ? <button onClick={() => openNativeMode('cloud')}>云端账号</button> : <a href={repo}>GitHub ↗</a>}</header>
    <div className="demo-mode"><MonitorSmartphone size={17}/><span>{isNative ? '本机训练 · 记录保存在此设备' : '免登录体验 · 记录仅存于当前浏览器'}</span></div>
    <nav className="tabs" aria-label="训练页面">
      <button className={tab === 'plan' ? 'selected' : ''} onClick={() => setTab('plan')}><Dumbbell size={17}/>计划</button>
      <button className={tab === 'history' ? 'selected' : ''} onClick={() => setTab('history')}><History size={17}/>记录</button>
    </nav>
    {storageError ? <p role="alert">{isNative ? '无法读取本机记录，请检查设备存储后重试。' : '无法读取浏览器中的体验记录。请检查浏览器的网站存储权限，或换一个浏览器打开。'}</p> : !state ? null : tab === 'history' ? <section>
      <h2>训练记录</h2>
      <details className="demo-native"><summary>如何让 ChatGPT 直接查训练？</summary>
        <p>把云端训练账号关联到 ChatGPT 后，直接问「我上次推胸做了几次？」就能查询已同步的记录。{isNative ? '请从「云端账号」开始需要同步的训练。' : '这一页的免登录记录只保存在当前浏览器。'}</p>
        <a href={`${repo}/blob/main/fitness-plugin/README.md`}>查看 ChatGPT 直连与授权步骤 ↗</a>
      </details>
      {state.sessions.map(row => <SessionSummary key={row.id} session={row}/>)}
    </section> : session ? <WorkoutView plan={plan.exercises} title={plan.title} index={currentIndex} onIndex={setIndex}
      activeSet={activeSet} weight={weight} onWeight={setWeight} reps={reps} onReps={setReps} rpe={rpe} onRpe={setRpe}
      completedIds={session.sets.map(s => s.exercise)} latest={latest} prescription={exercise} onSave={() => void addSet()} onFinish={() => void finish()} finishLabel="结束训练"/>
    : <>
      {lastSession && <LastSession session={lastSession}/>}
      {state.plans.length > 1 && <label className="demo-plan-picker">选择计划<select aria-label="选择计划" value={state.selectedId} onChange={e => {
        const selectedId = e.target.value;
        void save(current => current.plans.some(p => p.id === selectedId) && !current.sessions.some(s => !s.finished) ? {...current, selectedId} : null);
      }}>{state.plans.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
      <section className="demo-plan">
        <div className="demo-plan-head"><span>{plan.id === examplePlan.id ? '示例计划' : '我的计划'}</span><h2>{plan.title}</h2><p>{plan.exercises.length} 个动作 · {plan.exercises.reduce((count, ex) => count+ex.targetSets, 0)} 组</p></div>
        <ul>{plan.exercises.map(ex => <li key={ex.id}><div><b>{ex.name}</b><small>{ex.muscle} · 休息 {ex.restSec} 秒</small></div>
          <span>{ex.targetSets} 组 × {ex.targetReps} {timed(ex) ? '秒' : '次'}<small>{timed(ex) ? '自重' : `${ex.unit === 'per_dumbbell' ? '单只 ' : ''}${ex.weight} kg`}</small></span></li>)}</ul>
        <button className="primary" onClick={() => void start()}>开始训练<ArrowRight size={18}/></button>
        <button className="demo-edit" onClick={() => setEditing(plan)}><Pencil size={15}/>{plan.id === examplePlan.id ? '改成我的计划' : '编辑计划'}</button>
      </section>
    </>}
    {editing && <DemoPlanEditor source={editing} onClose={() => setEditing(null)} onSave={savePlan}/>}
    <p aria-live="polite" className="notice">{notice}</p><AppUpdate/>
    {!isNative && import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY && <footer><a href="./">返回账号登录</a></footer>}
  </main>;
}
