import {operatingStore} from '../operatingStores.js';
import {useEffect,useState} from 'react';
import {backupRequest,loadAudit} from './api.js';
import {monday,addDays,percent,summarize,vietnamDate} from './metrics.js';
import {Modal} from './AuditApp.jsx';
import './audit.css';
import {inAuditScope} from './storeScope.js';
import InternalApps from '../InternalApps.jsx';
import './module-switch.css';
export function ModuleSwitcher({access,user,selected,onSelect}) {
 const modules = [
  ['overview','Tổng quan'],
  ...(access.feedback ? [['feedback','Feedback khách hàng']] : []),
  ...(access.audit ? [['audit','Audit nội bộ']] : []),
  ...(access.website ? [['website','Website cửa hàng']] : []),
  ...(access.kymon ? [['kymon','Website Kỳ Môn']] : []),
 ];
 const labels = {overview:'Tổng quan chất lượng',feedback:'Feedback khách hàng',audit:'Audit nội bộ',website:'Quản lý website cửa hàng',kymon:'Website Kỳ Môn',backup:'Sao lưu & khôi phục'};
 return <div className="module-switch"><div className="module-switch-inner">
  <div className="module-launcher"><InternalApps currentId={selected} currentLabel={labels[selected]} identity={user.id} onNavigate={app=>{
   if(['feedback','audit','website'].includes(app.id)){onSelect(app.id);return true;}
   return false;
  }}/></div>
  <nav className="module-tabs" aria-label="Bộ phận">{modules.map(([id,label])=><button key={id} type="button" aria-current={selected===id?'page':undefined} className={selected===id?'active':''} onClick={()=>onSelect(id)}>{label}</button>)}</nav>
  {user.email==='dangnhan.mrt@gmail.com'&&<button type="button" className={'module-utility'+(selected==='backup'?' active':'')} aria-current={selected==='backup'?'page':undefined} onClick={()=>onSelect('backup')}>
   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8a8 8 0 1 1-1 8M4 3v5h5M12 8v5l3 2"/></svg>
   <span>Sao lưu & khôi phục</span>
  </button>}
 </div></div>;
}
export function CompactOverview({access,stores,feedbacks,onSelect,ledgerReady=true,loadError=''}){
 const [week,setWeek]=useState(monday(vietnamDate()));const [attempt,setAttempt]=useState(0);const [data,setData]=useState(null);const [error,setError]=useState('');const end=addDays(week,6);
 useEffect(()=>{let alive=true;setData(null);setError('');if(access.audit)loadAudit(week,end).then(d=>{if(alive)setData(d);}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[week,end,access.audit,attempt]);
 const f=(ledgerReady?feedbacks:[]).filter(f=>f.date>=week&&f.date<=end);const s=data?summarize((data.auditStores||[]).filter(operatingStore).filter(inAuditScope),data.inspections,data.hygiene,data.categories):null;
 const counts={};for(const x of f)counts[x.storeId]=(counts[x.storeId]||0)+1;
 return <main className="audit-app"><div className="audit-title"><div><h1>Tổng quan chất lượng</h1><div className="audit-muted">Tóm tắt hai bộ phận · Chi tiết xem tại từng phần</div></div><input type="date" aria-label="Tuần tổng quan" value={week} onChange={e=>{if(e.target.value)setWeek(monday(e.target.value));}}/></div><div className="audit-muted">{week} – {end}</div>{error&&<div className="audit-message error" role="alert">{error} <button className="audit-btn" onClick={()=>setAttempt(n=>n+1)}>Tải lại Audit</button></div>}<div className="audit-grid2">
 {access.feedback&&!ledgerReady&&<section className="audit-panel"><h2>Feedback khách hàng</h2><div role="status">{loadError?'Chưa có dữ liệu để tính.':'Đang tải feedback…'}</div></section>}
 {access.feedback&&ledgerReady&&<section className="audit-panel"><h2>Feedback khách hàng</h2><div className="audit-cards" style={{gridTemplateColumns:'1fr 1fr'}}><div><div className="audit-muted">Tổng feedback</div><div style={{fontSize:30}}>{f.length}</div></div><div><div className="audit-muted">CH từ 3 lỗi/tuần</div><div style={{fontSize:30}}>{Object.values(counts).filter(n=>n>=3).length}</div></div></div><div className="audit-muted">{f.filter(x=>['Vật thể lạ trong sản phẩm','Thái độ/chất lượng phục vụ','Chất lượng sản phẩm'].includes(x.errorType)).length} lỗi nghiêm trọng</div><button className="audit-btn" onClick={()=>onSelect('feedback')} style={{marginTop:15}}>Mở Feedback →</button></section>}
 {access.audit&&<section className="audit-panel"><h2>Audit nội bộ</h2>{s?<><div className="audit-cards" style={{gridTemplateColumns:'1fr 1fr'}}><div><div className="audit-muted">CH đã / chưa kiểm tra</div><div style={{fontSize:30}}>{s.checked} / {s.unchecked}</div></div><div><div className="audit-muted">Tỷ lệ vi phạm</div><div style={{fontSize:30}}>{percent(s.totals.violating,s.totals.eligible)}</div></div></div><div className="audit-muted">Vệ sinh đạt: {percent(s.totals.pass,s.totals.pass+s.totals.fail)}</div></>:<div className="audit-muted">{error?'Không tải được dữ liệu':'Đang tải…'}</div>}<button className="audit-btn" onClick={()=>onSelect('audit')} style={{marginTop:15}}>Mở Audit →</button></section>}
 {access.website&&<section className="audit-panel"><h2>Website cửa hàng</h2><div className="audit-muted">Quản lý cửa hàng hiển thị, phương thức đặt đơn và menu trên website.</div><button className="audit-btn" onClick={()=>onSelect('website')} style={{marginTop:15}}>Mở quản lý website →</button></section>}
 {access.kymon&&<section className="audit-panel"><h2>Website Kỳ Môn</h2><div className="audit-muted">Quản lý cửa hàng, nhóm menu và lịch sử chỉnh sửa của Kỳ Môn.</div><button className="audit-btn" onClick={()=>onSelect('kymon')} style={{marginTop:15}}>Mở Website Kỳ Môn →</button></section>}
 </div></main>;
}
export function BackupPanel(){
 const [data,setData]=useState(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [selected,setSelected]=useState(null);const [confirmation,setConfirmation]=useState('');
 async function refresh(){setError('');try{setData(await backupRequest('status'));}catch(e){setError(e.message);}}
 useEffect(()=>{refresh();},[]);
 async function run(){setBusy(true);setError('');setMessage('');try{const result=await backupRequest('run');setMessage('Đã sao lưu và kiểm tra: '+Object.values(result.counts||{}).reduce((a,b)=>a+b,0)+' bản ghi. '+(result.missing?.length?'Chưa bao gồm '+result.missing.length+' bảng mở rộng.':''));await refresh();}catch(e){await refresh();setError(e.message);}finally{setBusy(false);}}
 async function verify(run){
   setBusy(true);setMessage('');setError('');
   try{
     const report=await backupRequest('verify',{runId:run.id});
     setMessage('Đã kiểm tra tệp ngày '+new Date(run.started_at).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. Khớp mã kiểm tra, '+report.tables+' bảng, '+report.rows.toLocaleString('vi-VN')+' bản ghi. Không ghi dữ liệu. '+(!Array.isArray(report.missing)?'Chưa xác định phạm vi.':report.missing.length?'Thiếu '+report.missing.length+' bảng: '+report.missing.join(', '):'Đủ 26 bảng.'));
   }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function restore(){setBusy(true);setError('');setMessage('');try{const result=await backupRequest('restore',{runId:selected.id,confirmation});setSelected(null);setMessage('Đã khôi phục '+result.restored+' bản ghi. Các ID phát sinh sau bản sao được giữ lại.');await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <main className="audit-app"><div className="audit-title"><div><h1>Sao lưu & khôi phục</h1><div className="audit-muted">Bản sao dữ liệu Feedback & Audit · Chỉ chủ hệ thống quản lý</div></div><button className="audit-btn primary" disabled={busy||!data?.configured} onClick={run}>{busy?'Đang xử lý…':'Sao lưu ngay'}</button></div>{error&&<div className="audit-message error" role="alert">{error}</div>}{message&&<div className="audit-message success" role="status">{message}</div>}<section className="audit-panel"><h2>Sao lưu tự động hằng ngày</h2>
 <p>Nút khôi phục bên dưới chỉ áp dụng cho dữ liệu Feedback và Audit. Hồ sơ cửa hàng, đường dẫn ảnh menu SanThai và phân quyền được lưu để đối chiếu. Kiểm tra tệp để xem các bảng còn thiếu. Dữ liệu website, quyền, yêu cầu nhập hàng loạt và menu đặt hàng không tự khôi phục. Ảnh chỉ lưu đường dẫn.</p>
 <button className="audit-btn" disabled={busy} onClick={refresh}>Tải lại lịch sử</button><div className="audit-muted">{!data?(error?'Chưa xác nhận được kết nối.':'Đang kiểm tra kết nối…'):data.configured?'Đã bật · Khoảng 03:00 mỗi ngày, giờ Việt Nam. Hệ thống tự chạy kể cả khi anh không mở ứng dụng.':'Chưa hoàn tất kết nối Google Drive cho tác vụ hệ thống. Bản backup trước nâng cấp đã được lưu riêng.'}</div><div className="audit-muted" style={{marginTop:10}}>Mỗi lần tạo bản mới, giữ nguyên các bản trước. Dữ liệu được đối chiếu sau khi ghi Google Sheets. Không tự xóa lịch sử và không tự khôi phục.</div>{data?.folderUrl&&<a href={data.folderUrl} target="_blank" rel="noreferrer">Mở thư mục backup</a>}</section><section className="audit-panel"><h2>Lịch sử sao lưu</h2><div className="audit-scroll"><table className="audit-table"><thead><tr><th>Thời gian</th><th>Trạng thái</th><th>Bản ghi</th><th>Bản sao</th><th>Khôi phục</th></tr></thead><tbody>{data?.runs?.map(r=><tr key={r.id}><td>{new Date(r.started_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</td><td><span className={'audit-pill '+(r.status==='completed'?'good':r.status==='failed'?'bad':'pending')}>{r.status==='completed'?'✓ Thành công':r.status==='failed'?'! Thất bại':'◷ Đang chạy'}</span>{r.error&&<div className="audit-muted">{r.error}</div>}</td><td>{Object.values(r.counts||{}).reduce((a,b)=>a+b,0).toLocaleString('vi-VN')}</td><td>{r.sheet_url&&<a href={r.sheet_url} target="_blank" rel="noreferrer">Google Sheets</a>}{r.archive_url&&<> · <a href={r.archive_url} target="_blank" rel="noreferrer">Dữ liệu gốc</a></>}</td><td>{r.status==='completed'&&r.archive_url&&r.checksum&&<button className="audit-btn" disabled={busy} onClick={()=>verify(r)}>Kiểm tra tệp</button>} {r.status==='completed'&&r.archive_url&&<button className="audit-btn" disabled={busy} onClick={()=>{setSelected(r);setConfirmation('');}}>Chọn bản này</button>}</td></tr>)}</tbody></table>{data&&!error&&!data.runs?.length&&<div className="audit-empty">Chưa có lượt backup từ hệ thống.</div>}</div></section>{selected&&<Modal title="Khôi phục dữ liệu từ bản sao" onClose={()=>setSelected(null)}><div className="audit-message">Bản đã chọn lúc {new Date(selected.started_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} (giờ Việt Nam). Hệ thống sẽ tạo và kiểm tra bản sao mới trước khi khôi phục 10 bảng Feedback và Audit. Các bản ghi Feedback và Audit trùng ID có thể bị ghi đè, kể cả nội dung vừa chỉnh sửa. Các ID mới được giữ lại. Phân quyền và danh sách dùng chung không tự thay đổi khi khôi phục dữ liệu. Nhập KHOI PHUC để xác nhận.</div><input aria-label="Xác nhận khôi phục" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/><button className="audit-btn primary" style={{marginLeft:10}} disabled={busy||confirmation!=='KHOI PHUC'} onClick={restore}>Khôi phục bản đã chọn</button></Modal>}</main>;
}



