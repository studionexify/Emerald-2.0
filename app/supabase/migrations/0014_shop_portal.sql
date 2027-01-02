-- Shop portal. NOT applied to the live project yet: apply together with the admin-users function of the same commit, before the app that uses it.
-- Adds: own password at first sign-in, "forgot password" requests, and "sold" taps. Nothing here edits or removes an existing record.

alter table public.members add column if not exists must_change boolean not null default false;

create or replace function public.shop_now() returns text language sql stable set search_path to '' as $f$
  select to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI:SS')
$f$;

-- As in 0013, plus: our notes on a visit and where a payment went in Mauny stay private, the newest 500 log lines only, and `must`.
create or replace function public.shop_portal() returns jsonb language plpgsql stable security definer set search_path to '' as $f$
declare m record; s jsonb; b jsonb;
begin
  select org, shop_id, must_change into m from public.members where user_id = auth.uid() and active and role = 'shop';
  if m.shop_id is null then raise exception 'Not a shop login'; end if;
  select data into s from public.records where org = m.org and kind = 'retailShops' and id = m.shop_id and not deleted;
  if s is null then return null; end if;
  select data into b from public.records where org = m.org and kind = 'business' and id = '_' and not deleted;
  return jsonb_build_object(
    'must', m.must_change,
    'shop', (s - 'notes') || jsonb_build_object(
      'visits', (select coalesce(jsonb_agg(x.v - 'note' order by x.n), '[]'::jsonb) from jsonb_array_elements(coalesce(s->'visits', '[]')) with ordinality x(v, n)),
      'pays', (select coalesce(jsonb_agg(x.v - 'moneyId' - 'todo' order by x.n), '[]'::jsonb) from jsonb_array_elements(coalesce(s->'pays', '[]')) with ordinality x(v, n))),
    'biz', jsonb_build_object('name', b->'name', 'gstin', b->'gstin', 'address', b->'address'),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.data->>'name', 'photo', r.data->'photo', 'hsn', r.data->'hsn', 'mrp', coalesce(r.data->'px'->m.shop_id, r.data->'mrp'))), '[]'::jsonb)
      from public.records r where r.org = m.org and r.kind = 'retailProducts' and not r.deleted
        and ((s->'shelf') ? r.id or exists (select 1 from jsonb_array_elements(coalesce(s->'visits','[]')) v, jsonb_array_elements(coalesce(v->'rows','[]')) x where x->>'p' = r.id))),
    'log', (select coalesce(jsonb_agg(l.data order by l.data->>'at' desc), '[]'::jsonb) from (
      select r.data from public.records r where r.org = m.org and r.kind = 'retailLog' and r.data->>'shop' = m.shop_id and not r.deleted
        and (r.data->>'ev' <> 'sold' or r.data->>'visit' = s->'visits'->0->>'id') order by r.data->>'at' desc limit 500) l));
end $f$;

create or replace function public.shop_log(ev text, visit text default null, note text default null) returns void language plpgsql volatile security definer set search_path to '' as $f$
declare m record; nid text := gen_random_uuid()::text;
begin
  select org, shop_id, username into m from public.members where user_id = auth.uid() and active and role = 'shop';
  if m.shop_id is null then raise exception 'Not a shop login'; end if;
  if ev not in ('opened','ok','problem') then raise exception 'Unknown event'; end if;
  insert into public.records (org, kind, id, data, deleted)
  values (m.org, 'retailLog', nid,
    jsonb_strip_nulls(jsonb_build_object('id', nid, 'shop', m.shop_id, 'ev', ev, 'visit', visit, 'note', left(note, 500), 'by', m.username, 'at', public.shop_now())), false);
end $f$;

-- One piece sold (n = 1) or taken back (n = -1), since the latest visit. Only a log line: the shelf and the money change at a visit.
create or replace function public.shop_sold(p text, n int) returns void language plpgsql volatile security definer set search_path to '' as $f$
declare m record; s jsonb; vid text; told int; nid text := gen_random_uuid()::text;
begin
  select org, shop_id, username into m from public.members where user_id = auth.uid() and active and role = 'shop';
  if m.shop_id is null then raise exception 'Not a shop login'; end if;
  if n is null or n not in (1, -1) then raise exception 'One piece at a time'; end if;
  perform pg_advisory_xact_lock(hashtextextended('shop_sold:' || m.org || ':' || m.shop_id, 0)); -- two fast taps count one after the other
  select data into s from public.records where org = m.org and kind = 'retailShops' and id = m.shop_id and not deleted;
  vid := s->'visits'->0->>'id';
  if vid is null then raise exception 'No visit yet'; end if;
  select coalesce(sum((r.data->>'n')::int), 0) into told from public.records r
    where r.org = m.org and r.kind = 'retailLog' and not r.deleted and r.data->>'shop' = m.shop_id and r.data->>'ev' = 'sold' and r.data->>'visit' = vid and r.data->>'p' = shop_sold.p;
  if told + n < 0 or told + n > coalesce((s->'shelf'->>shop_sold.p)::int, 0) then return; end if;
  insert into public.records (org, kind, id, data, deleted)
  values (m.org, 'retailLog', nid, jsonb_build_object('id', nid, 'shop', m.shop_id, 'ev', 'sold', 'visit', vid, 'p', shop_sold.p, 'n', n, 'by', m.username, 'at', public.shop_now()), false);
end $f$;

-- The shop has chosen its own password.
create or replace function public.shop_password_done() returns void language sql volatile security definer set search_path to '' as $f$
  update public.members set must_change = false where user_id = auth.uid() and active and role = 'shop'
$f$;

-- "Forgot password?" on the shop's sign-in page, before signing in. It answers the same whether the username exists or not,
-- keeps one open request per shop, and can do nothing but add that one line: only the owner gives a new password.
create or replace function public.request_password(username text) returns void language plpgsql volatile security definer set search_path to '' as $f$
declare m record; nid text := gen_random_uuid()::text; asked text; given text;
begin
  select x.org, x.shop_id, x.username into m from public.members x where x.role = 'shop' and x.active and x.username = lower(trim(request_password.username)) limit 1;
  if m.shop_id is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('shop_pw:' || m.org || ':' || m.shop_id, 0));
  select max(r.data->>'at') filter (where r.data->>'ev' = 'password'), max(r.data->>'at') filter (where r.data->>'ev' = 'reset') into asked, given
    from public.records r where r.org = m.org and r.kind = 'retailLog' and not r.deleted and r.data->>'shop' = m.shop_id;
  if asked is not null and asked > coalesce(given, '') then return; end if;
  insert into public.records (org, kind, id, data, deleted)
  values (m.org, 'retailLog', nid, jsonb_build_object('id', nid, 'shop', m.shop_id, 'ev', 'password', 'by', m.username, 'at', public.shop_now()), false);
end $f$;

revoke all on function public.shop_now() from public, anon;
revoke all on function public.shop_sold(text, int) from public, anon;
revoke all on function public.shop_password_done() from public, anon;
revoke all on function public.request_password(text) from public;
grant execute on function public.shop_sold(text, int) to authenticated;
grant execute on function public.shop_password_done() to authenticated;
grant execute on function public.request_password(text) to anon, authenticated;
