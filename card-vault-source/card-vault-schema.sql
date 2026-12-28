-- Isolated vault tables; no modifications to BBB ranking or movie tables.
-- Provision the owner's verified auth.uid separately (not in public Git).
create table public.card_vault_owner (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.card_vault_owner enable row level security;
revoke all on public.card_vault_owner from public, anon, authenticated;
grant select on public.card_vault_owner to authenticated;
create policy card_vault_owner_self on public.card_vault_owner for select to authenticated
  using (user_id=(select auth.uid()));

create function public.card_vault_can_edit() returns boolean
language sql stable security invoker set search_path = public, pg_temp
as $$ select exists (select 1 from public.card_vault_owner where user_id=(select auth.uid())); $$;
revoke all on function public.card_vault_can_edit() from public, anon, authenticated;
grant execute on function public.card_vault_can_edit() to authenticated;

create table public.card_vault_cards (
  id uuid primary key default gen_random_uuid(),
  player text not null check (length(trim(player)) between 1 and 150),
  team text, sport text not null default 'Football',
  year integer check(year between 1800 and 2100),
  brand text, set_name text, parallel text, card_number text, serial_number text, condition text,
  quantity integer not null default 1 check(quantity between 1 and 10000),
  estimate numeric(12,2) check(estimate>=0), estimate_date date, comp_url text,
  reference_image text, image_source text, front_path text, back_path text,
  is_rookie boolean not null default false, is_autograph boolean not null default false,
  is_memorabilia boolean not null default false, is_graded boolean not null default false,
  public_notes text check(length(public_notes)<=2000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index card_vault_cards_created_idx on public.card_vault_cards(created_at desc,id);
alter table public.card_vault_cards enable row level security;
revoke all on public.card_vault_cards from public, anon, authenticated;
grant select on public.card_vault_cards to anon, authenticated;
grant insert,update,delete on public.card_vault_cards to authenticated;
create policy card_vault_public_read on public.card_vault_cards for select to anon, authenticated using(true);
create policy card_vault_owner_insert on public.card_vault_cards for insert to authenticated with check ((select public.card_vault_can_edit()));
create policy card_vault_owner_update on public.card_vault_cards for update to authenticated using ((select public.card_vault_can_edit())) with check ((select public.card_vault_can_edit()));
create policy card_vault_owner_delete on public.card_vault_cards for delete to authenticated using ((select public.card_vault_can_edit()));

create table public.card_vault_private (
  card_id uuid primary key references public.card_vault_cards(id) on delete cascade,
  paid numeric(12,2) check(paid>=0), purchase_date date,
  purchase_source text check(length(purchase_source)<=200),
  storage_location text check(length(storage_location)<=200),
  private_notes text check(length(private_notes)<=3000)
);
alter table public.card_vault_private enable row level security;
revoke all on public.card_vault_private from public, anon, authenticated;
grant select,insert,update,delete on public.card_vault_private to authenticated;
create policy card_vault_private_read on public.card_vault_private for select to authenticated using ((select public.card_vault_can_edit()));
create policy card_vault_private_insert on public.card_vault_private for insert to authenticated with check ((select public.card_vault_can_edit()));
create policy card_vault_private_update on public.card_vault_private for update to authenticated using ((select public.card_vault_can_edit())) with check ((select public.card_vault_can_edit()));
create policy card_vault_private_delete on public.card_vault_private for delete to authenticated using ((select public.card_vault_can_edit()));

-- Transactional save of both public and private parts, under caller RLS.
create function public.card_vault_save(card jsonb, details jsonb) returns uuid
language plpgsql security invoker set search_path=public, pg_temp
as $$
declare c public.card_vault_cards; d public.card_vault_private;
begin
  if not public.card_vault_can_edit() then raise exception 'Not authorized' using errcode='42501'; end if;
  c:=jsonb_populate_record(null::public.card_vault_cards,card);
  d:=jsonb_populate_record(null::public.card_vault_private,details);
  c.id:=coalesce(c.id,gen_random_uuid());
  insert into public.card_vault_cards(id,player,team,sport,year,brand,set_name,parallel,card_number,serial_number,condition,quantity,estimate,estimate_date,comp_url,reference_image,image_source,front_path,back_path,is_rookie,is_autograph,is_memorabilia,is_graded,public_notes)
    values(c.id,c.player,c.team,coalesce(c.sport,'Football'),c.year,c.brand,c.set_name,c.parallel,c.card_number,c.serial_number,c.condition,coalesce(c.quantity,1),c.estimate,c.estimate_date,c.comp_url,c.reference_image,c.image_source,c.front_path,c.back_path,coalesce(c.is_rookie,false),coalesce(c.is_autograph,false),coalesce(c.is_memorabilia,false),coalesce(c.is_graded,false),c.public_notes)
    on conflict(id) do update set
      player=excluded.player,team=excluded.team,sport=excluded.sport,year=excluded.year,brand=excluded.brand,set_name=excluded.set_name,parallel=excluded.parallel,card_number=excluded.card_number,serial_number=excluded.serial_number,condition=excluded.condition,quantity=excluded.quantity,estimate=excluded.estimate,estimate_date=excluded.estimate_date,comp_url=excluded.comp_url,reference_image=excluded.reference_image,image_source=excluded.image_source,front_path=excluded.front_path,back_path=excluded.back_path,is_rookie=excluded.is_rookie,is_autograph=excluded.is_autograph,is_memorabilia=excluded.is_memorabilia,is_graded=excluded.is_graded,public_notes=excluded.public_notes,updated_at=now();
  insert into public.card_vault_private(card_id,paid,purchase_date,purchase_source,storage_location,private_notes)
    values(c.id,d.paid,d.purchase_date,d.purchase_source,d.storage_location,d.private_notes)
    on conflict(card_id) do update set paid=excluded.paid,purchase_date=excluded.purchase_date,purchase_source=excluded.purchase_source,storage_location=excluded.storage_location,private_notes=excluded.private_notes;
  return c.id;
end $$;
revoke all on function public.card_vault_save(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.card_vault_save(jsonb,jsonb) to authenticated;

-- All photos uploaded here are intended for the public gallery.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('bbb-card-vault','bbb-card-vault',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy card_vault_photo_owner_read on storage.objects for select to authenticated using (bucket_id='bbb-card-vault' and (select public.card_vault_can_edit()));
create policy card_vault_photo_owner_insert on storage.objects for insert to authenticated with check (bucket_id='bbb-card-vault' and (select public.card_vault_can_edit()));
create policy card_vault_photo_owner_delete on storage.objects for delete to authenticated using (bucket_id='bbb-card-vault' and (select public.card_vault_can_edit()));
