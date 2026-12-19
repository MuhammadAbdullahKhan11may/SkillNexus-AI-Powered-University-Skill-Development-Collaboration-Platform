import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'skillnexus-tests-'));
try{
 for (const name of ['demo','api']){
  const out=join(dir,name+'.mjs');
  await build({entryPoints:['tests/'+name+'.test.ts'],outfile:out,bundle:true,platform:'node',format:'esm',define:{'import.meta.env':'{}'}});
  await import(pathToFileURL(out).href);
 }
}finally{await rm(dir,{recursive:true,force:true});}
