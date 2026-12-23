import {useEffect, useState} from 'react';
import {normalize} from './model.js';


function makeMenuId(name, menus = []) {
 const base=normalize(name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,32);
 const stem=/^[a-z]/.test(base)?base:`menu-${base||'chung'}`;
 const ids=new Set(menus.map(m=>m.id));
 let candidate=stem, suffix=2;
 while(ids.has(candidate))candidate=`${stem}-${suffix++}`;
 return candidate;
}

export function normalizeRegion(value){return String(value||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleUpperCase('vi');}
export function RegionField({value,onChange,rows,editable}){
 const [adding,setAdding]=useState(false),[previous,setPrevious]=useState('');
 const regions=[...new Set([...rows.map(r=>r.data.region),adding?previous:value].map(normalizeRegion).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
 function add(){setPrevious(value);onChange('');setAdding(true);}
 function cancel(){onChange(previous);setAdding(false);}
 return <div className="wa-region-field">
  {adding?<>
   <label>Tên khu vực mới *<input required autoFocus maxLength={80} value={value} placeholder="Ví dụ: Hà Nội, TP. Hồ Chí Minh" onChange={e=>onChange(e.target.value)} aria-describedby="wa-region-help"/></label>
   <button type="button" className="audit-link" onClick={cancel}>Chọn khu vực đã có</button>
   <span id="wa-region-help" className="audit-muted">Khu vực mới được lưu khi anh lưu cửa hàng.</span>
  </>:<>
   <label>Khu vực *<select required value={normalizeRegion(value)} onChange={e=>onChange(e.target.value)}><option value="">Chọn khu vực</option>{regions.map(r=><option key={r} value={r}>{r}</option>)}</select></label>
   {editable&&<button type="button" className="audit-link" onClick={add}>+ Thêm khu vực</button>}
  </>}
 </div>;
}


export function AddMenu({menus, api, onSaved}) {
 const [name,setName]=useState(''), [adding,setAdding]=useState(false);
 const [error,setError]=useState(''), [busy,setBusy]=useState(false);
 async function submit(e) {
   e.preventDefault();
   if (busy) return;
   const label=name.trim();
   if (!label || menus.some(m=>normalize(m.name)===normalize(label))) {
     setError('Nhập tên nhóm menu khác với các nhóm đã có.');return;
   }
   setBusy(true);setError('');
   try {
     await api.createMenu(makeMenuId(label,menus),label);
     setName('');setAdding(false);await onSaved();
   } catch(e) {setError(e.message);} finally {setBusy(false);}
 }
 if (!adding) return <button className="audit-btn primary" onClick={()=>setAdding(true)}>+ Thêm nhóm menu</button>;
 return <form className="audit-panel" onSubmit={submit}>
   <div className="audit-inline">
     <label>Tên nhóm menu<input required autoFocus maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
     <button className="audit-btn primary" disabled={busy}>Thêm nhóm</button>
     <button type="button" className="audit-btn" disabled={busy} onClick={()=>{setName('');setError('');setAdding(false);}}>Hủy</button>
   </div>
   {error&&<div className="audit-message error" role="alert">{error}</div>}
 </form>;
}

const roles={viewer:'Chỉ xem',editor:'Chỉnh sửa nội dung',admin:'Quản trị thương hiệu',none:'Gỡ quyền'};
export function KymonPermissions({api}) {
 const [items,setItems]=useState([]), [email,setEmail]=useState(''), [role,setRole]=useState('viewer');
 const [busy,setBusy]=useState(true), [error,setError]=useState(''), [notice,setNotice]=useState('');
 async function refresh() {
   setBusy(true);setError('');
   try {setItems(await api.access());} catch(e){setError(e.message);} finally {setBusy(false);}
 }
 useEffect(()=>{refresh();},[api]);
 async function save(e) {
   e.preventDefault();
   const account=email.trim().toLowerCase();
   if (!account || busy || !window.confirm('Website Kỳ Môn · '+account+' · '+roles[role]+'?')) return;
   setBusy(true);setError('');setNotice('');
   try {
     await api.grant(account,role);
     setEmail('');setRole('viewer');setNotice('Đã cập nhật quyền Website Kỳ Môn cho '+account+'.');
     await refresh();
   } catch(e) {setError(e.message);} finally {setBusy(false);}
 }
 return <>
   <div className="audit-page-heading"><div><h1>Phân quyền Website Kỳ Môn</h1>
     <div className="audit-muted">Chỉ chủ hệ thống được cấp hoặc gỡ quyền. Chủ hệ thống luôn có quyền quản trị.</div></div>
     <button className="audit-btn" disabled={busy} onClick={refresh}>Tải lại</button>
   </div>
   <form className="audit-filter-panel" onSubmit={save}><div className="audit-filters">
     <label className="audit-search">Email<input type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
     <label>Quyền truy cập<select value={role} onChange={e=>setRole(e.target.value)}>{Object.entries(roles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <button className="audit-btn primary" disabled={busy}>Lưu quyền</button>
   </div></form>
   {error&&<div role="alert" className="audit-message error">{error}</div>}
   {notice&&<div role="status" className="audit-message success">{notice}</div>}
   <div className="audit-scroll"><table className="audit-table"><thead><tr><th>Email</th><th>Quyền Kỳ Môn</th><th>Thao tác</th></tr></thead>
   <tbody>{items.map(item=><tr key={item.email}><td>{item.email}</td><td>{roles[item.role]}</td>
    <td><button className="audit-btn" disabled={busy} onClick={()=>{setEmail(item.email);setRole(item.role);setNotice('');}}>Chỉnh sửa</button></td></tr>)}</tbody></table></div>
 </>;
}
