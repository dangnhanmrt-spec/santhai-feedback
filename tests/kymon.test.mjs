import test from 'node:test';
import assert from 'node:assert/strict';
import { createKymonApi, loadKymonRole } from '../src/website/kymon.js';
import { emptyStore, validateStore } from '../src/website/model.js';

test('Kỳ Môn uses only explicit brand access, including accounts without SanThai',async()=>{
 const check=data=>loadKymonRole({rpc(name){
   assert.equal(name,'website_my_brands');
   return {abortSignal:()=>({data})};
 }});
 assert.equal(await check([{id:'santhai',role:'admin'}]),null);
 assert.equal(await check([{id:'kymon',role:'owner'}]),null);
 for(const role of ['viewer','admin','editor']) assert.equal(await check([{id:'kymon',role}]),role);
 assert.equal(await check([{id:'santhai',role:'admin'},{id:'kymon',role:'viewer'}]),'viewer');
});

test('Store, image, history and permission requests stay within Kỳ Môn',async()=>{
 const calls=[];
 let data={id:'other'};
 const builder={};
 for(const op of ['select','update','insert','eq','order','range','maybeSingle']) {
   builder[op]=(...args)=>{calls.push([op,...args]);return builder;};
 }
 builder.then=ok=>ok({data});
 const api=createKymonApi({
   from(table){calls.push(['from',table]);return builder;},
   rpc(name,params){calls.push([name,params]);return {data:null};},
   storage:{from(bucket){
     assert.equal(bucket,'website-brand-assets');
     return {upload(path){assert.match(path,/^kymon\/other\/.+\.jpg$/);return {data:null};},
       getPublicUrl:path=>({data:{publicUrl:path}})};
   }}
 });
 const row={id:'other',brand_id:'kymon',version:4};
 for(const [method,args,table] of [
   ['loadStores',[],'store_profiles'],['loadMenus',[],'menus'],['access',[],'access'],
   ['history',[0,{}],'activity'],['saveStore',[row,{}],'store_profiles'],['saveMenu',[row,[]],'menus']
 ]) {
   calls.length=0;await api[method](...args);
   assert.deepEqual(calls[0],['from','website_brand_'+table]);
   const eq=calls.filter(c=>c[0]==='eq');
   assert.deepEqual(eq[0],['eq','brand_id','kymon']);
   if(method.startsWith('save')) assert.deepEqual(eq.slice(1),[['eq','id','other'],['eq','version',4]]);
 }
 calls.length=0;
 await api.saveStore({},{});await api.createMenu('other','Menu');
 for(const insert of calls.filter(c=>c[0]==='insert'))assert.equal(insert[1].brand_id,'kymon');
 await api.grant('TEST@example.org','viewer');
 assert.deepEqual(calls.at(-1),['website_grant_brand_access',{p_brand:'kymon',p_email:'test@example.org',p_role:'viewer'}]);
 await api.upload({type:'image/jpeg',size:100},'other');
 await assert.rejects(api.upload({type:'image/jpeg',size:100},'../santhai'));
 await assert.rejects(api.saveMenu({id:'other'},[]));
 await assert.rejects(api.saveStore({...row,brand_id:'santhai'},{}));
 data=null;
 await assert.rejects(api.saveMenu(row,[]),/Tải lại/);
});

test('Custom menu groups do not change SanThai validation',()=>{
 const store={...emptyStore(),name:'Test',region:'Cần Thơ',address:'Test',lat:10,lng:105,maps_url:'https://maps.app.goo.gl/test',menu_group:'menu-tphcm'};
 assert.equal(validateStore(store,{'menu-tphcm':'Menu TPHCM'}).menu_group,'menu-tphcm');
 assert.throws(()=>validateStore(store));
 assert.equal(validateStore({...store,menu_group:'central'}).menu_group,'central');
});