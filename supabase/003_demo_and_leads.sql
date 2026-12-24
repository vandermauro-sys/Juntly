-- =====================================================================
-- Juntly — 003: viagem de demonstração + pedidos de acesso (landing)
-- Rode depois do schema.sql. Não depende do 002 (reconhecimento facial/push).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Pedidos de acesso vindos da página inicial (qualquer visitante insere,
-- só o dono do projeto lê, pelo painel do Supabase)
-- ---------------------------------------------------------------------
create table if not exists access_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 120),
  agency text not null check (char_length(agency) between 2 and 160),
  email text not null check (char_length(email) between 5 and 200 and email like '%_@_%._%'),
  phone text check (phone is null or char_length(phone) <= 40),
  message text check (message is null or char_length(message) <= 1000)
);
alter table access_requests enable row level security;
drop policy if exists access_requests_insert on access_requests;
create policy access_requests_insert on access_requests
  for insert to anon, authenticated with check (true);
revoke all on access_requests from anon, authenticated;
grant insert on access_requests to anon, authenticated;

-- ---------------------------------------------------------------------
-- Viagem de demonstração (dados fictícios, datas em torno de hoje)
-- ---------------------------------------------------------------------
create or replace function create_demo_trip(a uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  t uuid; d0 date := current_date - 1; cp1 uuid; cp2 uuid; cp3 uuid;
  names text[] := array[
    'Ana Paula Ribeiro','Bruno Carvalho','Camila Duarte','Daniel Moreira','Eduarda Lima','Felipe Antunes',
    'Gabriela Rocha','Henrique Batista','Isabela Martins','João Pedro Alves','Larissa Fonseca','Lucas Mendes',
    'Mariana Teixeira','Mateus Correia','Natália Freitas','Otávio Nogueira','Patrícia Gomes','Rafael Siqueira',
    'Renata Barros','Rodrigo Pacheco','Sabrina Cardoso','Thiago Ramos','Vanessa Prado','Vinícius Araújo',
    'Beatriz Monteiro','Carlos Eduardo Dias','Débora Azevedo','Eduardo Peixoto','Fernanda Lopes','Gustavo Rezende',
    'Helena Castro','Igor Vasconcelos','Juliana Pires','Leonardo Farias','Marcela Brito','Nicolas Tavares',
    'Paula Cristina Melo','Ricardo Sampaio','Sílvia Andrade','Wagner Coelho'];
  i int;
begin
  if not is_agency_member(a) then raise exception 'Sem permissão'; end if;

  insert into trips (agency_id, name, destination, start_date, end_date, emergency_phone, guide)
  values (a, 'Missão Empresarial Orlando (demonstração)', 'Orlando, FL', d0, d0 + 3, '+1 407 555 0100',
'O QUE LEVAR
- Passaporte e visto americano
- Roupas leves e um casaco para o ar-condicionado
- Protetor solar, boné e garrafa de água
- Capa de chuva (chuvas rápidas à tarde são comuns)

CLIMA E FUSO
- Máximas de 27 °C a 30 °C, chuva rápida no fim da tarde
- Fuso: Eastern Time (1 hora a menos que Brasília no verão americano, 2 horas no inverno)

DINHEIRO
- Moeda: dólar americano (US$)
- Cartões são aceitos em quase todo lugar
- Gorjeta em restaurantes: 18% a 20%

REGRAS DO GRUPO
- Chegue 10 minutos antes de cada saída
- Mantenha o app com notificações ligadas
- Em caso de dúvida, fale com o coordenador

FRASES ÚTEIS
- "Where is the restroom?" — Onde fica o banheiro?
- "How much is this?" — Quanto custa?
- "I need help." — Preciso de ajuda.')
  returning id into t;

  for i in 1 .. array_length(names, 1) loop
    insert into participants (trip_id, name, email, phone, group_label, room, photo_consent, joined_at, lang)
    values (t, names[i],
            'participante' || i || '@exemplo.com',
            '+55 11 9' || lpad((8000 + i * 37)::text, 4, '0') || '-' || lpad((1000 + i * 53)::text, 4, '0'),
            case when i <= 20 then 'Ônibus 1' else 'Ônibus 2' end,
            (1200 + ((i + 1) / 2))::text,
            i % 9 <> 0,
            case when i % 7 <> 0 then now() - ((i % 5) || ' days')::interval else null end,
            'pt');
  end loop;

  insert into agenda_items (trip_id, day, start_time, end_time, title, location, address, bring, notes, group_label) values
    (t, d0,     '14:00', '15:30', 'Chegada e transfer para o hotel', 'Aeroporto MCO, saída B', 'Orlando International Airport, Orlando, FL', 'Passaporte e malas', 'Procure a placa com o logo da agência.', null),
    (t, d0,     '16:00', null,    'Check-in no hotel', 'Lobby do hotel', null, null, 'A chave do quarto está no envelope com o seu nome.', null),
    (t, d0,     '19:30', '22:00', 'Jantar de boas-vindas', 'Restaurante do hotel', null, 'Traje esporte fino', null, null),
    (t, d0 + 1, '07:30', null,    'Café da manhã', 'Restaurante do hotel', null, null, null, null),
    (t, d0 + 1, '08:30', '12:00', 'Visita técnica: centro de inovação', 'Lake Nona Medical City', 'Lake Nona, Orlando, FL', 'Crachá e cartões de visita', 'Apresentação de cases de saúde digital.', null),
    (t, d0 + 1, '12:30', '14:00', 'Almoço de networking', 'Lake Nona Town Center', 'Lake Nona Town Center, Orlando, FL', null, null, null),
    (t, d0 + 1, '15:00', '18:00', 'Rodada de negócios', 'Centro de convenções', 'Orange County Convention Center, Orlando, FL', 'Cartões de visita', null, null),
    (t, d0 + 1, '20:00', null,    'Noite livre em Disney Springs', 'Disney Springs', 'Disney Springs, Lake Buena Vista, FL', null, 'Ônibus de volta às 23h.', 'Ônibus 1'),
    (t, d0 + 1, '20:00', null,    'Jantar no ICON Park', 'ICON Park', 'ICON Park, International Dr, Orlando, FL', null, 'Ônibus de volta às 23h.', 'Ônibus 2'),
    (t, d0 + 2, '07:00', null,    'Saída para o Kennedy Space Center', 'Lobby do hotel', null, 'Ingresso, protetor solar e boné', 'Viagem de cerca de 1 hora.', null),
    (t, d0 + 2, '08:30', '15:00', 'Kennedy Space Center', 'Kennedy Space Center', 'Kennedy Space Center Visitor Complex, FL', 'Garrafa de água', null, null),
    (t, d0 + 2, '17:00', '19:00', 'Painel: o futuro do turismo corporativo', 'Sala de eventos do hotel', null, null, null, null),
    (t, d0 + 3, '09:00', '13:00', 'Compras no Premium Outlets', 'Orlando Vineland Premium Outlets', 'Orlando Vineland Premium Outlets, Orlando, FL', 'Passaporte para descontos de turista', null, null),
    (t, d0 + 3, '15:00', null,    'Check-out e transfer para o aeroporto', 'Lobby do hotel', null, 'Malas e passaporte', 'Confira o horário do seu voo no app.', null);

  insert into announcements (trip_id, title, body, urgent, group_label, created_at) values
    (t, 'Bem-vindos a Orlando!', 'Qualquer dúvida, fale com a equipe pelo botão de emergência no seu passe.', false, null, now() - interval '30 hours'),
    (t, 'Jantar de boas-vindas confirmado', 'Encontro no restaurante do hotel às 19h30.', false, null, now() - interval '26 hours'),
    (t, 'Ônibus 2 sai 10 minutos mais cedo', 'Encontro no lobby às 8h20.', true, 'Ônibus 2', now() - interval '5 hours'),
    (t, 'Previsão de chuva à tarde', 'Leve a capa de chuva para a rodada de negócios.', false, null, now() - interval '2 hours');

  insert into doc_requirements (trip_id, title, sort) values
    (t, 'Passaporte válido', 1), (t, 'Visto americano ou ESTA', 2), (t, 'Seguro viagem', 3);
  insert into doc_status (requirement_id, participant_id, done)
  select r.id, p.id, (abs(hashtext(p.id::text || r.id::text)) % 10) < 9
    from doc_requirements r cross join participants p
   where r.trip_id = t and p.trip_id = t;

  insert into checkpoints (trip_id, title) values (t, 'Transfer do aeroporto') returning id into cp1;
  insert into checkpoints (trip_id, title) values (t, 'Embarque para a visita técnica') returning id into cp2;
  insert into checkpoints (trip_id, title) values (t, 'Embarque para o Kennedy Space Center') returning id into cp3;
  insert into checkins (checkpoint_id, participant_id, checked_at)
  select cp1, id, d0 + time '14:20' from participants where trip_id = t;
  insert into checkins (checkpoint_id, participant_id, checked_at)
  select cp2, id, d0 + 1 + time '08:25' from participants where trip_id = t and abs(hashtext(id::text)) % 13 <> 0;

  insert into incidents (trip_id, participant_id, kind, note, created_at)
  select t, id, 'atraso', 'Chegou 15 minutos depois do embarque; seguiu de Uber com o coordenador.', now() - interval '6 hours'
    from participants where trip_id = t order by name limit 1;
  insert into incidents (trip_id, kind, note, created_at)
  values (t, 'outro', 'Ar-condicionado do ônibus 2 com problema; trocado pela empresa de transporte.', now() - interval '20 hours');

  insert into survey_responses (trip_id, participant_id, rating, nps, comment)
  select t, p.id,
         case when n % 6 = 0 then 4 else 5 end,
         case when n % 8 = 0 then 8 when n % 11 = 0 then 6 else 9 + (n % 2) end,
         case n
           when 1 then 'Organização impecável. O app ajudou muito, nunca fiquei perdido.'
           when 2 then 'A visita técnica valeu a viagem. Fiz ótimos contatos.'
           when 3 then 'Adorei receber as minhas fotos no celular no mesmo dia!'
           when 5 then 'Só achei o dia do Kennedy um pouco corrido.'
           when 8 then 'Equipe muito atenciosa. Voltaria com a agência.'
           else null end
    from (select id, row_number() over (order by name) n from participants where trip_id = t) p
   where p.n <= 22;

  return t;
end $$;
revoke execute on function create_demo_trip(uuid) from public, anon;
grant execute on function create_demo_trip(uuid) to authenticated;
