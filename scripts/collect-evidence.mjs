import {readFile,writeFile} from 'node:fs/promises';
const report=JSON.parse(await readFile('Documentation/e2e-results.json','utf8'));const evidence=[];
function visit(s){for(const spec of s.specs||[])for(const test of spec.tests||[])for(const result of test.results||[])for(const a of result.attachments||[])if(a.body&&a.contentType==='application/json')evidence.push({project:test.projectName,test:spec.title,name:a.name,data:JSON.parse(Buffer.from(a.body,'base64').toString('utf8'))});for(const child of s.suites||[])visit(child);}visit(report);
await writeFile('Documentation/vision-runtime.json',JSON.stringify(evidence,null,2));
console.log(JSON.stringify({stats:report.stats,evidence:evidence.map(e=>({project:e.project,name:e.name,cvStatus:e.data.cvStatus,frames:e.data.results?.length,firstHeap:e.data.results?.[0]?.cvHeapBytes,lastHeap:e.data.results?.at(-1)?.cvHeapBytes,...(e.data.clahe!==undefined?{claheApiAvailable:e.data.clahe}:{})}))},null,2));
