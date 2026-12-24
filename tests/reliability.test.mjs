import test from 'node:test';
import assert from 'node:assert/strict';
import {hash,inspectArchive} from '../server/backup-core.js';
import {createKymonApi,loadKymonRole} from '../src/website/kymon.js';
import {confirmed,checkFeedback,feedbackPayload,writeHygiene,boundedFetch} from '../src/reliability.js';
import {operatingStore} from '../src/operatingStores.js';
import {summarize} from '../src/audit/metrics.js';
import {readFileSync} from 'node:fs';

test('Do not accept a write with no affected row or an error',async()=>{
 const stub=result=>({select:()=>({maybeSingle:async()=>result})});
 await assert.rejects(confirmed(stub({data:null}),'Feedback'),/đã thay đổi/);
 await assert.rejects(confirmed(stub({error:{code:'23505'}}),'Feedback'),/đã tồn tại/);
 assert.equal((await confirmed(stub({data:{id:123}}),'Feedback')).id,123);
});

test('Feedback edited or removed by a colleague must be reloaded',async()=>{
 const fb={id:'one',storeId:'a',errorType:'Service',date:'2026-12-23',note:'demo',submittedBy:'A'};
 const stub=data=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data})})})})});
 await checkFeedback(stub(feedbackPayload(fb)),fb);
 await assert.rejects(checkFeedback(stub(null),fb));
 await assert.rejects(checkFeedback(stub({...feedbackPayload(fb),note:'changed'}),fb));
});

test('Single shift uses a conditional update or a distinct insert, never blind upsert',async()=>{
 const keys=[];
 const query={eq(k,v){keys.push([k,v]);return this},select(){return this},async maybeSingle(){return {data:{id:10}}}};
 const client={auth:{getUser:async()=>({data:{user:{id:'u'}}})},from:()=>({
   insert(){keys.push('insert');return query},update(){keys.push('update');return query}
 })};
 const row={store_id:'abc',audit_date:'2026-12-22',shift:2,status:'pass'};
 const prev={...row,id:10,source:'manual',updated_at:'2026-12-23T00:00:00Z'};
 await writeHygiene(client,row,null);
 await writeHygiene(client,row,prev);
 assert.deepEqual(keys.slice(0,2),['insert','update']);
 assert.ok(keys.some(([k,v])=>k==='updated_at'&&v===prev.updated_at));
 await assert.rejects(writeHygiene(client,row,{...prev,source:'legacy'}));
 await assert.rejects(writeHygiene(client,row,{...prev,shift:1}));
 await assert.rejects(writeHygiene(client,row,{...prev,updated_at:null}));
});

test('Audit totals include only selected stores and preserve per-store shift order',()=>{
 const stores=[{id:'a',active:true},{id:'b',active:true}];
 const rows=Array.from({length:1500},(_,i)=>({store_id:['a','b','hidden'][i%3],status:i%2?'pass':'fail',i}));
 const result=summarize(stores,[],rows);
 assert.equal(result.totals.pass,500);assert.equal(result.totals.fail,500);
 assert.deepEqual(result.rows[1].hygiene,rows.filter(r=>r.store_id==='b'));
 assert.equal(result.unchecked,2);
});
test('Active directory retains Mậu Thân and omits retired profiles',()=>{
 assert.ok(operatingStore({name:'Mậu Thân'}));
 for(const name of ['Lấp Vò','Tân Châu','Cờ Đỏ 2','Phú Hòa']) assert.ok(!operatingStore({data:{name}}));
 assert.ok(!operatingStore({id:'a',historical_only:true}));
});

test('Permission service error cannot be treated as a denied role',async()=>{
 await assert.rejects(loadKymonRole({rpc:()=>({abortSignal:()=>({error:{message:'offline'}})})}),/quyền Website Kỳ Môn/);
 const api=createKymonApi({});
 assert.equal(api.brandId,'kymon');
 assert.equal(api.orderMenu,undefined);
});

test('A failed write is not retried and a cancelled read stays cancelled',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async (url,init)=>{calls.push(init);throw Error('offline')});
 const url='https://example.invalid/rest/v1/mock';
 await assert.rejects(boundedFetch(url,{method:'POST'}));
 assert.equal(calls.length,1);assert.equal(calls[0].signal,undefined);
 const controller=new AbortController();controller.abort();
 await assert.rejects(boundedFetch(url,{signal:controller.signal}));
 assert.equal(calls[1].signal.aborted,true);
});

test('Backup inspection verifies manifest and checksum without restoring',()=>{
 const raw=JSON.stringify({project_ref:'stxymyjwxdtfxkvmsgmz',format_version:2,tables:{feedbacks:[{id:'1'}],stores:[]}});
 const run={checksum:hash(raw),counts:{stores:0,feedbacks:1}};
 assert.equal(inspectArchive(raw,run).tables.feedbacks.length,1);
 assert.throws(()=>inspectArchive(raw+' ',run),/Checksum/);
 assert.throws(()=>inspectArchive(raw,{...run,counts:{feedbacks:0,stores:0}}),/không khớp/);
 assert.throws(()=>inspectArchive(raw,{...run,counts:{feedbacks:1}}),/không khớp/);
});

test('Deployments run tests before build and retain the backup schedule',()=>{
 const config=JSON.parse(readFileSync('vercel.json','utf8'));
 assert.match(config.buildCommand,/^npm test && npm run build$/);
 assert.ok(config.crons.some(c=>c.path==='/api/backup-cron'&&c.schedule==='0 20 * * *'));
});

test('The archive verification path is read-only and returns counts only',()=>{
 const code=readFileSync('api/backup.js','utf8');
 const verify=code.slice(code.indexOf("if(action==='verify'"),code.indexOf("if(action==='restore'"));
 assert.match(verify,/&&user\)/);
 assert.match(verify,/readArchive\(run\)/);
 assert.match(verify,/json\(\{tables:tables.length,rows:/);
 assert.doesNotMatch(verify,/runBackup\(|dbRpc\(|feedback_restore_snapshot/);
});
