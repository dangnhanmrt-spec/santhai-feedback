import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {SUPABASE_ANON_KEY,SUPABASE_URL} from '../src/supabaseConfig.js';
export const hash=text=>createHash('sha256').update(text).digest('hex');
export function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
const core=['feedbacks','stores','allowed_emails','audit_log_feedback','feedback_app_members','feedback_module_access','audit_stores','audit_error_types','audit_inspections','audit_violations','audit_hygiene','audit_activity_log','audit_import_batches','audit_import_cells','app_backup_runs','website_store_profiles','website_menus','website_activity'];
const extra=['website_brands','website_brand_access','website_brand_store_profiles','website_brand_menus','website_brand_activity','website_order_menus','website_order_menu_history','audit_bulk_requests'];
const keysByTable=new Map(Object.entries({
  allowed_emails:['email'],feedback_app_members:['email'],feedback_module_access:['email','module'],
  audit_import_cells:['source_key'],audit_bulk_requests:['created_by','request_id'],
  website_brand_access:['brand_id','email'],website_brand_menus:['brand_id','id'],
  website_order_menu_history:['menu_id','version']
}));
export function missingTables(data) {
  return [...core,...extra].filter(name=>!Object.hasOwn(data.tables,name));
}
export function validateSnapshot(data) {
  if(data?.project_ref!=='stxymyjwxdtfxkvmsgmz'||![1,2].includes(data.format_version)||
     !Array.isArray(data.tables?.feedbacks)) throw Error('Bản sao không thuộc hệ thống SanThai Feedback');
  const counts={};
  for(const [name,rows] of Object.entries(data.tables)){
    if(![...core,...extra].includes(name)||!Array.isArray(rows)||rows.length>1000000)
      throw Error('Bảng dữ liệu backup không hợp lệ');
    counts[name]=rows.length;
    const fields=keysByTable.get(name)||['id'], seen=new Set();
    for(const row of rows){
      if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Bản ghi backup không hợp lệ');
      const parts=fields.map(field=>row[field]);
      const key=JSON.stringify(parts.map(String));
      if(parts.some(v=>typeof v==='string'?!v.trim():!Number.isSafeInteger(v))||seen.has(key))
        throw Error('ID thiếu hoặc trùng trong '+name);
      seen.add(key);
    }
  }
  const brands=new Set((data.tables.website_brands||[]).map(row=>row.id));
  for(const name of extra.filter(n=>n.startsWith('website_brand_')))
    if(data.tables[name]?.some(row=>!brands.has(row.brand_id)))throw Error('Thiếu thương hiệu gốc trong '+name);
  return counts;
}
export function validateNewBackup(data,extended){
  const counts=validateSnapshot(data);
  const missing=missingTables(data);
  if(data.format_version!==2||missing.some(n=>extended||core.includes(n))||
     (missing.length && missing.length!==extra.length))
    throw Error('Bản sao thiếu bảng hoặc sai phiên bản. Kiểm tra nguồn xuất.');
  return counts;
}
export async function dbRpc(name,params){
 const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(120000)});
 const data=await r.json();if(!r.ok)throw new Error(data.message||'Không đọc được backup database');return data;
}
export async function ownerFromRequest(req){
 const authorization=req.headers.authorization;if(!authorization?.startsWith('Bearer '))return null;
 const r=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_ANON_KEY,Authorization:authorization},signal:AbortSignal.timeout(15000)});if(!r.ok)return null;const user=await r.json();return user.email?.toLowerCase()==='dangnhan.mrt@gmail.com'?user:null;
}
export async function listRuns(authorization){
 const r=await fetch(SUPABASE_URL+'/rest/v1/app_backup_runs?select=*&order=started_at.desc&limit=60',{headers:{apikey:SUPABASE_ANON_KEY,Authorization:authorization},signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('Không tải được lịch sử backup');return r.json();
}
async function bridge(action,payload){
 const url=process.env.BACKUP_BRIDGE_URL,secret=process.env.BACKUP_BRIDGE_SECRET;
 if(!url||!secret||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url))throw new Error('Chưa kết nối Google Drive cho backup tự động');
 const message=JSON.stringify({action,payload,timestamp:Date.now(),nonce:randomUUID()});const signature=createHmac('sha256',secret).update(message).digest('hex');
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,signature}),signal:AbortSignal.timeout(270000)});
 if(!r.ok)throw new Error('Google Drive không phản hồi thành công');let result;try{result=await r.json();}catch{throw new Error('Google Drive cần hoàn tất cấp quyền backup');}if(!result.ok)throw new Error(result.error||'Backup Google Drive thất bại');return result;
}
export async function exportSnapshot(token,serverKey){
 if(!/^[a-f0-9]{64}$/.test(serverKey||''))throw Error('Thiếu xác thực máy chủ sao lưu.');
 const response=await fetch(SUPABASE_URL+'/functions/v1/feedback-export-server',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
   headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY,'Content-Type':'application/json','x-export-key':serverKey},
   body:JSON.stringify({p_token:token})
 });
 if(!response.ok)throw Error('Máy chủ chưa xác nhận bản sao mở rộng ('+response.status+').');
 return response.json();
}
export async function runBackup(actor){
 const token=process.env.BACKUP_DB_TOKEN;if(!token)throw new Error('Chưa cấu hình kết nối backup database');
 if(!process.env.BACKUP_BRIDGE_URL)throw new Error('Chưa kết nối Google Drive cho backup tự động');
 const id=await dbRpc('feedback_backup_begin',{p_token:token,p_actor:actor});
 try{
  const extended=!!process.env.FEEDBACK_EXPORT_SERVER_KEY;
  const snapshot=extended?await exportSnapshot(token,process.env.FEEDBACK_EXPORT_SERVER_KEY):await dbRpc('feedback_backup_snapshot',{p_token:token});
  const counts=validateNewBackup(snapshot,extended);const raw=JSON.stringify(snapshot);const checksum=hash(raw);
  const result=await bridge('save',{id,checksum,compressed:gzipSync(raw).toString('base64'),counts});
  if(result.checksum!==checksum||JSON.stringify(result.counts)!==JSON.stringify(counts))throw new Error('Đối chiếu bản sao Google Sheets không khớp');
  await dbRpc('feedback_backup_log',{p_token:token,p_run:{id,status:'completed',triggered_by:actor,counts,checksum,sheet_url:result.sheetUrl,archive_url:result.archiveUrl}});
  return {id,counts,missing:missingTables(snapshot),sheetUrl:result.sheetUrl,archiveUrl:result.archiveUrl};
 }catch(e){await dbRpc('feedback_backup_log',{p_token:token,p_run:{id,status:'failed',triggered_by:actor,error:e.message}}).catch(()=>{});throw e;}
}
export function inspectArchive(raw,run){
 if(!run.checksum || hash(raw)!==run.checksum)throw new Error('Checksum bản sao không khớp');
 const data=JSON.parse(raw);
 const counts=validateSnapshot(data);
 const expected=run.counts;
 if(!expected || Object.keys(expected).length!==Object.keys(counts).length ||
    Object.entries(counts).some(([k,n])=>expected[k]!==n))
   throw new Error('Số bảng hoặc số bản ghi không khớp với nhật ký sao lưu.');
 return data;
}
export async function readArchive(run){
 const result=await bridge('read',{id:run.id,checksum:run.checksum});const raw=gunzipSync(Buffer.from(result.compressed,'base64'),{maxOutputLength:150*1024*1024}).toString('utf8');
 return inspectArchive(raw,run);
}


const restoreScope=['audit_stores','audit_error_types','audit_import_batches','audit_inspections',
 'audit_violations','audit_hygiene','audit_import_cells','feedbacks','audit_log_feedback','audit_activity_log'];
export function restoreRows(tables) {
  if(restoreScope.some(name=>!Array.isArray(tables?.[name])))
    throw Error('Tệp thiếu bảng Feedback hoặc Audit. Đã dừng trước khi ghi.');
  return restoreScope.reduce((n,name)=>n+tables[name].length,0);
}
export function checkRestoreResult(result,expected) {
  if(result?.restored!==expected)
    throw Error('Chưa đối chiếu được số bản ghi sau khôi phục. Kiểm tra nhật ký trước khi thao tác tiếp.');
  return result;
}
