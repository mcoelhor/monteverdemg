-- Funções SQL dos schemas private e public, como estão em produção (27/11/2026).
-- Depois de cada função, a linha "-- execute:" mostra quem pode executá-la (ACL do Postgres).
-- "=X/postgres" significa EXECUTE para PUBLIC (qualquer papel, inclusive anon).
-- "(padrão: PUBLIC)" significa ACL nula, ou seja, EXECUTE padrão para PUBLIC.
-- Substituição feita para o pacote: os e-mails reais de administrador em private.admin_por_email
-- viraram admin1@exemplo.com / admin2@exemplo.com.

-- ======================= schema private =======================

CREATE OR REPLACE FUNCTION private.admin_por_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if lower(new.email) in ('admin1@exemplo.com', 'admin2@exemplo.com') and new.email_confirmed_at is not null then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $function$
;
-- execute: (padrão: PUBLIC)

CREATE OR REPLACE FUNCTION private.ativar_plano(p_pagamento uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pg public.pagamentos; pl public.planos; base timestamptz; ate timestamptz;
begin
  select * into pg from public.pagamentos where id = p_pagamento for update;
  if pg.id is null or pg.status = 'aprovado' and pg.vigente_ate is not null then return; end if;
  select * into pl from public.planos where id = pg.plano;
  if pg.business_id is not null then
    select greatest(now(), coalesce(case when plan = pg.plano then plan_expires_at end, now())) into base from public.businesses where id = pg.business_id;
    ate := base + make_interval(days => pl.dias);
    update public.businesses set plan = pg.plano, plan_expires_at = ate, featured = true where id = pg.business_id;
  else
    ate := now() + make_interval(days => pl.dias);
  end if;
  update public.pagamentos set status = 'aprovado', aprovado_em = coalesce(aprovado_em, now()), vigente_ate = ate where id = p_pagamento;
end $function$
;
-- execute: postgres=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION private.cota_campanhas(p_business uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when b.plan_expires_at is not null and b.plan_expires_at <= now() then 0
    when b.plan = 'premium' then 3
    when b.plan = 'destaque' then 1
    else 0 end
  from public.businesses b where b.id = p_business
$function$
;
-- execute: postgres=X/postgres

CREATE OR REPLACE FUNCTION private.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.admins where user_id = auth.uid())
     and (
       not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
       or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
     );
$function$
;
-- execute: postgres=X/postgres anon=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION private.is_owner(p_business uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.business_owners o where o.business_id = p_business and o.user_id = auth.uid())
$function$
;
-- execute: postgres=X/postgres =X/postgres

CREATE OR REPLACE FUNCTION private.limite_artes()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select count(*) from public.totem_artes a where a.business_id = new.business_id) >= 8 then
    raise exception 'Máximo de 8 artes no totem';
  end if;
  return new;
end $function$
;
-- execute: (padrão: PUBLIC)

CREATE OR REPLACE FUNCTION private.limite_cardapio()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select count(*) from public.cardapio_itens c where c.business_id = new.business_id) >= 60 then
    raise exception 'Máximo de 60 itens no cardápio';
  end if;
  return new;
end $function$
;
-- execute: (padrão: PUBLIC)

CREATE OR REPLACE FUNCTION private.limite_ofertas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.ativo and (select count(*) from public.ofertas o where o.business_id = new.business_id and o.ativo and o.id <> new.id) >= 3 then
    raise exception 'Máximo de 3 ofertas ativas por lugar';
  end if;
  return new;
end $function$
;
-- execute: postgres=X/postgres =X/postgres

CREATE OR REPLACE FUNCTION private.log_dono()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    insert into public.donos_historico (business_id, user_id, email, acao, metodo, por)
    values (new.business_id, new.user_id, new.email, 'definido', coalesce(current_setting('mv.metodo', true), 'reivindicacao'), auth.uid());
    return new;
  else
    insert into public.donos_historico (business_id, user_id, email, acao, metodo, motivo, por)
    values (old.business_id, old.user_id, old.email, 'removido', coalesce(current_setting('mv.metodo', true), 'admin'), current_setting('mv.motivo', true), auth.uid());
    return old;
  end if;
end $function$
;
-- execute: (padrão: PUBLIC)

CREATE OR REPLACE FUNCTION private.um_dono_por_vez()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if exists (select 1 from public.business_owners o where o.business_id = new.business_id and o.user_id <> new.user_id) then
    raise exception 'Este lugar já tem um dono. Para mudar, use "Trocar dono" no painel.' using errcode = 'P0001';
  end if;
  return new;
end $function$
;
-- execute: (padrão: PUBLIC)

-- ======================= schema public (expostas via PostgREST /rpc) =======================

CREATE OR REPLACE FUNCTION public.admin_ativar_pagamento(p_pagamento uuid, p_business uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.is_admin() then raise exception 'sem permissão'; end if;
  if p_business is not null then update public.pagamentos set business_id = p_business where id = p_pagamento; end if;
  update public.pagamentos set metodo = coalesce(metodo, 'manual') where id = p_pagamento;
  perform private.ativar_plano(p_pagamento);
end $function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION public.admin_audiencia(dias integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with base as (
    select * from public.interactions i
    where private.is_admin() and i.created_at >= now() - make_interval(days => dias)
  ),
  por_dia as (
    select (created_at at time zone 'America/Sao_Paulo')::date as dia,
           count(distinct visitor) as pessoas,
           count(*) filter (where kind = 'pagina') as paginas,
           count(*) filter (where kind in ('tel','whatsapp','rota','site','instagram')) as contatos
    from base group by 1
  ),
  paginas as (
    select coalesce(nullif(term, ''), path, '/') as pagina, count(*) as vezes, count(distinct visitor) as pessoas
    from base where kind = 'pagina' group by 1 order by 2 desc limit 15
  )
  select jsonb_build_object(
    'por_dia', coalesce((select jsonb_agg(p order by p.dia) from por_dia p), '[]'::jsonb),
    'paginas', coalesce((select jsonb_agg(p) from paginas p), '[]'::jsonb),
    'pessoas', (select count(distinct visitor) from base),
    'totem', (select count(distinct visitor) from base where source like 'totem%'),
    'app', (select count(distinct visitor) from base where source in ('app instalado','app android'))
  )
$function$
;
-- execute: =X/postgres postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.admin_concierge_uso()
 RETURNS TABLE(dia date, conversas bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (u.criado_em at time zone 'America/Sao_Paulo')::date, count(*)
  from public.concierge_uso u
  where private.is_admin() and u.criado_em >= now() - interval '7 days'
  group by 1 order by 1 desc
$function$
;
-- execute: postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.admin_remover_dono(p_business uuid, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.is_admin() then raise exception 'sem permissão'; end if;
  perform set_config('mv.metodo', 'admin', true);
  perform set_config('mv.motivo', left(coalesce(p_motivo, ''), 300), true);
  delete from public.business_owners where business_id = p_business;
end $function$
;
-- execute: postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.admin_trocar_dono(p_business uuid, p_email text, p_motivo text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid; mail text := lower(btrim(coalesce(p_email, '')));
begin
  if not private.is_admin() then raise exception 'sem permissão'; end if;
  select id into uid from auth.users where lower(email) = mail limit 1;
  if uid is null then raise exception 'Nenhuma conta com o e-mail %. A pessoa precisa criar a conta em Meu negócio antes.', mail; end if;
  perform set_config('mv.metodo', 'admin', true);
  perform set_config('mv.motivo', left(coalesce(p_motivo, ''), 300), true);
  delete from public.business_owners where business_id = p_business;
  insert into public.business_owners (business_id, user_id, email, verificado_em) values (p_business, uid, mail, now());
  update public.businesses set verified_at = now() where id = p_business;
  return mail;
end $function$
;
-- execute: postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.agendar_notificacao(p_business uuid, p_texto text, p_quando timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t text := btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g')); usadas int; novo uuid;
begin
  if not (private.is_owner(p_business) or private.is_admin()) then raise exception 'sem permissão'; end if;
  if private.cota_campanhas(p_business) = 0 then raise exception 'Notificações fazem parte dos planos Destaque e Parceiro.'; end if;
  if char_length(t) < 10 or char_length(t) > 120 then raise exception 'Escreva entre 10 e 120 caracteres.'; end if;
  if t ~* '(https?://|www\.|\.com)' then raise exception 'Sem links no texto: o toque já abre a página do seu negócio.'; end if;
  if p_quando < now() + interval '10 minutes' or p_quando > now() + interval '14 days' then
    raise exception 'Escolha um horário entre daqui a 10 minutos e os próximos 14 dias.'; end if;
  if extract(hour from p_quando at time zone 'America/Sao_Paulo') < 8 or extract(hour from p_quando at time zone 'America/Sao_Paulo') >= 21 then
    raise exception 'Notificações só saem entre 8h e 21h.'; end if;
  select count(*) into usadas from public.push_campanhas c
    where c.business_id = p_business and c.status <> 'cancelada'
      and c.agendado_para between p_quando - interval '7 days' and p_quando + interval '7 days';
  if usadas >= private.cota_campanhas(p_business) then
    raise exception 'Seu plano permite % por semana. Cancele uma agendada ou escolha outra semana.', private.cota_campanhas(p_business); end if;
  insert into public.push_campanhas (business_id, criado_por, texto, agendado_para)
    values (p_business, auth.uid(), t, date_trunc('minute', p_quando)) returning id into novo;
  return novo;
end $function$
;
-- execute: postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.ativar_plano_srv(p_pagamento uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select private.ativar_plano(p_pagamento) $function$
;
-- execute: postgres=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.buscas(dias integer DEFAULT 30, so_vazias boolean DEFAULT false)
 RETURNS TABLE(term text, vezes bigint, ultima timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select lower(i.term), count(*), max(i.created_at)
  from public.interactions i
  where private.is_admin() and i.kind = 'busca' and i.term <> ''
    and i.created_at >= now() - make_interval(days => dias)
    and (not so_vazias or i.results = 0)
  group by lower(i.term) order by 2 desc limit 100;
$function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION public.cancelar_notificacao(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.push_campanhas set status = 'cancelada'
   where id = p_id and status = 'agendada'
     and (private.is_owner(business_id) or private.is_admin());
end $function$
;
-- execute: postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.editar_meu_negocio(p_business uuid, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h jsonb; am text[]; card text;
begin
  if not private.is_owner(p_business) then raise exception 'sem permissão'; end if;
  h := case when p ? 'hours' then (case when p->'hours' = 'null'::jsonb or p->'hours' = '{}'::jsonb then null else p->'hours' end) else null end;
  if p ? 'amenities' then
    select array_agg(x) into am from jsonb_array_elements_text(p->'amenities') x where x in ('pet','wifi','estacionamento','lareira','acessivel','fraldario','banheiro','vista','criancas','cartao','pix','coberto');
  end if;
  if p ? 'cardapio_url' then
    card := nullif(btrim(left(p->>'cardapio_url', 300)), '');
    if card is not null and card !~ '^https://' then raise exception 'O link do cardápio precisa começar com https://'; end if;
  end if;
  update public.businesses set
    description = coalesce(left(p->>'description', 600), description),
    whatsapp = coalesce(left(p->>'whatsapp', 30), whatsapp),
    phone = coalesce(left(p->>'phone', 30), phone),
    phone2 = coalesce(left(p->>'phone2', 30), phone2),
    instagram = coalesce(left(p->>'instagram', 120), instagram),
    website = coalesce(left(p->>'website', 200), website),
    email = coalesce(left(p->>'email', 120), email),
    address = coalesce(left(p->>'address', 200), address),
    open_24h = coalesce(left(p->>'open_24h', 10), open_24h),
    hours = case when p ? 'hours' then h else hours end,
    amenities = case when p ? 'amenities' then coalesce(am, '{}') else amenities end,
    cardapio_url = case when p ? 'cardapio_url' then card else cardapio_url end,
    updated_at = now()
  where id = p_business;
  insert into public.edicoes (business_id, user_id, campos) values (p_business, auth.uid(), p);
end $function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select private.is_admin() $function$
;
-- execute: postgres=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.meu_relatorio(p_business uuid, dias integer DEFAULT 30)
 RETURNS TABLE(kind text, total bigint)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select i.kind, count(*) from public.interactions i
  where i.business_id = p_business and i.created_at >= now() - make_interval(days => dias)
    and private.is_owner(p_business)
  group by i.kind
$function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION public.minhas_campanhas(p_business uuid)
 RETURNS TABLE(cota integer, usadas integer, alcance integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.cota_campanhas(p_business),
    (select count(*)::int from public.push_campanhas c where c.business_id = p_business and c.status <> 'cancelada'
       and c.agendado_para >= now() - interval '7 days'),
    (select count(*)::int from public.push_assinaturas s where s.ativo)
  where private.is_owner(p_business) or private.is_admin()
$function$
;
-- execute: postgres=X/postgres authenticated=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.origens(dias integer DEFAULT 30)
 RETURNS TABLE(source text, visitantes bigint, visitas bigint, cliques bigint)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(i.source, 'desconhecida') as source,
         count(distinct i.visitor) as visitantes,
         count(*) filter (where i.kind = 'visita') as visitas,
         count(*) filter (where i.kind in ('tel','whatsapp','rota','site','instagram')) as cliques
  from public.interactions i
  where i.created_at >= now() - make_interval(days => dias)
    and private.is_admin()
  group by 1 order by 2 desc;
$function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION public.ranking(dias integer DEFAULT 30)
 RETURNS TABLE(business_id uuid, name text, urgency_group text, plan text, views bigint, pessoas bigint, whatsapp bigint, tel bigint, rota bigint, web bigint, contatos bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select b.id, b.name, b.urgency_group, b.plan,
    count(*) filter (where i.kind = 'view'),
    count(distinct i.visitor || date(i.created_at)) filter (where i.kind = 'view'),
    count(*) filter (where i.kind = 'whatsapp'),
    count(*) filter (where i.kind = 'tel'),
    count(*) filter (where i.kind = 'rota'),
    count(*) filter (where i.kind in ('site','instagram')),
    count(*) filter (where i.kind in ('tel','whatsapp','rota','site','instagram'))
  from public.interactions i join public.businesses b on b.id = i.business_id
  where private.is_admin() and i.created_at >= now() - make_interval(days => dias)
  group by b.id order by 11 desc, 5 desc limit 300;
$function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres

CREATE OR REPLACE FUNCTION public.segredo(nome text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), (current_setting('request.jwt.claims', true)::jsonb ->> 'role')) <> 'service_role' then
    raise exception 'sem permissão';
  end if;
  select decrypted_secret into v from vault.decrypted_secrets where name = nome limit 1;
  return v;
end $function$
;
-- execute: postgres=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.sou_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select private.is_admin() $function$
;
-- execute: postgres=X/postgres service_role=X/postgres authenticated=X/postgres =X/postgres

CREATE OR REPLACE FUNCTION public.token_tarefa(p_nome text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select token from private.tarefas_token where nome = p_nome $function$
;
-- execute: postgres=X/postgres service_role=X/postgres

CREATE OR REPLACE FUNCTION public.touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin new.updated_at = now(); return new; end; $function$
;
-- execute: postgres=X/postgres service_role=X/postgres anon=X/postgres authenticated=X/postgres =X/postgres

CREATE OR REPLACE FUNCTION public.usar_oferta(p_oferta uuid, p_visitor text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o public.ofertas; n int;
begin
  select * into o from public.ofertas where id = p_oferta and ativo and inicio <= now() and (fim is null or fim > now());
  if o.id is null then return null; end if;
  update public.ofertas set usos = usos + 1 where id = p_oferta returning usos into n;
  insert into public.interactions (kind, business_id, term, visitor) values ('cupom', o.business_id, left(o.titulo, 120), left(coalesce(p_visitor, 'anon'), 40));
  return n;
end $function$
;
-- execute: postgres=X/postgres service_role=X/postgres anon=X/postgres authenticated=X/postgres =X/postgres
