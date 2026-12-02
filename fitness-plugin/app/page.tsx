import {auth0Enabled} from '../lib/oauth';
import {requireChatGPTUser} from './chatgpt-auth';
import Connection from './Connection';
export const dynamic='force-dynamic';
export default async function Home(){const user=await requireChatGPTUser('/');return <Connection identityLabel={auth0Enabled() ? '桥接登录账号' : 'ChatGPT 账号'} identity={user.email || user.displayName}/>}
