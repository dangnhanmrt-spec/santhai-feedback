import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot} from '../supabase/functions/feedback-export-server/index.mjs';
import {hash,exportSnapshot} from '../server/backup-core.js';
const key='a'.repeat(64);
test('Reject absent and incorrect credentials before accessing secrets',async()=>{
 let hits=0;
 for(const credential of ['', 'b'.repeat(64)]){
  const r=await snapshot(new Request('https://example.org',{method:'POST',headers:{'x-export-key':credential}}),{get(){hits++}},()=>hits++,hash(key));
  assert.equal(r.status,403);
 }
 assert.equal(hits,0);
});
test('Only the fixed server RPC is called, without passing on service credentials or error details',async t=>{
 const prev=global.fetch;t.after(()=>global.fetch=prev);
 let count=0;
 global.fetch=(url,init)=>snapshot(new Request(url,init),{get:()=> 'internal-fixture'},async(dest,params)=>{
   count++;
   assert.ok(dest.endsWith('/rpc/feedback_backup_snapshot_extended'));
   assert.equal(params.headers.Authorization,'Bearer internal-fixture');
   return JSON.parse(params.body).p_token==='fixture'?Response.json({ok:true}):new Response('private',{status:403});
 },hash(key));
 await assert.rejects(exportSnapshot('fixture',''));
 await assert.rejects(exportSnapshot('wrong',key),/502/);
 assert.deepEqual(await exportSnapshot('fixture',key),{ok:true});
 assert.equal(count,2);
});
