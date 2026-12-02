import {useEffect, useState} from 'react';
import {ArrowRight, Clipboard, Dumbbell, History, MonitorSmartphone} from 'lucide-react';
import {AppUpdate} from './AppUpdate';
import {WorkoutView} from './WorkoutView';
import {demoKey, exercises, planTitle, readDemo, reviewText, setDetail, type DemoSession} from './demo';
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
    <div className="demo-session-head"><h3>{planTitle}</h3><span>{session.id === 'example' ? '示例记录' : session.finished ? '已结束' : '进行中'}</span></div>
    <p>{dateLabel(session.startedAt)} · {session.sets.length} 组</p>
    {exercises.map(ex => {
      const sets = session.sets.filter(set => set.exercise === ex.id);
      if (!sets.length) return null;
      return <div className="demo-record" key={ex.id}><b>{ex.name}</b>{sets.map((set, i) => <div key={i}>第 {i+1} 组 · {setDetail(set)}</div>)}</div>;
    })}
    {session.sets.length > 0 && <><button className="review-toggle" aria-expanded={showText} onClick={() => setShowText(v => !v)}><Clipboard size={16}/>生成复盘文本</button>
    {showText && <div className="demo-export"><label>可粘贴到 AI 对话<textarea readOnly value={reviewText(session)} onFocus={e => e.target.select()}/></label><button onClick={() => void copy()}>复制文本</button><p role="status">{copyMessage}</p></div>}</>}
  </article>;
}

export default function DemoApp() {
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [sessions, setSessions] = useState<DemoSession[]>([]);
  const [tab, setTab] = useState<'plan' | 'history'>('plan');
  const [index, setIndex] = useState(0);
  const [weight, setWeight] = useState(exercises[0].weight);
  const [reps, setReps] = useState(exercises[0].targetReps);
  const [rpe, setRpe] = useState('');
  const session = sessions.find(s => !s.finished);
  const exercise = exercises[index];

  useEffect(() => {
    const restore = () => {
      try {
        setSessions(readDemo());
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
    };
    const changed = (event: StorageEvent) => { if (event.key === demoKey || event.key === null) restore(); };
    restore();
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  useEffect(() => {
    setWeight(exercise.weight);
    setReps(exercise.targetReps);
    setRpe('');
  }, [exercise, session?.id]);

  function save(changes: (previous: DemoSession[]) => DemoSession[]) {
    try {
      const next = changes(readDemo());
      localStorage.setItem(demoKey, JSON.stringify(next));
      setSessions(next);
      return true;
    } catch {
      setNotice('浏览器无法保存体验记录，请检查网站存储空间或权限。');
      return false;
    }
  }
  function start() {
    const started = save(rows => rows.some(s => !s.finished) ? rows : [
      {id:crypto.randomUUID(), startedAt:new Date().toISOString(), finished:false, sets:[]}, ...rows,
    ]);
    if (started) { setIndex(0); setNotice(''); }
  }
  function addSet() {
    if (!session) return;
    const set = {exercise:exercise.id, weight:exercise.unit === 'bodyweight' ? null : weight, reps, rpe:rpe ? Number(rpe) : null, completedAt:new Date().toISOString()};
    const saved = save(rows => rows.map(s => {
      if (s.id !== session.id || s.finished || s.sets.filter(item => item.exercise === exercise.id).length >= exercise.targetSets) return s;
      return {...s, sets:[...s.sets, set]};
    }));
    if (saved) {
      setNotice('这一组已保存到当前浏览器。');
      if (activeSet >= exercise.targetSets && index < exercises.length-1) setIndex(index+1);
    }
  }
  function finish() {
    if (session && save(rows => rows.map(s => s.id === session.id ? {...s, finished:true} : s))) {
      setTab('history');
      setNotice('训练已结束。');
    }
  }
  const activeSet = (session?.sets.filter(set => set.exercise === exercise.id).length ?? 0)+1;
  const previous = sessions.filter(s => s.finished).flatMap(s => s.sets.slice().reverse()).find(s => s.exercise === exercise.id && s.weight !== null);
  const latest = previous && {weight_kg:previous.weight, reps:previous.reps, completed_at:previous.completedAt};

  return <main className="shell demo-shell">
    <header className="demo-header"><h1>训练日志</h1><a href={repo}>GitHub ↗</a></header>
    <div className="demo-mode"><MonitorSmartphone size={17}/><span>免登录体验 · 记录仅存于当前浏览器</span></div>
    <nav className="tabs" aria-label="训练页面">
      <button className={tab === 'plan' ? 'selected' : ''} onClick={() => setTab('plan')}><Dumbbell size={17}/>计划</button>
      <button className={tab === 'history' ? 'selected' : ''} onClick={() => setTab('history')}><History size={17}/>记录</button>
    </nav>
    {storageError ? <p role="alert">无法读取浏览器中的体验记录。请检查浏览器的网站存储权限，或换一个浏览器打开。</p> : tab === 'history' ? <section>
      <h2>训练记录</h2>{sessions.map(row => <SessionSummary key={row.id} session={row}/>)}
    </section> : session ? <WorkoutView plan={exercises} title={planTitle} index={index} onIndex={setIndex}
      activeSet={activeSet} weight={weight} onWeight={setWeight} reps={reps} onReps={setReps} rpe={rpe} onRpe={setRpe}
      completedIds={session.sets.map(s => s.exercise)} latest={latest} prescription={exercise} onSave={addSet} onFinish={finish} finishLabel="结束训练"/>
    : <section className="demo-plan">
      <div className="demo-plan-head"><span>示例计划</span><h2>{planTitle}</h2><p>3 个动作 · 6 组</p></div>
      <ul>{exercises.map(ex => <li key={ex.id}><div><b>{ex.name}</b><small>{ex.muscle} · 休息 {ex.restSec} 秒</small></div>
        <span>{ex.targetSets} 组 × {ex.targetReps} {ex.unit === 'bodyweight' ? '秒' : '次'}<small>{ex.unit === 'bodyweight' ? '自重' : ex.weight+' kg'}</small></span></li>)}</ul>
      <button className="primary" onClick={start}>开始训练<ArrowRight size={18}/></button>
    </section>}
    <p aria-live="polite" className="notice">{notice}</p><AppUpdate/>
    {import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY && <footer><a href="./">返回账号登录</a></footer>}
  </main>;
}
