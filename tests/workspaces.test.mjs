import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

// Render the real components in memory. No session, storage or network access.
const req=createRequire(import.meta.url);
const result=await build({
 stdin:{contents:`
  export {default as Website,MenuManager,StoreForm,ImageMenus} from './src/website/WebsiteApp.jsx';
  export {ModuleSwitcher,CompactOverview,BackupPanel} from './src/audit/Workspace.jsx';
  export {default as Audit} from './src/audit/AuditApp.jsx';
  export {default as Root,InputFeedback} from './src/App.jsx';
 `,resolveDir:process.cwd(),loader:'jsx'},
 bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',external:['react','react/*'],loader:{'.css':'empty'},
 plugins:[{name:'isolated',setup(b){
   b.onLoad({filter:/[\\/]WebsiteApp\.jsx$/},({path})=>({
     contents:readFileSync(path,'utf8')+'\nexport {MenuManager,ImageMenus,StoreForm};',loader:'jsx'
   }));
   b.onLoad({filter:/[\\/]App\.jsx$/},({path})=>({
     contents:readFileSync(path,'utf8')
       .replace('setUser] = useState(undefined)','setUser] = useState(window.fixture.user)')
       .replace('setUserRole] = useState(null)','setUserRole] = useState(window.fixture.role)')
       .replace('setAccess] = useState({})','setAccess] = useState(window.fixture.access)')
       .replace('setAuthChecking] = useState(true)','setAuthChecking] = useState(false)')
       +'\nexport {InputFeedback};',loader:'jsx'
   }));
   b.onLoad({filter:/supabaseAuth\.js$/},()=>({contents:'export const supabase={},signInWithGoogle=null,signOut=null,getSession=null,onAuthChange=null,checkEmailAccess=null;'}));
   b.onLoad({filter:/InternalApps\.jsx$/},()=>({contents:'export default function InternalApps(){return null}'}));
 }}]
});
const mod={exports:{}};
new Function('module','exports','require',result.outputFiles[0].text)(mod,mod.exports,req);
const {Website,MenuManager,StoreForm,ImageMenus,ModuleSwitcher,CompactOverview,Audit,InputFeedback,BackupPanel}=mod.exports;
const html=(type,props)=>renderToStaticMarkup(createElement(type,props));
const api={brandId:'kymon'},user={email:'user@example.org'},owner={email:'dangnhan.mrt@gmail.com'};
const groups={other:'Menu chung','menu-tphcm':'Menu TPHCM'};
const menus=Object.entries(groups).map(([id,name])=>({id,name,images:[],updated_at:'2026-12-23T00:00:00Z'}));
const ctx={rows:[],stores:[],feedbacks:[],internalStores:[],menus,api,user,editable:true,role:'admin'};
const access={feedback:'admin',audit:'admin',website:'admin',kymon:'admin'};

test('Owner sees each destination, brand-only accounts never see SanThai controls',()=>{
 const nav=html(ModuleSwitcher,{user:owner,access});
 for(const name of ['Tổng quan','Feedback khách hàng','Audit nội bộ','Website cửa hàng','Website Kỳ Môn','Sao lưu'])assert.ok(nav.includes(name));
 const only=html(ModuleSwitcher,{user,access:{kymon:'viewer'}});
 assert.match(only,/Website Kỳ Môn/);
 assert.doesNotMatch(only,/Website cửa hàng|Sao lưu|Audit nội bộ|Feedback khách hàng/);
 assert.doesNotMatch(html(ModuleSwitcher,{user,access:{website:'admin'}}),/Kỳ Môn|Sao lưu/);
 const app=readFileSync('src/App.jsx','utf8');
 assert.match(app,/workspace\s*===\s*["']kymon["']\s*&&\s*access\.kymon/);
 assert.match(app,/api=\{kymonApi\}/);
});
test('Shared overview, Audit, Feedback and backup screens can render without live requests',()=>{
 const overview=html(CompactOverview,{...ctx,access});
 assert.match(overview,/Audit nội bộ/);assert.match(overview,/Mở Website Kỳ Môn/);
 const waiting=html(CompactOverview,{...ctx,access,ledgerReady:false,loadError:'offline'});
 assert.match(waiting,/Chưa có dữ liệu để tính/);assert.doesNotMatch(waiting,/Tổng feedback/);
 assert.match(html(Audit,ctx),/SanThai Audit/);
 assert.match(html(InputFeedback,{...ctx,userRole:'admin'}),/Nhập feedback mới/);
 assert.doesNotMatch(html(InputFeedback,{...ctx,userRole:'viewer'}),/Thêm feedback|Nhập feedback mới/);
 assert.match(html(BackupPanel,{}),/Sao lưu tự động/);
});
test('Separate site links, Kỳ Môn menu without an image, and SanThai ordering remain available',()=>{
 const km=html(Website,ctx);
 assert.match(km,/Website Kỳ Môn/);assert.match(km,/trasuakymon.com/);assert.doesNotMatch(km,/trasuasanthai|Phân quyền/);
 assert.match(html(Website,{...ctx,user:owner}),/Phân quyền/);
 const st=html(Website,{...ctx,api:undefined});
 assert.match(st,/trasuasanthai.com/);assert.doesNotMatch(st,/Kỳ Môn/);
 const menu=html(MenuManager,ctx);
 assert.match(menu,/Menu TPHCM/);assert.match(menu,/Chưa có ảnh/);assert.match(menu,/Menu chung/);
 assert.doesNotMatch(menu,/Menu đặt hàng|Miền Trung/);
 assert.doesNotMatch(html(MenuManager,{...ctx,editable:false}),/Cập nhật menu|Thêm nhóm menu/);
 const santhai=html(MenuManager,{...ctx,api:{}});
 assert.match(santhai,/Menu đặt hàng/);assert.match(santhai,/Menu hình ảnh/);
 assert.match(html(ImageMenus,{...ctx,api:{},menus:[{...menus[0],id:'central'}]}),/Miền Trung/);
 const row={id:'abc',data:{apps:[],menu_group:'other',region:'CẦN THƠ',name:'Test'}};
 const form=html(StoreForm,{...ctx,groups,kymon:true,row});
 assert.match(form,/Menu TPHCM/);assert.doesNotMatch(form,/SanThai|Liên kết cửa hàng nội bộ/);
 assert.match(html(StoreForm,{...ctx,api:{},row}),/Liên kết cửa hàng nội bộ/);
});

test('Feedback viewer can read an active store and has no edit controls',()=>{
 const props={...ctx,stores:[{id:'A',name:'Demo',region_id:'ct'}],
   feedbacks:[{id:'F1',storeId:'A',errorType:'Test',date:'2026-12-23',note:'Example'}]};
 const viewer=html(InputFeedback,{...props,userRole:'viewer'});
 assert.match(viewer,/Example/);assert.doesNotMatch(viewer,/>Xóa<|>Sửa</);
 const admin=html(InputFeedback,{...props,userRole:'admin'});
 assert.match(admin,/>Sửa</);assert.match(admin,/>Xóa</);
});

test('Store counts stay pending until Audit and both websites finish loading',()=>{
 const audit=html(Audit,ctx);
 assert.match(audit,/Đang tải cửa hàng…/);
 assert.doesNotMatch(audit,/0 cửa hàng/);
 for(const api of [undefined,{brandId:'kymon'}]){
   const site=html(Website,{...ctx,api});
   assert.doesNotMatch(site,/0 đang hiển thị|0 đang ẩn/);
 }
});
test('Authenticated root mounts all six routes after session resolution',()=>{
 const prior=globalThis.window;
 try {
  for(const [route,label] of Object.entries({feedback:'Đang tải dữ liệu feedback',overview:'Tổng quan chất lượng',audit:'SanThai Audit',website:'trasuasanthai.com',kymon:'trasuakymon.com',backup:'Sao lưu tự động'})){
   globalThis.window={location:{hash:'#'+route},fixture:{user:{...owner,id:'fixture'},role:'admin',access}};
   assert.ok(html(mod.exports.Root,{}).includes(label),route);
  }
 } finally {if(prior===undefined)delete globalThis.window;else globalThis.window=prior;}
});
