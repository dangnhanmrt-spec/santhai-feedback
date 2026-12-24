// A read may be retried by the user. Never replay a write automatically.
export function boundedFetch(input, init = {}) {
  const method = (init.method || input?.method || 'GET').toUpperCase();
  const url = String(input?.url || input);
  if (method !== 'GET' || !url.includes('/rest/v1/')) return fetch(input, init);
  const controller = new AbortController();
  const prior = init.signal || input?.signal;
  const cancel = () => controller.abort();
  if (prior?.aborted) cancel();
  else prior?.addEventListener('abort', cancel, {once:true});
  const timer = setTimeout(cancel, 30000);
  return fetch(input, {...init, signal:controller.signal}).finally(() => {
    clearTimeout(timer);
    prior?.removeEventListener('abort', cancel);
  });
}

export async function confirmed(query, label, columns='id') {
  const {data, error} = await query.select(columns).maybeSingle();
  if (error) throw new Error(error.code === '23505'
    ? 'Bản ghi đã tồn tại. Tải lại để kiểm tra trước khi lưu tiếp.'
    : 'Chưa xác nhận được thay đổi. Kiểm tra lại dữ liệu trước khi thử lại. ' + error.message);
  if (data?.id == null) throw new Error(label + ' đã thay đổi hoặc anh không còn quyền. Tải lại để kiểm tra.');
  return data;
}

export function feedbackPayload(fb) {
  return {id:fb.id,store_id:fb.storeId,error_type:fb.errorType,feedback_date:fb.date,
    note:fb.note ?? '',submitted_by:fb.submittedBy ?? ''};
}
// Keep free text and email out of URLs. Compare the full row before the write.
export async function checkFeedback(client, original) {
  if (!original?.id) throw new Error('Thiếu thông tin feedback gốc.');
  const {data,error}=await client.from('feedbacks').select('*').eq('id',original.id).maybeSingle();
  if (error) throw error;
  if (!data || Object.entries(feedbackPayload(original)).some(([k,v]) => (data[k] ?? '') !== v))
    throw new Error('Feedback đã thay đổi. Tải lại để kiểm tra trước khi tiếp tục.');
}
export function matchFeedback(query, original) {
  return query.eq('id',original.id).eq('store_id',original.storeId)
    .eq('feedback_date',original.date).eq('error_type',original.errorType);
}

export async function writeHygiene(client, row, existing) {
  if (existing && (existing.source !== 'manual' || !existing.updated_at ||
      existing.store_id !== row.store_id || existing.audit_date !== row.audit_date ||
      Number(existing.shift) !== Number(row.shift))) {
    throw new Error('Ca không khớp hoặc là dữ liệu lịch sử. Tải lại trước khi lưu.');
  }
  const {data, error} = await client.auth.getUser();
  if (error || !data?.user) throw new Error('Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.');
  const payload = {...row,source:'manual',source_keys:[],created_by:data.user.id,updated_at:new Date().toISOString()};
  const table = client.from('audit_hygiene');
  const q = existing ? table.update(payload).eq('id',existing.id).eq('source','manual')
    .eq('updated_at',existing.updated_at).eq('store_id',row.store_id).eq('audit_date',row.audit_date).eq('shift',row.shift)
    : table.insert(payload);
  return confirmed(q,'Kết quả ca');
}

// Compare the role shown when the form was opened, including the absence of a grant.
export async function changeModuleRole(client,email,module,previous,role) {
  if(previous===role)return;
  const table=client.from('feedback_module_access');
  const write=previous==='none'
    ? table.insert({email,module,role})
    : (role==='none'?table.delete():table.update({role}))
      .eq('email',email).eq('module',module).eq('role',previous);
  const {error,data}=await write.select('email,module,role').maybeSingle();
  if(error||data?.email!==email||data.module!==module||data.role!==(role==='none'?previous:role))
    throw Error('Chưa xác nhận được thay đổi quyền. Tải lại danh sách trước khi thử lại.');
}

export async function compareFeedback(client,original,next) {
  if(!original?.id||!original.createdAt||(next&&next.id!==original.id))
    throw Error('Tải lại feedback gốc trước khi thao tác.');
  const {data,error}=await client.rpc('feedback_compare_write',{
    p_original:{...feedbackPayload(original),created_at:original.createdAt},
    p_next:next,p_delete:next===null
  });
  if(error||data!==original.id)throw Error('Chưa xác nhận được thay đổi feedback. Tải lại để kiểm tra.');
  return {id:data};
}
