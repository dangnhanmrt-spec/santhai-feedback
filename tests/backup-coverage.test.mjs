import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateNewBackup,validateSnapshot,missingTables} from '../server/backup-core.js';
const sql=readFileSync('db/feedback_backup_extended.sql','utf8');
const names=sql.match(/ARRAY\[(.*?)\] LOOP/)[1].replaceAll("'","").split(',');
function sample(n=26){
 return {format_version:2,project_ref:'stxymyjwxdtfxkvmsgmz',
 tables:Object.fromEntries(names.slice(0,n).map(name=>[name,[]]))};
}
test('An old backup stays readable but cannot pass as extended',()=>{
 const old=sample(18);
 assert.equal(missingTables(old).length,8);
 assert.equal(Object.keys(validateNewBackup(old,false)).length,18);
 assert.throws(()=>validateNewBackup(old,true));
 assert.equal(Object.keys(validateNewBackup(sample(),true)).length,26);
 for(const key of names){
   const data=sample();delete data.tables[key];
   assert.throws(()=>validateNewBackup(data,true));
 }
});
test('Composite keys respect brand, user, version and request boundaries',()=>{
 const data=sample(),t=data.tables;
 t.website_brands=[{id:'a'},{id:'b'}];
 t.website_brand_menus=t.website_brands.map(({id})=>({brand_id:id,id:'other'}));
 t.website_brand_access=t.website_brands.map(({id})=>({brand_id:id,email:'staff'}));
 t.website_order_menu_history=[0,1].map(version=>({version,menu_id:'central'}));
 t.audit_bulk_requests=['a','b'].map(created_by=>({created_by,request_id:'x'}));
 validateSnapshot(data);
 for(const rows of Object.values(t).filter(r=>r.length)){
   rows.push({...rows[0]});assert.throws(()=>validateSnapshot(data));rows.pop();
 }
 t.website_brand_menus[0].brand_id='foreign';assert.throws(()=>validateSnapshot(data));
});
test('Malformed, ambiguous and unsafe keys fail closed',()=>{
 for(const id of [null,undefined,{},' ',9007199254740992]){
   const d=sample();d.tables.feedbacks=[{id}];assert.throws(()=>validateSnapshot(d));
 }
 const d=sample();d.tables.feedback_module_access=[{email:'a'}];assert.throws(()=>validateSnapshot(d));
});

import handler from '../api/backup.js';
import {hash} from '../server/backup-core.js';
import {gzipSync} from 'node:zlib';
test('Recovery rehearsal uses only local fixtures and stops on a damaged safety copy',async t=>{
 const prev=global.fetch;
 const keys=['FEEDBACK_EXPORT_SERVER_KEY','BACKUP_BRIDGE_URL','BACKUP_BRIDGE_SECRET','BACKUP_DB_TOKEN'];
 const saved=keys.map(k=>process.env[k]);
 t.after(()=>{global.fetch=prev;keys.forEach((k,i)=>{if(saved[i]===undefined)delete process.env[k];else process.env[k]=saved[i]})});
 delete process.env.FEEDBACK_EXPORT_SERVER_KEY;
 process.env.BACKUP_BRIDGE_URL='https://script.google.com/macros/s/mock/exec';
 process.env.BACKUP_BRIDGE_SECRET=process.env.BACKUP_DB_TOKEN='mock';
 const d=sample(),raw=JSON.stringify(d),compressed=gzipSync(raw).toString('base64');
 const run={id:'old',status:'completed',checksum:hash(raw),counts:validateSnapshot(d)};
 let damage=true,restores=0,authorized=false;
 const reply=data=>({ok:true,json:async()=>data});
 global.fetch=async(url,init)=>{
  if(url.endsWith('/auth/v1/user'))return reply({email:authorized?'dangnhan.mrt@gmail.com':'viewer@example.org'});
  if(url.includes('/app_backup_runs?'))return reply([run,{...run,id:'new'}]);
  if(url.endsWith('/feedback_backup_begin'))return reply('new');
  if(url.endsWith('/feedback_backup_log'))return reply(null);
  if(url.endsWith('/feedback_backup_snapshot')||url.endsWith('/feedback_backup_snapshot_extended'))return reply(d);
  if(url.endsWith('/feedback_restore_snapshot')){restores++;return reply({restored:0})}
  if(url===process.env.BACKUP_BRIDGE_URL){
   const {action,payload}=JSON.parse(JSON.parse(init.body).message);
   if(action==='save')return reply({...payload,ok:true,archiveUrl:'mock',sheetUrl:'mock'});
   return reply({ok:true,compressed:damage&&payload.id==='new'?'broken':compressed});
  }
  throw Error('Unexpected request');
 };
 const req={method:'POST',headers:{authorization:'Bearer mock'},query:{action:'restore'},body:{runId:'old',confirmation:'KHOI PHUC'}};
 const res={setHeader(){},status(n){this.code=n;return this},json(){return this.code}};
 assert.equal(await handler(req,res),403);
 authorized=true;
 assert.equal(await handler(req,res),500);assert.equal(restores,0);
 damage=false;
 assert.equal(await handler(req,res),200);assert.equal(restores,1);
});
import {restoreRows,checkRestoreResult} from '../server/backup-core.js';
test('Old manifests can still restore all ten operational tables, never website or access data',()=>{
 for(const n of [15,18,26]){
   const d=sample(n);
   d.tables.feedbacks=[{id:'a'}];
   d.tables.stores=[{id:'not-restored'}];
   assert.equal(restoreRows(d.tables),1);
   delete d.tables.audit_hygiene;
   assert.throws(()=>restoreRows(d.tables));
 }
});
test('Unconfirmed or partial restore cannot be reported as success',()=>{
 for(const result of [null,{},false,{restored:0},{restored:'1'},{restored:2}])
   assert.throws(()=>checkRestoreResult(result,1));
 assert.equal(checkRestoreResult({restored:1},1).restored,1);
});
