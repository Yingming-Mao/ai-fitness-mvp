'use client';
import {useEffect,useState} from 'react';
import {Dumbbell,ExternalLink,Link,Unlink,Mail} from 'lucide-react';
import {z} from 'zod';
const status=z.object({connected:z.boolean(),email:z.string().optional()});
const URL=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')??'',KEY=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??'';
export default function Connection({identityLabel,identity}:{identityLabel:string,identity:string}){
 const [email,setEmail]=useState(''),[verified,setVerified]=useState(''),[access,setAccess]=useState(''),[linked,setLinked]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [sentTo,setSentTo]=useState(''),[code,setCode]=useState('');
 useEffect(()=>{
  void fetch('/api/connection').then(r=>r.json()).then(d=>{const s=status.parse(d);setLinked(s.connected?s.email||'':'')}).catch(()=>setMessage('连接状态暂不可用，请刷新'));
  const params=new URLSearchParams(location.hash.slice(1));const token=params.get('access_token');
  if(token){history.replaceState(null,'',location.pathname);void fetch(`${URL}/auth/v1/user`,{headers:{apikey:KEY,Authorization:`Bearer ${token}`}}).then(async r=>{if(!r.ok)throw new Error();const u=z.object({email:z.string().email()}).parse(await r.json());setVerified(u.email);setAccess(token)}).catch(()=>setMessage('登录链接已失效，请重新发送'))}
  else if(params.get('error_description')){history.replaceState(null,'',location.pathname);setMessage('登录链接已失效，请重新发送')}
 },[]);
 async function send(event:React.FormEvent){event.preventDefault();setBusy(true);try{const r=await fetch(`${URL}/auth/v1/otp?redirect_to=${encodeURIComponent(location.origin+'/')}`,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),create_user:false})});if(!r.ok)throw new Error();setSentTo(email.trim());setCode('');setMessage('邮件已发送。长按邮件里的 Sign in，复制链接并粘贴到下方。不要打开链接，也不要发送到聊天。')}catch{setMessage('邮件发送失败，请确认是已有训练账号，并稍后重试。')}finally{setBusy(false)}}
 async function verify(event:React.FormEvent){event.preventDefault();setBusy(true);try{
  const link=new globalThis.URL(code.trim());
  if(link.origin!==URL||link.pathname!=='/auth/v1/verify'||!link.searchParams.get('token')||link.searchParams.get('type')!=='magiclink')throw new Error();
  const r=await fetch(`${URL}/auth/v1/verify`,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({token_hash:link.searchParams.get('token'),type:'magiclink'})});if(!r.ok)throw new Error();
  const data=z.object({access_token:z.string(),user:z.object({email:z.string().email()})}).parse(await r.json());
  if(data.user.email.toLowerCase()!==sentTo.toLowerCase()){setMessage('邮件账号与填写的邮箱不一致，请使用对应账号的最新邮件。');return}
  setVerified(data.user.email);setAccess(data.access_token);setCode('');setMessage('邮箱验证成功，请核对账号并确认授权。')
 }catch{setMessage('链接不正确、已使用或已失效。请复制最新邮件中 Sign in 的原始链接。')}finally{setBusy(false)}}
 async function connect(){setBusy(true);try{const r=await fetch('/api/connection',{method:'POST',headers:{Authorization:`Bearer ${access}`}});if(!r.ok)throw new Error();const d=status.parse(await r.json());setLinked(d.email||'');setAccess('');setVerified('');setMessage('连接成功')}catch{setMessage('连接失败，请重新登录后重试。')}finally{setBusy(false)}}
 async function disconnect(){setBusy(true);try{const r=await fetch('/api/connection',{method:'DELETE'});if(!r.ok)throw new Error();setLinked('');setMessage('云端连接已撤销')}catch{setMessage('撤销失败，请重试')}finally{setBusy(false)}}
 return <main style={{maxWidth:560,margin:'0 auto',padding:'40px 22px',fontFamily:'system-ui',color:'#172026'}}>
  <header style={{display:'flex',gap:12,alignItems:'center',borderBottom:'1px solid #dce2e5',paddingBottom:20}}><Dumbbell color="#168675"/><h1 style={{fontSize:26,fontWeight:700}}>Fitness</h1></header>
  <p style={{margin:'24px 0',overflowWrap:'anywhere'}}>{identityLabel}：{identity}</p>
  {linked?<section><h2 style={{fontSize:20,fontWeight:600}}>已连接训练账号</h2><p style={{margin:'12px 0',overflowWrap:'anywhere'}}>{linked}</p><button disabled={busy} onClick={()=>void disconnect()}><Unlink size={18}/>撤销云端连接</button></section>:verified?<section><h2 style={{fontSize:20,fontWeight:600}}>确认账号关联</h2><p style={{margin:'16px 0',overflowWrap:'anywhere'}}>{verified}</p><p>允许使用此身份的 ChatGPT 连接读取训练记录、创建和发布计划，并按你的明确要求补录、修改、删除及恢复实际记录。可随时撤销。确认后，此训练账号先前签发的本地或云端连接码会立即失效。</p><button disabled={busy} onClick={()=>void connect()}><Link size={18}/>确认授权</button></section>:sentTo?<form onSubmit={verify}><h2 style={{fontSize:20,fontWeight:600}}>验证训练邮箱</h2><p style={{overflowWrap:'anywhere'}}>{sentTo}</p><label htmlFor="code">邮件中 Sign in 的链接</label><input id="code" type="password" autoComplete="off" spellCheck={false} required value={code} onChange={e=>setCode(e.target.value)}/><button disabled={busy}>验证邮箱</button> <button type="button" disabled={busy} onClick={()=>{setSentTo('');setCode('');setMessage('')}}>重新发送或更换邮箱</button></form>:<form onSubmit={send}><h2 style={{fontSize:20,fontWeight:600}}>登录训练账号</h2><label htmlFor="email">健身 App 使用的邮箱</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><button disabled={busy}><Mail size={18}/>发送登录邮件</button></form>}
  <p role="status" style={{minHeight:48,margin:'20px 0',color:'#52606a'}}>{message}</p>
  {process.env.NEXT_PUBLIC_FITNESS_APP_URL&&<a href={process.env.NEXT_PUBLIC_FITNESS_APP_URL} style={{display:'flex',gap:8,color:'#137663'}}><ExternalLink size={18}/>打开手机训练 App</a>}
  <style>{`html,body{background:#fff!important;color:#172026!important;color-scheme:light}input{display:block;width:100%;border:1px solid #ccd5db;border-radius:6px;padding:12px;font-size:16px;margin:12px 0;background:white;color:#172026}button{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:6px;background:#176e61;color:white;padding:12px 16px;margin-top:16px;min-height:44px;font:inherit;cursor:pointer}button:disabled{opacity:.5}p{line-height:1.6}label{display:block;margin-top:18px}*{box-sizing:border-box;letter-spacing:0}`}</style>
 </main>;
}
