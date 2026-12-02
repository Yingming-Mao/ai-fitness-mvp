import {callAgent} from './agent';
let input='';for await(const chunk of process.stdin)input+=chunk;
try{console.log(JSON.stringify(await callAgent(process.argv[2],JSON.parse(input||'{}')),null,2))}
catch(error){console.error(String(error));process.exitCode=1}
