import { compareFeedback, confirmed, feedbackPayload, matchFeedback, checkFeedback } from './reliability.js';
import { supabase } from './supabaseAuth.js';
export { supabase, signInWithGoogle, signOut, getSession, onAuthChange, checkEmailAccess } from './supabaseAuth.js';

export async function loadAllowedEmails() {
  try {
    const { data, error } = await supabase
      .from('allowed_emails').select('*').order('created_at', { ascending: true });
    if (error) { console.warn('[loadAllowedEmails]', error.message); return []; }
    return data || [];
  } catch (err) { console.warn('[loadAllowedEmails]', err); return []; }
}

export async function saveAllowedEmail(email, role) {
  const { error } = await supabase
    .from('allowed_emails')
    .upsert({ email: email.toLowerCase().trim(), role }, { onConflict: 'email' });
  if (error) console.warn('[saveAllowedEmail]', error.message);
  return !error;
}

export async function deleteAllowedEmail(email) {
  const { error } = await supabase
    .from('allowed_emails').delete().eq('email', email);
  if (error) console.warn('[deleteAllowedEmail]', error.message);
  return !error;
}

export async function loadFeedbacks() {
  try {
    const data = [];
    for (let offset = 0; ; offset += 500) {
      const { data: page, error } = await supabase.from('feedbacks').select('*')
        .order('feedback_date', { ascending: false }).order('id').range(offset, offset + 499);
      if (error) throw error;
      data.push(...page);
      if (page.length < 500) break;
    }
    return (data || []).map(r => ({
      id: r.id,
      storeId: r.store_id,
      errorType: r.error_type,
      date: r.feedback_date,
      note: r.note || '',
      submittedBy: r.submitted_by || '',
      createdAt: r.created_at,
    }));
  } catch (err) { throw new Error('Không tải được feedback. ' + err.message); }
}

export async function saveFeedback(fb, original=null) {
  const payload=feedbackPayload(fb);
  const table=supabase.from('feedbacks');
  if (!original) return confirmed(table.insert(payload),'Feedback','id,created_at');
  if(original.id!==fb.id) throw new Error('Feedback gốc không khớp.');
  if(import.meta.env?.VITE_FEEDBACK_COMPARE_WRITE==='1')return compareFeedback(supabase,original,payload);
  await checkFeedback(supabase,original);
  delete payload.id;
  return confirmed(matchFeedback(table.update(payload), original),'Feedback');
}

export async function deleteFeedback(original) {
  if(import.meta.env?.VITE_FEEDBACK_COMPARE_WRITE==='1')return compareFeedback(supabase,original,null);
  await checkFeedback(supabase,original);
  return confirmed(matchFeedback(supabase.from('feedbacks').delete(),original),'Feedback');
}

export async function writeLog(userEmail, userName, action, targetType, targetName, detail) {
  try {
    const {error}=await supabase.from('audit_log_feedback').insert({
      user_email: userEmail || 'unknown',
      user_name: userName || '',
      action, target_type: targetType,
      target_name: targetName || '',
      detail: detail || '',
    });
    if (error) throw error;
  } catch (err) { window.alert('Thay đổi đã lưu nhưng chưa ghi được nhật ký. Không cần gửi lại.'); }
}

export async function loadStores() {
  try {
    const { data, error } = await supabase
      .from('stores').select('*').order('region_id').order('name');
    if (error) throw error;
    return data || [];
  } catch (err) { throw new Error('Không tải được cửa hàng. ' + err.message); }
}

export async function addStore(id, name, regionId) {
  const { error } = await supabase.from('stores').insert({
    id: id.toLowerCase().trim().replace(/\s+/g, '_'),
    name: name.trim(),
    region_id: regionId,
    active: true,
  });
  if (error) { console.warn('[addStore]', error.message); throw new Error(error.message); }
  return true;
}

export async function toggleStoreActive(id, active) {
  return confirmed(supabase.from('stores').update({active}).eq('id',id).eq('active',!active),'Cửa hàng');
}

export async function loadAuditLog(limit = 30) {
  try {
    const { data, error } = await supabase
      .from('audit_log_feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  } catch (err) { throw new Error('Không tải được lịch sử. ' + err.message); }
}
