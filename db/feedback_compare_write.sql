-- Enable VITE_FEEDBACK_COMPARE_WRITE=1 only after staging. No new table or policy.
-- Rollback: redeploy the old client before dropping this function.
begin;
create function public.feedback_compare_write(p_original jsonb,p_next jsonb,p_delete boolean)
returns text language plpgsql security invoker set search_path='' as $body$
declare
  old_row public.feedbacks;
  new_row public.feedbacks;
  changed text;
begin
  old_row:=jsonb_populate_record(null::public.feedbacks,p_original);
  if old_row.id is null or p_delete is null or not (p_original ?& array['store_id','feedback_date','error_type','note','submitted_by','created_at']) then
    raise exception 'Missing original feedback';
  end if;
  if p_delete then
    delete from public.feedbacks f
    where f.id=old_row.id and f.created_at is not distinct from old_row.created_at
      and f.store_id=old_row.store_id and f.feedback_date=old_row.feedback_date and f.error_type=old_row.error_type
      and coalesce(f.note,'')=old_row.note and coalesce(f.submitted_by,'')=old_row.submitted_by
    returning f.id into changed;
  else
    new_row:=jsonb_populate_record(null::public.feedbacks,p_next);
    if new_row.id is distinct from old_row.id or not (p_next ?& array['store_id','feedback_date','error_type','note','submitted_by']) then
      raise exception 'Invalid feedback update';
    end if;
    update public.feedbacks f set store_id=new_row.store_id,feedback_date=new_row.feedback_date,
      error_type=new_row.error_type,note=new_row.note,submitted_by=new_row.submitted_by
    where f.id=old_row.id and f.created_at is not distinct from old_row.created_at
      and f.store_id=old_row.store_id and f.feedback_date=old_row.feedback_date and f.error_type=old_row.error_type
      and coalesce(f.note,'')=old_row.note and coalesce(f.submitted_by,'')=old_row.submitted_by
    returning f.id into changed;
  end if;
  return changed;
end
$body$;
revoke all on function public.feedback_compare_write(jsonb,jsonb,boolean) from public,anon,service_role;
grant execute on function public.feedback_compare_write(jsonb,jsonb,boolean) to authenticated;
commit;
