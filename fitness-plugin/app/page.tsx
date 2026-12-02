import {requireChatGPTUser} from './chatgpt-auth';
import Connection from './Connection';
export const dynamic='force-dynamic';
export default async function Home(){const user=await requireChatGPTUser('/');return <Connection chatEmail={user.email}/>}
