import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const files=(await readdir('dist',{recursive:true})).filter(file=>/\.(js|css|html|svg|png|webmanifest)$/.test(file)&&file!=='sw.js');
const hash=createHash('sha256');
for(const file of files)hash.update(await readFile(`dist/${file}`));
const template=await readFile('public/sw.js','utf8');
await writeFile('dist/sw.js',template.replace('__VERSION__',hash.update(template).digest('hex').slice(0,12)).replace("/* PRECACHE */ ['./']",JSON.stringify(['./',...files.map(file=>`./${file}`)])));
