import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
const req=createRequire(import.meta.url);
const result=await build({
 entryPoints:['src/website/WebsiteApp.jsx'],bundle:true,write:false,platform:'node',format:'cjs',
 jsx:'automatic',external:['react','react/*'],loader:{'.css':'empty'},
 plugins:[{name:'isolated',setup(b){
  b.onLoad({filter:/WebsiteApp\.jsx$/},({path})=>({
    contents:readFileSync(path,'utf8')+'\nexport {MenuManager,ImageMenus,StoreForm};',loader:'jsx'
  }));
  b.onLoad({filter:/supabaseAuth\.js$/},()=>({contents:'export const supabase={};'}));
 }}]
});
const mod={exports:{}};
new Function('module','exports','require',result.outputFiles[0].text)(mod,mod.exports,req);
const {default:App,MenuManager,StoreForm,ImageMenus}=mod.exports;
const html=(type,props)=>renderToStaticMarkup(createElement(type,props));
const api={brandId:'kymon'},user={email:'user@example.org'};
const groups={other:'Menu chung','menu-tphcm':'Menu TPHCM'};
const menus=Object.entries(groups).map(([id,name])=>({id,name,images:[],updated_at:new Date().toISOString()}));
const ctx={rows:[],internalStores:[],menus,api,user,editable:true,role:'admin'};
let km=html(App,ctx);
assert.match(km,/Website Kỳ Môn/);assert.match(km,/trasuakymon.com/);assert.doesNotMatch(km,/trasuasanthai|Phân quyền/);
assert.doesNotMatch(html(App,{...ctx,role:'viewer'}),/Thêm cửa hàng/);
const st=html(App,{...ctx,api:undefined});
assert.match(st,/trasuasanthai.com/);assert.doesNotMatch(st,/Kỳ Môn/);
km=html(MenuManager,ctx);
assert.match(km,/Menu TPHCM/);assert.match(km,/Chưa có ảnh/);assert.match(km,/Menu chung/);
assert.doesNotMatch(km,/Menu đặt hàng|Miền Trung/);
assert.doesNotMatch(html(MenuManager,{...ctx,editable:false}),/Cập nhật menu|Thêm nhóm menu/);
const santhai=html(MenuManager,{...ctx,api:{}});
assert.match(santhai,/Menu đặt hàng/);assert.match(santhai,/Menu hình ảnh/);
assert.match(html(ImageMenus,{...ctx,api:{},menus:[{...menus[0],id:'central'}]}),/Miền Trung/);
const row={id:'abc',data:{apps:[],menu_group:'other',region:'CẦN THƠ',name:'Test'}};
const form=html(StoreForm,{...ctx,groups,kymon:true,row});
assert.match(form,/Menu TPHCM/);assert.doesNotMatch(form,/SanThai|Liên kết cửa hàng nội bộ/);
assert.match(html(StoreForm,{...ctx,api:{},row}),/Liên kết cửa hàng nội bộ/);
console.log('PASS KYMON + SANTHAI render checks');
