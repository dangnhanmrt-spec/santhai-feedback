import {RegionField, AddMenu, KymonPermissions} from './KymonTools.jsx';
import {operatingStore} from '../operatingStores.js';
import {Fragment,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {websiteApi} from './api.js';
import {MENU_GROUPS,REGIONS,emptyStore,normalize,methods,validateStore} from './model.js';
import WebsiteHistory from './WebsiteHistory.jsx';
import AccountPermissions, {AccountPermissionDetail} from '../access/AccountPermissions.jsx';
import './website.css';
import CentralMenu from './CentralMenu.jsx';

const OWNER='dangnhan.mrt@gmail.com';
const date=t=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
function Notice({error,children}){return children?<div className={'audit-message '+(error?'error':'success')} role={error?'alert':'status'}>{children}</div>:null;}
function Dialog({title,onClose,children,busy=false,className=''}){
 const ref=useRef(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{const previous=document.activeElement;const node=ref.current;node.showModal();const onCancel=e=>{e.preventDefault();close.current();};node.addEventListener('cancel',onCancel);const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{node.removeEventListener('cancel',onCancel);node.close();document.body.style.overflow=overflow;previous?.focus();};},[]);
 return <dialog ref={ref} className={'wa-dialog audit-app '+className} aria-labelledby="wa-dialog-title" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}><div className="wa-dialog-heading"><h2 id="wa-dialog-title">{title}</h2><button type="button" className="wa-close" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button></div>{children}</dialog>;
}
export default function WebsiteApp({user,role,onSignOut,internalStores=[],api=websiteApi}){
 const [tab,setTab]=useState('stores'),[rows,setRows]=useState([]),[menus,setMenus]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [query,setQuery]=useState(''),[region,setRegion]=useState(''),[status,setStatus]=useState(''),[editing,setEditing]=useState(null),[visibility,setVisibility]=useState(null),[busy,setBusy]=useState(false);
 const storeToolbar=useRef(null),pinMarker=useRef(null),[toolbarHeight,setToolbarHeight]=useState(84),[toolbarStuck,setToolbarStuck]=useState(false);
 useEffect(()=>{
  const node=storeToolbar.current;if(!node)return;
  const measure=()=>setToolbarHeight(Math.ceil(node.getBoundingClientRect().height));
  const observer=new ResizeObserver(measure);observer.observe(node);measure();
  return()=>observer.disconnect();
 },[tab]);
 useEffect(()=>{
  const node=pinMarker.current;if(!node){setToolbarStuck(false);return;}
  const observer=new IntersectionObserver(([entry])=>setToolbarStuck(!entry.isIntersecting&&entry.boundingClientRect.top<0));
  observer.observe(node);return()=>observer.disconnect();
 },[tab]);
 const kymon=api.brandId==='kymon';
 const groups=kymon?Object.fromEntries(menus.map(m=>[m.id,m.name])):MENU_GROUPS;
 const editable=['admin','editor'].includes(role);
 const revision=useRef(0);
 const [readError,setReadError]=useState('');
 const refresh=useCallback(async()=>{
   const seq=++revision.current;
   setLoading(true);setError('');setReadError('');
   try{
     const [s,m]=await Promise.all([api.loadStores(),api.loadMenus()]);
     if(seq!==revision.current)return;
     setRows(kymon?s:s.filter(operatingStore));setMenus(m);
   }catch(e){
     if(seq===revision.current)setReadError('Chưa tải được dữ liệu website. '+e.message);
   }finally{if(seq===revision.current)setLoading(false);}
 },[api,kymon]);
 useEffect(()=>{refresh();return()=>{++revision.current;};},[refresh]);
 const filtered=useMemo(()=>rows.filter(r=>(!query||normalize(r.data.name+' '+r.data.address).includes(normalize(query)))&&(!region||r.data.region===region)&&(status===''||r.data.visible===(status==='shown'))),[rows,query,region,status]);
 async function changeVisibility(){setBusy(true);setError('');try{await api.saveStore(visibility,{...visibility.data,visible:!visibility.data.visible},visibility.internal_store_id);setMessage((visibility.data.visible?'Đã ẩn ':'Đã hiển thị ')+visibility.data.name+' trên website.');setVisibility(null);await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}
 const shown=rows.filter(r=>r.data.visible).length;
 return <main className="audit-app wa-app" style={{'--wa-store-toolbar-height':toolbarHeight+'px'}}>
  <header className="audit-header"><div className="audit-title"><div><div className="audit-logo">{kymon?'Website Kỳ Môn':'Website cửa hàng'}</div><div className="audit-muted">Quản lý nội dung trên {kymon?'trasuakymon.com':'trasuasanthai.com'}</div></div><div className="audit-account"><div><div className="audit-muted">{user.email}</div><span className="audit-role">{kymon&&role==='admin'?'Quản trị thương hiệu':editable?'Chỉnh sửa nội dung':'Chỉ xem'}</span></div><button className="audit-btn" onClick={onSignOut}>Đăng xuất</button></div></div><nav className="audit-tabs" aria-label="Quản lý website">{[['stores','Cửa hàng'],['menus','Menu'],['history','Lịch sử chỉnh sửa'],...(user.email===OWNER?[['access','Phân quyền']]:[])].map(([id,label])=><button key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);setMessage('');setError('');}}>{label}</button>)}</nav></header>
  <Notice error>{error}</Notice><Notice>{message}</Notice>
  {readError&&<div className="audit-message error" role="alert">{readError} <button className="audit-btn" onClick={refresh}>Tải lại</button></div>}
  {!readError&&tab==='stores'&&<>
   <div className="audit-page-heading"><div><h1>Danh sách cửa hàng</h1><div className="audit-muted">{loading?'Đang tải…':shown+' đang hiển thị · '+(rows.length-shown)+' đang ẩn'}</div></div><div className="audit-inline"><a className="audit-btn" href={kymon?'https://trasuakymon.com/':'https://trasuasanthai.com/'} target="_blank" rel="noreferrer">Mở website ↗</a><button className="audit-btn" onClick={refresh} disabled={loading}>Tải lại</button>{editable&&!loading&&(!kymon||menus.length>0)&&<button className="audit-btn primary" onClick={()=>setEditing(kymon?{brand_id:'kymon',data:{...emptyStore(),menu_group:groups.other?'other':menus[0]?.id||''}}:{data:emptyStore()})}>+ Thêm cửa hàng</button>}</div></div>
   <div ref={pinMarker} className="wa-pin-marker" aria-hidden="true"/><section ref={storeToolbar} className={'audit-filter-panel wa-store-toolbar'+(toolbarStuck?' is-stuck':'')} aria-label="Tìm và lọc cửa hàng"><div className="audit-filters"><label className="audit-search">Tìm cửa hàng<input type="search" placeholder="Tên cửa hàng hoặc địa chỉ" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>Khu vực<select value={region} onChange={e=>setRegion(e.target.value)}><option value="">Tất cả khu vực</option>{[...new Set(rows.map(r=>r.data.region))].sort((a,b)=>a.localeCompare(b,'vi')).map(r=><option key={r}>{r}</option>)}</select></label><label>Hiển thị website<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tất cả trạng thái</option><option value="shown">Đang hiển thị</option><option value="hidden">Đang ẩn</option></select></label></div><div className="audit-filter-summary">{loading?'Đang tải dữ liệu...':`${filtered.length} / ${rows.length} cửa hàng`}{(query||region||status)&&<button className="audit-link" onClick={()=>{setQuery('');setRegion('');setStatus('');}}>Xóa bộ lọc</button>}</div></section>
   {loading?<div className="audit-empty" role="status">Đang tải cửa hàng...</div>:<div className="audit-scroll wa-directory"><table className="audit-table wa-store-table"><caption className="wa-sr-only">Danh sách hồ sơ cửa hàng trên website</caption><thead><tr><th className="wa-store-identity">Cửa hàng / địa chỉ</th><th>Khu vực</th><th>Đặt đơn / liên hệ</th><th>Menu áp dụng</th><th>Hiển thị</th><th>Thao tác</th></tr></thead><tbody>{filtered.map(row=><tr key={row.id} className={row.data.visible?'':'wa-row-hidden'}><td className="wa-store-identity"><button className="wa-store-name" onClick={()=>setEditing(row)}>{row.data.name}</button><span className="wa-cell-sub wa-store-address">{row.data.address}</span></td><td><span className="wa-region-label">{row.data.region}</span></td><td><div className="wa-methods">{(methods(row.data).length?methods(row.data):['Mua tại cửa hàng']).map(m=><span key={m}>{m}</span>)}</div>{row.data.phone&&<a className="wa-table-phone" href={'tel:'+row.data.phone.replace(/\D/g,'')}>{row.data.phone}</a>}{row.data.apps?.filter(a=>a.note).map((a,i)=><span className="wa-cell-sub" key={i}>{a.name}: {a.note}</span>)}</td><td><span className={'wa-menu-label '+row.data.menu_group}>{groups[row.data.menu_group]}</span></td><td><span className={'audit-pill '+(row.data.visible?'good':'wa-neutral')}>{row.data.visible?'Đang hiện':'Đang ẩn'}</span></td><td><div className="wa-row-actions"><button className="audit-btn" aria-label={(editable?'Chỉnh sửa ':'Xem chi tiết ')+row.data.name} onClick={()=>setEditing(row)}>{editable?'Chỉnh sửa':'Xem chi tiết'}</button>{editable&&<button className="audit-link" aria-label={(row.data.visible?'Ẩn khỏi website ':'Hiển thị website ')+row.data.name} onClick={()=>setVisibility(row)}>{row.data.visible?'Ẩn khỏi website':'Hiển thị website'}</button>}</div><span className="wa-cell-sub wa-updated">{date(row.updated_at)}</span></td></tr>)}{!filtered.length&&<tr><td colSpan="6" className="audit-empty">{error?'Chưa tải được danh sách. Bấm Tải lại để thử lại.':'Không có cửa hàng phù hợp.'}</td></tr>}</tbody></table></div>}

  </>}
  {!readError&&tab==='menus'&&<MenuManager rows={rows} menus={menus} loading={loading} editable={editable} api={api} onSaved={async()=>{setMessage('Đã cập nhật menu. Website sẽ tự tải nội dung mới.');await refresh();}}/>}
  {!readError&&tab==='history'&&<WebsiteHistory api={api} groups={groups} stores={rows} Dialog={Dialog}/>}
  {tab==='access'&&user.email===OWNER&&(kymon?<KymonPermissions api={api}/>:<Permissions api={api}/>)}
  {editing&&<StoreForm key={editing.id||'new'} row={editing} groups={groups} kymon={kymon} rows={rows} internalStores={internalStores} editable={editable} api={api} onClose={()=>setEditing(null)} onSaved={async r=>{setEditing(null);setMessage('Đã lưu '+r.data.name+'. '+(r.data.visible?'Nội dung đã được xuất bản lên website.':'Cửa hàng đang ẩn trên website.'));await refresh();}}/>}
  {visibility&&<Dialog title={visibility.data.visible?'Ẩn cửa hàng khỏi website':'Hiển thị cửa hàng trên website'} busy={busy} onClose={()=>{if(!busy)setVisibility(null);}}><div className="wa-dialog-body"><p><strong>{visibility.data.name}</strong> sẽ {visibility.data.visible?'không còn xuất hiện':'xuất hiện'} trong danh sách và kết quả tìm cửa hàng gần nhất.</p><p className="audit-muted">Dữ liệu Feedback và Audit của cửa hàng được giữ nguyên.</p><Notice error>{error}</Notice></div><footer className="wa-footer"><button className="audit-btn" disabled={busy} onClick={()=>setVisibility(null)}>Hủy</button><button className="audit-btn primary" disabled={busy} onClick={changeVisibility}>{busy?'Đang lưu...':visibility.data.visible?'Ẩn cửa hàng':'Hiển thị cửa hàng'}</button></footer></Dialog>}
 </main>;
}
function StoreForm({row,rows,internalStores,groups=MENU_GROUPS,kymon=false,editable,api,onSaved,onClose}){
 const [d,setD]=useState(()=>structuredClone(row.data)),[internalId,setInternalId]=useState(row.internal_store_id||''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const original=JSON.stringify([row.data,row.internal_store_id||'']);const dirty=JSON.stringify([d,internalId])!==original;
 const set=(key,value)=>setD(old=>({...old,[key]:value}));
 function close(){if(!busy&&(!dirty||window.confirm('Anh chưa lưu thay đổi. Đóng và bỏ các thay đổi này?')))onClose();}
 useEffect(()=>{if(!dirty)return;const guard=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[dirty]);
 async function save(e){e.preventDefault();if(!editable||busy)return;setError('');try{const data=validateStore(d,groups);setBusy(true);const saved=await api.saveStore(row,data,internalId);await onSaved(saved);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const available=internalStores.filter(s=>s.id===internalId||!rows.some(r=>r.internal_store_id===s.id));
 return <Dialog className="wa-store-dialog" title={row.id?(editable?'Chỉnh sửa cửa hàng':'Chi tiết cửa hàng'):'Thêm cửa hàng'} busy={busy} onClose={close}>
  <form className="wa-store-form" onSubmit={save}>
   <div className="wa-store-layout">
    <div className="wa-store-fields">
     <Notice error>{error}</Notice>
     <fieldset disabled={!editable||busy}>
      <section className="wa-editor-section" aria-labelledby="wa-public-info">
       <h3 id="wa-public-info">Thông tin công khai</h3>
       <div className="wa-form-grid">
        <label>Tên hiển thị *<input required maxLength={120} autoFocus value={d.name} onChange={e=>set('name',e.target.value)}/></label>
        {kymon?<RegionField value={d.region} onChange={v=>set('region',v)} rows={rows} editable={editable}/>:<label>Khu vực *<select required value={d.region} onChange={e=>{set('region',e.target.value);set('menu_group',['ĐÀ NẴNG','THÀNH PHỐ HUẾ'].includes(e.target.value)?'central':'other');}}><option value="">Chọn khu vực</option>{[...new Set([...REGIONS,d.region].filter(Boolean))].map(r=><option key={r}>{r}</option>)}</select></label>}
        <label className="wa-full">Địa chỉ *<textarea rows={2} required maxLength={500} value={d.address} onChange={e=>set('address',e.target.value)}/></label>
       </div>
      </section>
      <section className="wa-editor-section" aria-labelledby="wa-order-info">
       <h3 id="wa-order-info">Đặt đơn và liên hệ</h3>
       <div className="wa-choice-grid">
        <label className="audit-checkbox wa-order-choice"><input type="checkbox" checked={d.delivery} onChange={e=>set('delivery',e.target.checked)}/>Giao tận nơi</label>
        <label className="audit-checkbox wa-order-choice"><input type="checkbox" checked={d.pickup} onChange={e=>set('pickup',e.target.checked)}/>Đặt trước, ghé lấy</label>
       </div>
       <p className="audit-muted wa-order-hint">Mua tại cửa hàng luôn có sẵn.{!kymon&&' Zalo dùng tài khoản SanThai chung.'}</p>
       <div className="wa-form-grid">
        <label>Hotline riêng<input type="tel" maxLength={32} placeholder="Để trống nếu không có" value={d.phone} onChange={e=>set('phone',e.target.value)}/><span className="audit-muted">Hiển thị công khai cùng nút gọi cửa hàng.</span></label>
        <label>Menu áp dụng<select value={d.menu_group} onChange={e=>set('menu_group',e.target.value)}>{Object.entries(groups).map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label>
       </div>
       <label className="audit-checkbox wa-publish-choice"><input type="checkbox" checked={d.visible} onChange={e=>set('visible',e.target.checked)}/>Hiển thị cửa hàng trên website</label>
      </section>
      <section className="wa-editor-section" aria-labelledby="wa-app-info">
       <div className="wa-name-row"><h3 id="wa-app-info">App giao hàng</h3>{editable&&<button type="button" className="audit-btn" disabled={d.apps.length>=12} onClick={()=>set('apps',[...d.apps,{name:'',note:''}])}>+ Thêm app</button>}</div>
       <p className="audit-muted wa-section-hint">Hiển thị sau các phương thức đặt đơn khác.</p>
       {!d.apps.length&&<p className="audit-muted">Chưa có app giao hàng.</p>}
       {d.apps.map((a,i)=><div className="wa-app-row" key={i}>
        <label>Tên app<input required maxLength={60} list="wa-app-names" value={a.name} onChange={e=>set('apps',d.apps.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></label>
        <label>Ghi chú<input maxLength={300} placeholder="Ví dụ: Không nhận đơn sau 19:30" value={a.note} onChange={e=>set('apps',d.apps.map((x,j)=>j===i?{...x,note:e.target.value}:x))}/></label>
        {editable&&<button type="button" className="wa-close" aria-label={'Xóa app '+(a.name||i+1)} onClick={()=>set('apps',d.apps.filter((_,j)=>j!==i))}>×</button>}
       </div>)}
       <datalist id="wa-app-names">{['SHIPPING','ShopeeFood','GrabFood','VILL','247','HOẢ TỐC 247','GODI'].map(n=><option key={n} value={n}/>)}</datalist>
      </section>
      <section className="wa-editor-section" aria-labelledby="wa-location-info">
       <h3 id="wa-location-info">Vị trí và liên kết</h3>
       <div className="wa-form-grid">
        <label className="wa-full">Link Google Maps *<input type="url" required value={d.maps_url} maxLength={2000} onChange={e=>set('maps_url',e.target.value)}/></label>
        <label className="wa-full">Plus Code<input value={d.plus_code} maxLength={200} placeholder="Ví dụ: 2QQM+GC Ninh Kiều, Cần Thơ" onChange={e=>set('plus_code',e.target.value)}/><span className="audit-muted">Ưu tiên Plus Code để tìm cửa hàng gần nhất; để trống sẽ dùng tọa độ.</span></label>
        <label>Vĩ độ *<input type="number" step="any" required min="8" max="24" value={d.lat} onChange={e=>set('lat',e.target.value)}/></label>
        <label>Kinh độ *<input type="number" step="any" required min="100" max="115" value={d.lng} onChange={e=>set('lng',e.target.value)}/></label>
        {!kymon&&<label className="wa-full wa-internal-link">Liên kết cửa hàng nội bộ<select value={internalId} onChange={e=>setInternalId(e.target.value)}><option value="">Hồ sơ website riêng</option>{!available.some(s=>s.id===internalId)&&internalId&&<option value={internalId}>{internalId}</option>}{available.map(s=><option key={s.id} value={s.id}>{s.name} - {s.id}</option>)}</select><span className="audit-muted">Chỉ để đối chiếu mã. Tên và trạng thái nội bộ được quản lý riêng.</span></label>}
       </div>
      </section>
     </fieldset>
    </div>
    <aside className="wa-store-sidebar" aria-labelledby="wa-store-preview-title">
     <div className="wa-preview">
      <div className="wa-preview-title"><h3 id="wa-store-preview-title">Tóm tắt công khai</h3><span className={'audit-pill '+(d.visible?'good':'wa-neutral')}>{d.visible?'Sẽ hiển thị':'Đang ẩn'}</span></div>
      <strong>{d.name||'Tên cửa hàng'}</strong>
      <span className="wa-preview-address">{d.address||'Địa chỉ cửa hàng'}</span>
      <div className="wa-methods"><span>Mua tại cửa hàng</span>{d.delivery&&<span>Giao tận nơi</span>}{d.pickup&&<span>Đặt trước, ghé lấy</span>}</div>
      {d.phone&&<div className="wa-preview-contact"><span>Hotline cửa hàng</span><strong>{d.phone}</strong></div>}
      <div className="wa-preview-contact"><span>Menu áp dụng</span><strong>{groups[d.menu_group]}</strong></div>
      {d.apps.length>0&&<div className="wa-preview-apps"><span className="wa-preview-apps-label">App giao hàng</span>{d.apps.map((a,i)=><div key={i}><strong>{a.name||'Chưa nhập tên app'}</strong>{a.note&&<span>{a.note}</span>}</div>)}</div>}
      <span className="audit-muted wa-preview-caption">Tóm tắt nội dung của “Xem menu & đặt đơn”. Bố cục website khách được giữ riêng.</span>
     </div>
    </aside>
   </div>
   <footer className="wa-footer"><span className="audit-muted" role="status">{editable?(dirty?'Có thay đổi chưa lưu. Lưu sẽ cập nhật website.':'Chưa có thay đổi.'):'Chế độ chỉ xem'}</span><button type="button" className="audit-btn" disabled={busy} onClick={close}>{editable?'Hủy':'Đóng'}</button>{editable&&<button className="audit-btn primary" disabled={busy||!dirty}>{busy?'Đang lưu...':'Lưu thay đổi'}</button>}</footer>
  </form>
 </Dialog>;
}
function MenuManager(props){
 const [section,setSection]=useState('order')
 if(props.api.brandId==='kymon')return <ImageMenus {...props}/>;
 return <><div className="mt-nav" role="group" aria-label="Loại menu">
 {['order','images'].map((key,i)=><button className="audit-btn" key={key} aria-pressed={section===key} onClick={()=>setSection(key)}>{i?'Menu hình ảnh':'Menu đặt hàng'}</button>)}
 </div>
 {section==='order'?<CentralMenu {...props} Dialog={Dialog}/>:<ImageMenus {...props}/>}</>
}
function ImageMenus({rows,menus,loading,editable,api,onSaved}){
 const [editing,setEditing]=useState(null);
 return <><div className="audit-page-heading"><div><h1>Menu cửa hàng</h1><div className="audit-muted">Thay ảnh theo nhóm, tự áp dụng cho các cửa hàng cùng nhóm.</div></div>{api.brandId==='kymon'&&editable&&!loading&&<AddMenu menus={menus} api={api} onSaved={onSaved}/>}</div><div className="audit-grid2">{menus.map(m=><section className="audit-panel wa-menu-card" key={m.id}><div className="wa-name-row"><h2>{api.brandId==='kymon'?m.name:MENU_GROUPS[m.id]}</h2><span className="audit-pill">{rows.filter(r=>r.data.menu_group===m.id&&r.data.visible).length} cửa hàng hiển thị</span></div>{m.images.length?<img src={m.images[0].src} alt={m.images[0].alt}/>:<div className="audit-empty">Chưa có ảnh</div>}<div className="audit-muted">{m.images.length} ảnh · Cập nhật {date(m.updated_at)}</div><div className="audit-inline">{m.images.length>0&&<a className="audit-btn" href={m.images[0].src} target="_blank" rel="noreferrer">Xem ảnh gốc ↗</a>}{editable&&<button className="audit-btn primary" onClick={()=>setEditing(m)}>Cập nhật menu</button>}</div></section>)}</div>{loading&&<div className="audit-empty">Đang tải menu...</div>}{editing&&<MenuEditor row={editing} api={api} onClose={()=>setEditing(null)} onSaved={async()=>{setEditing(null);await onSaved();}}/>}</>;
}
function MenuEditor({row,api,onClose,onSaved}){
 const kymon=api.brandId==='kymon';
 const groupName=kymon?row.name:MENU_GROUPS[row.id];
 const [images,setImages]=useState(()=>row.images.map(i=>({...i}))),[error,setError]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const previews=useRef([]);useEffect(()=>()=>previews.current.forEach(URL.revokeObjectURL),[]);
 function close(){if(!busy&&(!dirty||window.confirm('Bỏ các thay đổi menu chưa lưu?')))onClose();}
 async function choose(e){const files=[...e.target.files];e.target.value='';if(!files.length)return;setError('');try{if(files.length>8)throw new Error('Tối đa 8 ảnh menu.');const added=[];for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('Chọn ảnh JPG, PNG hoặc WebP, tối đa 12 MB mỗi ảnh.');const url=URL.createObjectURL(file);previews.current.push(url);const size=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve({width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>reject(new Error('Không đọc được ảnh menu.'));img.src=url;});added.push({src:url,alt:(kymon?'Menu Kỳ Môn ':'Menu SanThai ')+groupName,...size,file});}setImages(added);setDirty(true);}catch(e){setError(e.message);}}
 async function save(){setError('');setBusy(true);try{const uploaded=[];for(const i of images){uploaded.push({src:i.file?await api.upload(i.file,row.id):i.src,alt:i.alt,width:i.width,height:i.height});}await api.saveMenu(row,uploaded);await onSaved();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <Dialog title={'Cập nhật menu - '+groupName} busy={busy} onClose={close}><div className="wa-dialog-body"><Notice error>{error}</Notice><label>Chọn ảnh menu mới<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={choose}/><span className="audit-muted">JPG, PNG hoặc WebP · Tối đa 8 ảnh, 12 MB mỗi ảnh. Chọn ảnh mới sẽ thay toàn bộ menu hiện tại của nhóm.</span></label>{images.map((i,index)=><div className="wa-upload-preview" key={i.src}><img src={i.src} alt={i.alt}/><div className="wa-name-row"><span>Trang {index+1} · {i.width} × {i.height}</span><div className="audit-inline"><button className="audit-btn" disabled={busy||index===0} aria-label={'Đưa trang '+(index+1)+' lên trước'} onClick={()=>{setImages(a=>{const n=[...a];[n[index-1],n[index]]=[n[index],n[index-1]];return n;});setDirty(true);}}>↑</button><button className="audit-btn" disabled={busy||images.length<=1} onClick={()=>{setImages(a=>a.filter((_,j)=>j!==index));setDirty(true);}}>Bỏ ảnh</button></div></div></div>)}<p className="audit-muted">Khách vẫn có thể phóng to và tải ảnh gốc về thiết bị.</p></div><footer className="wa-footer"><button className="audit-btn" disabled={busy} onClick={close}>Hủy</button><button className="audit-btn primary" disabled={busy||!dirty} onClick={save}>{busy?'Đang tải lên và lưu...':'Lưu menu'}</button></footer></Dialog>;
}
function Permissions({api}){
 const previous=email=>access.find(a=>a.email===email&&a.module==='website')?.role||'none';
 const [expanded,setExpanded]=useState('');
 const [members,setMembers]=useState([]),[access,setAccess]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[email,setEmail]=useState(''),[newRole,setNewRole]=useState('editor');
 async function refresh(){setError('');setLoading(true);try{const [m,a]=await Promise.all([api.members(),api.permissions()]);setMembers(m);setAccess(a);}catch(e){setError(e.message);}finally{setLoading(false);}}
 useEffect(()=>{refresh();},[api]);
 async function grant(email,role){setBusy(true);setError('');try{await api.grant(email,role,previous(email));await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function add(e){e.preventDefault();setError('');setBusy(true);try{const target=email.trim().toLowerCase();if(target===OWNER)throw new Error('Tài khoản chủ hệ thống đã có quyền quản trị.');if(!members.some(m=>m.email===target))await api.addMember(target);await api.grant(target,newRole,previous(target));setEmail('');await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <><div className="audit-page-heading"><div><h1>Phân quyền website</h1><div className="audit-muted">Chỉ chủ hệ thống cấp quyền. Quyền Feedback và Audit được giữ riêng.</div></div></div><Notice error>{error}</Notice>{error&&<button className="audit-btn" disabled={busy||loading} onClick={refresh}>Tải lại phân quyền</button>}<form className="audit-panel" onSubmit={add}><h2>Thêm nhân sự</h2><div className="audit-filters" style={{padding:0}}><label className="audit-search">Email đăng nhập Google<input type="email" required placeholder="Email nhân sự" value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label><label>Quyền website<select value={newRole} onChange={e=>setNewRole(e.target.value)} disabled={busy}><option value="editor">Chỉnh sửa nội dung</option><option value="viewer">Chỉ xem</option></select></label><button className="audit-btn primary" disabled={busy||!email.trim()}>{busy?'Đang lưu...':'Cấp quyền'}</button></div><p className="audit-muted">Nhân sự đăng nhập bằng Google trên cùng ứng dụng. Quyền này chỉ áp dụng cho phần website.</p></form><section className="audit-panel"><div className="audit-scroll"><table className="audit-table access-table"><thead><tr><th>Tài khoản</th><th>Quyền Website</th><th>Quyền chi tiết</th></tr></thead><tbody>{members.map((m,index)=><Fragment key={m.email}><tr><td className="access-account">{m.email}{m.email===OWNER&&<span className="access-account-note">Chủ hệ thống</span>}</td><td><select aria-label={'Quyền website của '+m.email} disabled={busy||m.email===OWNER} value={access.find(a=>a.email===m.email&&a.module==='website')?.role||'none'} onChange={e=>grant(m.email,e.target.value)}><option value="none">Không truy cập</option><option value="viewer">Chỉ xem</option><option value="editor">Chỉnh sửa nội dung</option><option value="admin">Admin</option></select></td><td><AccountPermissions email={m.email} rows={access} detailsId={'access-website-'+index} expanded={expanded===m.email} onToggle={()=>setExpanded(expanded===m.email?'':m.email)}/></td></tr>{expanded===m.email&&<tr className="access-expanded-row"><td colSpan="3"><AccountPermissionDetail id={'access-website-'+index} email={m.email} rows={access}/></td></tr>}</Fragment>)}</tbody></table></div>{loading&&<p className="audit-muted">Đang tải phân quyền...</p>}</section></>;
}
