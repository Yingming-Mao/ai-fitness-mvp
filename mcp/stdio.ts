import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {callAgent,tools} from './agent';
const server=new McpServer({name:'personal-fitness',version:'0.2.0'});
for(const [name,tool] of Object.entries(tools))server.registerTool(name,{description:tool.description,inputSchema:tool.schema.shape},async (payload:unknown)=>{
 try{return {content:[{type:'text' as const,text:JSON.stringify(await callAgent(name,payload))}]}}
 catch(error){return {isError:true,content:[{type:'text' as const,text:String(error)}]}}
});
await server.connect(new StdioServerTransport());
