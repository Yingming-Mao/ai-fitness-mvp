import {useState, useEffect, useRef} from 'react';
import {ArrowLeft} from 'lucide-react';
import {App as DeviceApp} from '@capacitor/app';
import {nativeProfile, openNativeMode} from './nativeProfile';
import {pendingLogin, cancelLogin, completeLogin, requestEmail, callbackCode} from './nativeAuth';
import {supabase} from './supabase';
import './native.css';

export default function NativeLogin() {
  const profile = nativeProfile!;
  const [pendingEmail, setPendingEmail] = useState(() => pendingLogin(profile)?.email || '');
  const [email, setEmail] = useState(pendingEmail);
  const [proof, setProof] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setNotice('');
    try { await action(); }
    catch (err) { setNotice(err instanceof Error ? err.message : '登录未成功，请重试。'); }
    finally { working.current = false; setBusy(false); }
  }
  const verify = (value: string, fromCallback: boolean) => run(async () => {
    await completeLogin(profile, value, fromCallback, async tokens => {
      const {error} = await supabase!.auth.setSession(tokens);
      if (error) throw new Error('会话未能保存，请重新登录。');
    });
    setProof('');
  });

  useEffect(() => {
    if (!profile.nativeRedirect) return;
    let active = true;
    let lastUrl = '';
    const receive = (url: string) => {
      if (!active || !callbackCode(url) || !pendingLogin(profile) || url === lastUrl) return;
      lastUrl = url;
      void verify(url, true);
    };
    const handle = DeviceApp.addListener('appUrlOpen', event => receive(event.url));
    void handle.then(async () => {
      const launch = await DeviceApp.getLaunchUrl();
      if (launch) receive(launch.url);
    }).catch(() => {});
    return () => { active = false; void handle.then(listener => listener.remove()).catch(() => {}); };
  }, [profile]);

  function leave(mode: 'local' | 'setup') {
    cancelLogin(profile);
    openNativeMode(mode);
  }

  return <main className="shell native-account">
    <button className="native-back" disabled={busy} onClick={() => leave('local')}><ArrowLeft size={17}/>本机训练</button>
    <h1>登录云端账号</h1>
    <p>用与 ChatGPT 已关联训练账号相同的邮箱登录。云端训练会自动同步，本机模式的记录单独保留。</p>
    <p className="native-host">{profile.supabaseUrl}</p>
    {pendingEmail ? <form className="panel" onSubmit={e => { e.preventDefault(); void verify(proof, false); }}>
      <h2>查看登录邮件</h2><p>邮件已发往 {pendingEmail}。</p>
      <p>{profile.nativeRedirect ? '在这台手机上点开邮件里的登录按钮，即可回到 App。你也可以长按复制尚未打开的登录链接，或使用邮件验证码。' : '长按邮件里的登录按钮，复制尚未打开的链接，粘贴到下方。如果邮件提供数字验证码，也可以直接输入。'}</p>
      <label>邮件链接或验证码<input required value={proof} onChange={e => setProof(e.target.value)} autoComplete="one-time-code" autoCapitalize="none" autoCorrect="off" spellCheck={false}/></label>
      <button disabled={busy || !proof.trim()}>验证并登录</button>
      <button className="secondary" type="button" disabled={busy} onClick={() => { cancelLogin(profile); setPendingEmail(''); setProof(''); setNotice(''); }}>重新发送或更换邮箱</button>
    </form> : <form className="panel" onSubmit={e => {
      e.preventDefault();
      void run(async () => { const attempt = await requestEmail(profile, email); setPendingEmail(attempt.email); });
    }}>
      <label>邮箱地址<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none"/></label>
      <button disabled={busy}>发送登录邮件</button>
    </form>}
    <p role="status">{notice}</p>
    <button className="secondary" disabled={busy} onClick={() => leave('setup')}>更换训练服务</button>
  </main>;
}
