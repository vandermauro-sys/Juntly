-- =====================================================================
-- Juntly — 004: reconhecimento facial para "Minhas fotos"
-- Rode depois do schema.sql. Não depende do 002 (push) nem do 003.
--
-- Como funciona
--  * Desligado por padrão em cada viagem (trips.face_recognition).
--  * O participante precisa de dois consentimentos: uso de imagem
--    (photo_consent) e uso do rosto (face_consent).
--  * O navegador calcula o "vetor" do rosto (128 números). A selfie e
--    as fotos não vão para nenhum serviço de terceiros; o banco guarda
--    só os vetores.
--  * Retirar qualquer consentimento, ou desligar a chave da viagem,
--    apaga os vetores e as marcações automáticas.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------
-- Colunas novas
-- ---------------------------------------------------------------------
alter table trips add column if not exists face_recognition boolean not null default false;

alter table participants add column if not exists face_consent boolean not null default false;
alter table participants add column if not exists face_consent_at timestamptz;

alter table photos add column if not exists faces_processed boolean not null default false;

-- Marcações: manual (equipe) ou automática (rosto), e ocultas
-- (a equipe removeu um acerto errado, ou o participante disse "não sou eu")
alter table photo_tags add column if not exists source text not null default 'manual';
alter table photo_tags add column if not exists distance real;
alter table photo_tags add column if not exists hidden boolean not null default false;
do $$ begin
  alter table photo_tags add constraint photo_tags_source_chk check (source in ('manual','auto'));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Vetores faciais (nunca a imagem)
-- ---------------------------------------------------------------------
create table if not exists photo_faces (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references photos(id) on delete cascade,
  trip_id uuid not null references trips(id) on delete cascade,
  descriptor extensions.vector(128) not null,
  box jsonb
);
create index if not exists photo_faces_trip_idx on photo_faces(trip_id);

create table if not exists participant_faces (
  participant_id uuid primary key references participants(id) on delete cascade,
  trip_id uuid not null references trips(id) on delete cascade,
  descriptor extensions.vector(128) not null,
  created_at timestamptz not null default now()
);

alter table photo_faces enable row level security;
alter table participant_faces enable row level security;

drop policy if exists photo_faces_staff on photo_faces;
create policy photo_faces_staff on photo_faces for all using (is_trip_staff(trip_id)) with check (
  is_trip_staff(trip_id)
  and exists (select 1 from trips t where t.id = photo_faces.trip_id and t.face_recognition)
  and exists (select 1 from photos ph where ph.id = photo_id and ph.trip_id = photo_faces.trip_id)
);

drop policy if exists participant_faces_self on participant_faces;
create policy participant_faces_self on participant_faces for all using (
  exists (select 1 from participants p where p.id = participant_id and p.user_id = auth.uid())
) with check (
  exists (select 1 from participants p
           join trips t on t.id = p.trip_id
          where p.id = participant_id and p.user_id = auth.uid()
            and p.trip_id = participant_faces.trip_id
            and p.photo_consent and p.face_consent and t.face_recognition)
);

drop policy if exists participant_faces_staff_delete on participant_faces;
create policy participant_faces_staff_delete on participant_faces for delete using (is_trip_staff(trip_id));

-- ---------------------------------------------------------------------
-- Comparação
-- ---------------------------------------------------------------------
-- Distância máxima entre dois rostos para considerar a mesma pessoa.
-- Mais baixo = menos acertos errados (e mais fotos perdidas).
create or replace function face_match_threshold() returns real
language sql immutable set search_path = public as $$ select 0.5::real $$;

-- Foto nova: procura entre as selfies de quem autorizou
create or replace function match_photo_face() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into photo_tags (photo_id, participant_id, source, distance)
  select new.photo_id, pf.participant_id, 'auto', min(pf.descriptor <-> new.descriptor)
    from participant_faces pf
    join participants p on p.id = pf.participant_id
   where pf.trip_id = new.trip_id and p.photo_consent and p.face_consent
     and (pf.descriptor <-> new.descriptor) < face_match_threshold()
   group by pf.participant_id
  on conflict (photo_id, participant_id) do nothing;
  return new;
end $$;
drop trigger if exists photo_faces_match on photo_faces;
create trigger photo_faces_match after insert on photo_faces
  for each row execute function match_photo_face();

-- Selfie nova ou trocada: refaz as marcações automáticas dessa pessoa
-- (as que ela ocultou continuam ocultas)
create or replace function match_participant_face() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from photo_tags where participant_id = new.participant_id and source = 'auto' and not hidden;
  insert into photo_tags (photo_id, participant_id, source, distance)
  select f.photo_id, new.participant_id, 'auto', min(f.descriptor <-> new.descriptor)
    from photo_faces f
   where f.trip_id = new.trip_id
     and (f.descriptor <-> new.descriptor) < face_match_threshold()
   group by f.photo_id
  on conflict (photo_id, participant_id) do nothing;
  return new;
end $$;
drop trigger if exists participant_faces_match on participant_faces;
create trigger participant_faces_match after insert or update on participant_faces
  for each row execute function match_participant_face();

-- Selfie apagada: tira as marcações automáticas
create or replace function unmatch_participant_face() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from photo_tags where participant_id = old.participant_id and source = 'auto';
  return old;
end $$;
drop trigger if exists participant_faces_unmatch on participant_faces;
create trigger participant_faces_unmatch after delete on participant_faces
  for each row execute function unmatch_participant_face();

-- Consentimento: retirar o uso de imagem retira também o uso do rosto; a data
-- do consentimento facial é registrada. Depois do UPDATE, retirar o uso do
-- rosto apaga a selfie (vetor) e as marcações automáticas.
create or replace function participants_face_before() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.photo_consent and not new.photo_consent then
    new.face_consent := false;
  end if;
  if new.face_consent and not old.face_consent then
    new.face_consent_at := now();
  end if;
  return new;
end $$;
drop trigger if exists participants_face_before on participants;
create trigger participants_face_before before update on participants
  for each row execute function participants_face_before();

create or replace function participants_face_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.face_consent and not new.face_consent then
    delete from participant_faces where participant_id = new.id;
    delete from photo_tags where participant_id = new.id and source = 'auto';
  end if;
  return new;
end $$;
drop trigger if exists participants_face_after on participants;
create trigger participants_face_after after update on participants
  for each row execute function participants_face_after();

-- Chave da viagem desligada: apaga todos os vetores e marcações automáticas dela
create or replace function face_recognition_off() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.face_recognition and not new.face_recognition then
    delete from participant_faces where trip_id = new.id;
    delete from photo_faces where trip_id = new.id;
    delete from photo_tags where source = 'auto'
      and photo_id in (select id from photos where trip_id = new.id);
    update photos set faces_processed = false where trip_id = new.id;
    update participants set face_consent = false where trip_id = new.id and face_consent;
  end if;
  return new;
end $$;
drop trigger if exists trips_face_off on trips;
create trigger trips_face_off after update of face_recognition on trips
  for each row execute function face_recognition_off();

-- ---------------------------------------------------------------------
-- Marcações: o participante vê só as visíveis e pode ocultar as suas
-- ---------------------------------------------------------------------
drop policy if exists tags_read on photo_tags;
create policy tags_read on photo_tags for select using (
  not hidden and exists (select 1 from photos ph where ph.id = photo_id and is_trip_participant(ph.trip_id))
);
drop policy if exists tags_self_read on photo_tags;
create policy tags_self_read on photo_tags for select using (
  exists (select 1 from participants p where p.id = participant_id and p.user_id = auth.uid())
);
drop policy if exists tags_self_hide on photo_tags;
create policy tags_self_hide on photo_tags for update using (
  exists (select 1 from participants p where p.id = participant_id and p.user_id = auth.uid())
) with check (
  exists (select 1 from participants p where p.id = participant_id and p.user_id = auth.uid())
);

create or replace function guard_tag_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon')
     and not exists (select 1 from photos ph where ph.id = old.photo_id and is_trip_staff(ph.trip_id)) then
    if new.photo_id <> old.photo_id or new.participant_id <> old.participant_id
       or new.source <> old.source or new.distance is distinct from old.distance then
      raise exception 'Você só pode ocultar a foto';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists photo_tags_guard on photo_tags;
create trigger photo_tags_guard before update on photo_tags
  for each row execute function guard_tag_update();

-- ---------------------------------------------------------------------
-- Segurança das funções
-- ---------------------------------------------------------------------
revoke execute on function public.match_photo_face() from public, anon, authenticated;
revoke execute on function public.match_participant_face() from public, anon, authenticated;
revoke execute on function public.unmatch_participant_face() from public, anon, authenticated;
revoke execute on function public.participants_face_before() from public, anon, authenticated;
revoke execute on function public.participants_face_after() from public, anon, authenticated;
revoke execute on function public.face_recognition_off() from public, anon, authenticated;

-- Marcações novas aparecem ao vivo no app do participante
do $$ begin
  alter publication supabase_realtime add table photo_tags;
exception when duplicate_object then null; when undefined_object then null; end $$;
