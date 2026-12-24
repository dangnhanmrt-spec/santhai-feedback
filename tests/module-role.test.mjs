import {changeModuleRole} from '../src/reliability.js';
import test from 'node:test';
import assert from 'node:assert/strict';
function fixture(role){
 const filters={};let op;
 const query={from:()=>query,insert:()=>{op='insert';return query},update:()=>{op='update';return query},
 delete:()=>{op='delete';return query},eq:(k,v)=>{filters[k]=v;return query},select:()=>query,
 maybeSingle:async()=>({data:role?{module:'audit',email:'a',role}:null})};
 return {query,filters,op:()=>op};
}
test('Role change and removal require the precise prior grant',async()=>{
 for(const next of ['viewer','none']){
  const f=fixture(next==='none'?'admin':next);
  await changeModuleRole(f.query,'a','audit','admin',next);
  assert.deepEqual(f.filters,{email:'a',module:'audit',role:'admin'});
  assert.equal(f.op(),next==='none'?'delete':'update');
  await assert.rejects(changeModuleRole(fixture(null).query,'a','audit','admin',next));
 }
});
test('A new grant never overwrites a concurrent grant',async()=>{
 const f=fixture('editor');
 await changeModuleRole(f.query,'a','audit','none','editor');
 assert.equal(f.op(),'insert');
 await assert.rejects(changeModuleRole(fixture('admin').query,'a','audit','none','editor'));
});
import {compareFeedback} from '../src/reliability.js';
test('Concurrent feedback edit, lost connection, or revoked role never trigger a second write',async()=>{
 const original={id:'abc',createdAt:'2026-12-22T00:00:00Z',note:'old'};
 for(const result of [{data:null},{error:{message:'denied'}},null]){
  let calls=0;
  const client={rpc:async()=>{calls++;if(!result)throw Error('offline');return result}};
  await assert.rejects(compareFeedback(client,original,null));
  assert.equal(calls,1);
 }
 const client={rpc:async(name,args)=>{
   assert.equal(name,'feedback_compare_write');
   assert.equal(args.p_original.note,'old');assert.equal(args.p_next.note,'new');
   assert.equal(args.p_delete,false);return {data:'abc'};
 }};
 assert.deepEqual(await compareFeedback(client,original,{id:'abc',note:'new'}),{id:'abc'});
});