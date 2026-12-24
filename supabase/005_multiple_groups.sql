-- =====================================================================
-- Juntly — 005: mais de um grupo por participante
-- Rode depois do schema.sql. Independe do 002, 003 e 004.
--
-- group_label continua sendo o grupo principal (ônibus, por exemplo).
-- extra_groups guarda os outros (hotel, turma, mesa...). Agenda, avisos
-- e check-in valem para qualquer um deles.
-- =====================================================================
alter table participants add column if not exists extra_groups text[] not null default '{}';

-- O participante continua sem poder mudar os próprios grupos
create or replace function guard_participant_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not is_trip_staff(old.trip_id) then
    if new.trip_id <> old.trip_id
       or new.user_id is distinct from old.user_id
       or new.name is distinct from old.name
       or new.group_label is distinct from old.group_label
       or new.extra_groups is distinct from old.extra_groups
       or new.room is distinct from old.room
       or new.joined_at is distinct from old.joined_at then
      raise exception 'Somente a agência pode alterar esses dados';
    end if;
  end if;
  return new;
end $$;
