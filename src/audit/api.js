import {writeHygiene,confirmed} from '../reliability.js';
import {activeInspections} from './metrics.js';
import {supabase} from '../supabaseAuth.js';
export async function allRows(table, select='*', filter=q=>q) {
  const rows=[];
  for(let offset=0;;offset+=500){const {data,error}=await filter(supabase.from(table).select(select)).range(offset,offset+499);if(error)throw error;rows.push(...data);if(data.length<500)break;}
  return rows;
}
export async function loadMyAccess(expectedId){const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user||expectedId&&expectedId!==user.id)throw new Error('Phiên đăng nhập đã thay đổi.');const {data,error}=await supabase.from('feedback_module_access').select('module,role').eq('email',user.email.toLowerCase());if(error)throw error;return Object.fromEntries(data.map(x=>[x.module,x.role]));}
export async function loadAudit(start,end){
  const [inspections,hygiene,categories,auditStores]=await Promise.all([
    allRows('audit_inspections','*,audit_violations(*)',q=>q.is('deleted_at',null).gte('audit_date',start).lte('audit_date',end).order('occurred_at',{ascending:false}).order('id')),
    allRows('audit_hygiene','*',q=>q.gte('audit_date',start).lte('audit_date',end).order('audit_date').order('id')),
    allRows('audit_error_types','*',q=>q.order('name')),allRows('audit_stores','*',q=>q.order('name'))]);return {inspections:activeInspections(inspections),hygiene,categories,auditStores};
}
export async function saveInspection({store,occurredAt,note,issues}){
  const {data,error}=await supabase.rpc('audit_save_inspection',{p_store:store,p_occurred_at:occurredAt,p_note:note,p_issues:issues});if(error)throw error;return data;
}
export function saveHygiene(row,existing){return writeHygiene(supabase,row,existing);}
export async function addType(name){const {error}=await supabase.from('audit_error_types').insert({name:name.trim()});if(error)throw error;}
export function toggleType(id,active){return confirmed(supabase.from('audit_error_types').update({active}).eq('id',id).eq('active',!active),'Loại lỗi');}
export async function backupRequest(action,body={}){
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.access_token)throw new Error('Vui lòng đăng nhập lại trước khi thao tác.');
 const r=await fetch('/api/backup?action='+action,{signal:AbortSignal.timeout(action==='status'?20000:310000),method:action==='status'?'GET':'POST',headers:{Authorization:'Bearer '+session?.access_token,'Content-Type':'application/json'},...(action==='status'?{}:{body:JSON.stringify(body)})});
 let result;try{result=await r.json();}catch{throw new Error('Máy chủ chưa xác nhận kết quả. Xem lại lịch sử trước khi thao tác tiếp.');}if(!r.ok)throw new Error(result.error||'Không thể xử lý backup');return result;
}

export async function removeAuditEntry({inspectionId,violationId=null,reason,expectedIssues}) {
 const {data,error}=await supabase.rpc('audit_remove_entry',{p_inspection:inspectionId,p_violation:violationId,p_reason:reason,p_expected_issues:expectedIssues});
 if(error)throw error;return data;
}

export async function loadAuditActivity({from='',to='',kind='',actor='',page=0}={}){
 let q=supabase.from('audit_activity_log').select('*')
  .in('entity',['audit_inspections','audit_violations','audit_hygiene','audit_error_types','audit_stores'])
  .order('created_at',{ascending:false}).order('id',{ascending:false});
 if(from)q=q.gte('created_at',from+'T00:00:00+07:00');
 if(to){const day=new Date(to+'T00:00:00+07:00');day.setUTCDate(day.getUTCDate()+1);q=q.lt('created_at',day.toISOString());}
 if(kind==='add')q=q.eq('action','INSERT');
 if(kind==='delete')q=q.in('action',['REMOVE_INSPECTION','REMOVE_VIOLATION']);
 if(kind==='update')q=q.eq('action','UPDATE');
 if(actor.trim())q=q.ilike('actor_email','%'+actor.trim()+'%');
 const {data,error}=await q.range(page*50,page*50+50);if(error)throw error;
 return {rows:data.slice(0,50),hasMore:data.length>50};
}

export async function saveBulkAudit({id,kind,rows}){
 const {data,error}=await supabase.rpc('audit_save_bulk',{p_request_id:id,p_kind:kind,p_rows:rows});
 if(error)throw error;return data;
}


export async function loadFeedbackStoreChoices(){
 const {data,error}=await supabase.rpc('audit_feedback_store_choices');if(error)throw error;return data;
}
export async function addAuditStore(store){
 const {data,error}=await supabase.rpc('audit_add_store',{p_store:store});if(error)throw error;return data;
}
export async function setAuditStoreScope(store,inScope,expected){
 const {data,error}=await supabase.rpc('audit_set_store_scope',{p_store:store,p_in_scope:inScope,p_expected_in_scope:expected});if(error)throw error;return data;
}
