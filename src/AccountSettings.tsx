import {isNative, nativeProfile} from './nativeProfile';
import {useState} from 'react';
import {ExternalLink, Settings} from 'lucide-react';
import {supabase} from './supabase';

function LocalConnection() {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function updateCode(operation: 'issue' | 'revoke') {
    if (!supabase || busy) return;
    setBusy(true);
    setCode('');
    setMessage('');
    try {
      const {data, error} = await supabase.rpc(operation === 'issue' ? 'issue_fitness_agent_token' : 'revoke_fitness_agent_token');
      if (error) throw error;
      if (operation === 'issue') {
        if (typeof data !== 'string' || !/^[a-f0-9]{64}$/.test(data)) throw new Error('Invalid connection code');
        setCode(data);
        setMessage('请复制到你信任的本地 MCP 客户端。关闭此面板后将隐藏连接码。');
      } else {
        setMessage('旧连接码已撤销。');
      }
    } catch {
      setMessage('操作未能确认。请联网后重试。');
    } finally {
      setBusy(false);
    }
  }

  return <section className="local-connection" aria-label="本地 MCP 授权">
    <p>连接码允许本地 AI 工具读取训练历史和管理计划，有效期 90 天。生成新码或撤销会立即停用此账号的旧码，包括使用旧码的桥接连接。</p>
    <button disabled={busy} onClick={() => void updateCode('issue')}>生成新连接码</button>
    <button disabled={busy} onClick={() => void updateCode('revoke')}>撤销连接码</button>
    {code && <label>本地连接码<input readOnly value={code} autoComplete="off" spellCheck={false} onFocus={event => event.target.select()}/></label>}
    <p role="status">{message}</p>
  </section>;
}

export function AccountSettings() {
  const bridgeUrl = isNative ? nativeProfile?.bridgeUrl : import.meta.env.VITE_FITNESS_BRIDGE_URL;
  const [showLocal, setShowLocal] = useState(false);
  return <details className="account-settings" onToggle={event => { if (!event.currentTarget.open) setShowLocal(false); }}>
    <summary><Settings size={16} aria-hidden="true"/>账号设置</summary>
    {bridgeUrl && <a href={bridgeUrl} target="_blank" rel="noopener noreferrer">ChatGPT 授权管理<ExternalLink size={15} aria-hidden="true"/></a>}
    <button className="local-toggle" aria-expanded={showLocal} onClick={() => setShowLocal(!showLocal)}>本地 MCP 连接</button>
    {showLocal && <LocalConnection/>}
    {!isNative && <a href="./update.html">检查应用更新</a>}
  </details>;
}
