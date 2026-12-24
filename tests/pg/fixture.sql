-- Synthetic test only. Run in an empty disposable PostgreSQL database.
do $$ begin if current_database() <> 'santhai_ephemeral_qa' or to_regclass('public.feedbacks') is not null then raise exception 'Requires empty QA database'; end if; end $$;
create role anon;
create role authenticated;
create role service_role;
create schema feedback_private;
grant usage on schema feedback_private to anon;
create function feedback_private.assert_backup_token(t text) returns void language plpgsql as $$
begin if t is distinct from 'fixture' then raise exception 'Invalid fixture' using errcode='28000';end if;end $$;
create table feedbacks(id text primary key,store_id text,error_type text,feedback_date date,note text,submitted_by text,created_at timestamptz);
insert into feedbacks values ('one','s','test','2026-12-21','before','user','2026-12-21T02:00:00Z');
alter table feedbacks enable row level security;
grant select,update,delete on feedbacks to authenticated;
create policy reader on feedbacks for select to authenticated using(true);
create policy editor on feedbacks for all to authenticated using(current_setting('qa.editor',true)='yes');
create table audit_stores(id text primary key,in_scope boolean,active boolean,historical_only boolean);
insert into audit_stores values('s',true,true,false);
create table audit_log_feedback(id bigserial primary key,detail text);
create table audit_activity_log(id bigserial primary key,actor_email text,action text,entity text,entity_id text,details jsonb);
create table audit_import_cells(source_key text primary key,detail text);
create table website_brands(id text primary key);
insert into website_brands values('kymon'),('other');
create table website_brand_menus(brand_id text references website_brands,id text,primary key(brand_id,id));
insert into website_brand_menus values('kymon','common'),('other','common');
create table website_brand_access(brand_id text,email text,primary key(brand_id,email));
insert into website_brand_access values('kymon','demo');
create table website_order_menu_history(menu_id text,version int,primary key(menu_id,version));
insert into website_order_menu_history values('central',1);
create table audit_bulk_requests(created_by text,request_id text,primary key(created_by,request_id));
insert into audit_bulk_requests select 'demo',g::text from generate_series(1,49) g;
do $$ declare n text;begin
 foreach n in array array['feedbacks','stores','allowed_emails','audit_log_feedback','feedback_app_members','feedback_module_access','audit_stores','audit_error_types','audit_inspections','audit_violations','audit_hygiene','audit_activity_log','audit_import_batches','audit_import_cells','app_backup_runs','website_store_profiles','website_menus','website_activity','website_brands','website_brand_access','website_brand_store_profiles','website_brand_menus','website_brand_activity','website_order_menus','website_order_menu_history','audit_bulk_requests'] loop
 if to_regclass('public.'||n) is null then execute format('create table public.%I(id text primary key,detail text)',n);end if;
 end loop;
end $$;
insert into audit_hygiene select g::text,'pass' from generate_series(1,30260) g;
insert into website_order_menus values('central',repeat('m',39000));
create function feedback_private.rehearse_restore(p_token text,p_snapshot jsonb,p_actor text) returns jsonb language plpgsql set search_path='' as $restore$
DECLARE t text;rows jsonb;cols text;updates text;pk text;restored bigint:=0;n bigint;
BEGIN
 PERFORM feedback_private.assert_backup_token(p_token);
 IF p_snapshot->>'project_ref'<>'stxymyjwxdtfxkvmsgmz' OR (p_snapshot->>'format_version')::int NOT IN(1,2) OR jsonb_typeof(p_snapshot->'tables'->'feedbacks')<>'array' THEN RAISE EXCEPTION 'Invalid restore snapshot'; END IF;
 -- Shared stores/allowed_emails and access rights are deliberately not overwritten.
 FOREACH t IN ARRAY ARRAY['audit_stores','audit_error_types','audit_import_batches','audit_inspections','audit_violations','audit_hygiene','audit_import_cells','feedbacks','audit_log_feedback','audit_activity_log'] LOOP
 rows:=p_snapshot->'tables'->t;
 IF rows IS NULL THEN CONTINUE; END IF;
 IF jsonb_typeof(rows)<>'array' OR jsonb_array_length(rows)>1000000 THEN RAISE EXCEPTION 'Invalid table payload'; END IF;
 -- Older archives predate the independent Audit scope column.
 IF t='audit_stores' THEN
  SELECT coalesce(jsonb_agg(CASE WHEN item ? 'in_scope' THEN item ELSE
   item||jsonb_build_object('in_scope',coalesce(
    (SELECT a.in_scope FROM public.audit_stores a WHERE a.id=item->>'id'),
    coalesce((item->>'active')::boolean,false) AND NOT coalesce((item->>'historical_only')::boolean,false)
   )) END),'[]'::jsonb) INTO rows FROM jsonb_array_elements(rows) item;
 END IF;
 pk:=CASE WHEN t='audit_import_cells' THEN 'source_key' ELSE 'id' END;
 SELECT string_agg(quote_ident(column_name),',' ORDER BY ordinal_position),string_agg(format('%I=excluded.%I',column_name,column_name),',' ORDER BY ordinal_position) FILTER(WHERE column_name<>pk)
 INTO cols,updates FROM information_schema.columns WHERE table_schema='public' AND table_name=t;
 EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_recordset(NULL::public.%I,$1) ON CONFLICT(%I) DO UPDATE SET %s',t,cols,cols,t,pk,updates) USING rows;
 GET DIAGNOSTICS n=ROW_COUNT;restored:=restored+n;
 END LOOP;
 PERFORM setval(pg_get_serial_sequence('public.audit_log_feedback','id'),GREATEST((SELECT coalesce(max(id),1) FROM public.audit_log_feedback),(SELECT last_value FROM public.audit_log_feedback_id_seq)),true);
 PERFORM setval(pg_get_serial_sequence('public.audit_activity_log','id'),GREATEST((SELECT coalesce(max(id),1) FROM public.audit_activity_log),(SELECT last_value FROM public.audit_activity_log_id_seq)),true);
 INSERT INTO public.audit_activity_log(actor_email,action,entity,entity_id,details) VALUES(p_actor,'RESTORE','app_backup',coalesce(p_snapshot->>'snapshot_at',''),jsonb_build_object('restored',restored));
 RETURN jsonb_build_object('restored',restored);
END $restore$;
