do $$ begin
 if has_function_privilege('anon','public.feedback_backup_snapshot_extended(text)','execute') or has_function_privilege('authenticated','public.feedback_backup_snapshot_extended(text)','execute') then raise exception 'Unexpected export privilege';end if;
end $$;
set role service_role;
do $$ begin
 begin perform public.feedback_backup_snapshot_extended('wrong');raise exception 'Invalid token accepted';exception when invalid_authorization_specification then null;end;
 if has_function_privilege('anon','public.feedback_compare_write(jsonb,jsonb,boolean)','execute') then raise exception 'Unexpected write access';end if;
end $$;
create temp table saved as select public.feedback_backup_snapshot_extended('fixture') as doc;
reset role;
do $$ declare s jsonb;begin
 select doc into s from saved;
 if (select count(*) from jsonb_object_keys(s->'tables'))<>26 or jsonb_array_length(s#>'{tables,audit_bulk_requests}')<>49 or jsonb_array_length(s#>'{tables,website_brand_menus}')<>2 or jsonb_array_length(s#>'{tables,audit_hygiene}')<>30260 then raise exception 'Coverage mismatch';end if;
end $$;
set role authenticated;
do $$ declare original jsonb; updated jsonb;begin
 select to_jsonb(f) into original from feedbacks f where id='one';
 updated:=original||'{"note":"new"}'::jsonb;
 if public.feedback_compare_write(original,updated,false) is not null then raise exception 'Viewer wrote';end if;
 perform set_config('qa.editor','yes',true);
 if public.feedback_compare_write(original,updated,false) is distinct from 'one' then raise exception 'Editor failed';end if;
 if public.feedback_compare_write(original,original,false) is not null or public.feedback_compare_write(original,null,true) is not null then raise exception 'Stale update or delete';end if;
 if public.feedback_compare_write(updated,null,true) is distinct from 'one' then raise exception 'Delete failed';end if;
end $$;
reset role;
insert into feedbacks(id,note) values('newer','preserve');
update website_brand_access set email='unchanged';
update audit_hygiene set detail='changed' where id='1';
do $$ declare s jsonb; n int;begin
 select doc into s from saved;
 begin
  perform feedback_private.rehearse_restore('fixture',jsonb_set(s,'{tables,feedbacks}','{}'::jsonb),'mock');
  raise exception 'Invalid table accepted' using errcode='22023';
 exception when raise_exception then if sqlerrm<>'Invalid restore snapshot' then raise;end if;end;
 begin
  perform feedback_private.rehearse_restore('fixture',jsonb_set(s,'{tables,audit_log_feedback}','{}'::jsonb),'mock');
  raise exception 'Partial restore accepted' using errcode='22023';
 exception when raise_exception then if sqlerrm<>'Invalid table payload' then raise;end if;end;
 if exists(select from feedbacks where id='one') or not exists(select from audit_hygiene where id='1' and detail='changed') then raise exception 'Partial write';end if;
 n:=(feedback_private.rehearse_restore('fixture',s,'mock')->>'restored')::int;
 if n<>30262 or not exists(select from feedbacks where id='one' and note='before') or not exists(select from feedbacks where id='newer' and note='preserve') or not exists(select from website_brand_access where email='unchanged') or (select count(*) from audit_hygiene where detail='pass')<>30260 then raise exception 'Restore mismatch';end if;
 raise notice 'QA passed: 26 tables, 49 bulk requests, 30262 recovered rows, retained new ID and grants';
end $$;