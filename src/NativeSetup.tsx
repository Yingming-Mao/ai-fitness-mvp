import {useState, type FormEvent} from 'react';
import {ArrowLeft} from 'lucide-react';
import {openNativeMode, parseProfile, type TrainingProfile} from './nativeProfile';
import './native.css';

export default function NativeSetup() {
  const [source, setSource] = useState('');
  const [review, setReview] = useState<TrainingProfile | null>(null);
  const [error, setError] = useState('');

  function preview(text: string) {
    try {
      if (text.length > 16384) throw new Error('配置文件过大。');
      const profile = parseProfile(JSON.parse(text));
      setReview(profile);
      setError('');
    } catch (err) {
      setReview(null);
      setError(err instanceof SyntaxError ? '配置格式有误，请选择 JSON 文件或粘贴完整配置。' : err instanceof Error ? err.message : '配置读取失败。');
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!review) return preview(source);
    try { openNativeMode('cloud', review); }
    catch { setError('无法保存服务配置，请检查设备存储后重试。'); }
  }

  return <main className="shell native-account">
    <button className="native-back" onClick={() => openNativeMode('local')}><ArrowLeft size={17}/>本机训练</button>
    <h1>连接训练服务</h1><p>向你的训练服务管理员获取连接配置。选择与 ChatGPT 使用的同一个服务，即可登录并同步训练记录。</p>
    <form className="panel" onSubmit={submit}>
      {review ? <>
        <h2>核对服务地址</h2>
        <p>请与配置提供者核对以下地址，登录邮件和训练记录将通过此训练服务处理。</p>
        <dl><dt>训练服务</dt><dd>{review.supabaseUrl}</dd>{review.bridgeUrl && <><dt>ChatGPT 授权管理</dt><dd>{review.bridgeUrl}</dd></>}</dl>
        <button>连接此服务</button><button type="button" className="secondary" onClick={() => setReview(null)}>重新选择配置</button>
      </> : <>
        <label>选择配置文件<input type="file" accept=".json,application/json" onChange={async e => {
          const file = e.currentTarget.files?.[0];
          if (!file) return;
          if (file.size > 16384) { setError('配置文件过大。'); return; }
          try { preview(await file.text()); } catch { setError('无法打开配置文件。'); }
        }}/></label>
        <label>或粘贴配置<textarea value={source} onChange={e => setSource(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false}/></label>
        <button disabled={!source.trim()}>检查配置</button>
      </>}
    </form>
    <p role="status">{error}</p>
  </main>;
}
