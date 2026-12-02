import {writeFile,chmod} from 'node:fs/promises';
import {callAgent} from './agent';
let input='';for await(const chunk of process.stdin)input+=chunk;
const token=input.trim().toLowerCase();
if(!/^[a-f0-9]{64}$/.test(token)){
 console.error(`连接码格式不正确：收到 ${input.trim().length} 个字符，需要完整的 64 位连接码。`);
 console.error('请在 App 的「账号设置 → 本地 MCP 连接」中复制连接码，然后重新运行 pbpaste | npm run fitness:connect。不要复制命令、网址或报错内容。');
 process.exit(1);
}
try{
process.env.FITNESS_AGENT_TOKEN=token;
await callAgent('list_plans',{});
await writeFile('.env.agent.local',`FITNESS_AGENT_TOKEN=${token}\n`,{mode:0o600});
await chmod('.env.agent.local',0o600);
console.log('Fitness account connected. Credential stored locally, not in Git.');
}catch{
 console.error('连接未完成。请检查网络及连接码是否已过期或被撤销；必要时在 App 生成新码后重试。');
 process.exitCode=1;
}
