-- Estrutura das tabelas (schemas public e private). SOMENTE ESTRUTURA, SEM DADOS.
-- Extraído do projeto Supabase de produção em 27/11/2026 a partir do catálogo do Postgres.
-- Segredos ficam no Supabase Vault (vapid_public, vapid_private, cron_secret) e em private.tarefas_token;
-- nenhum valor foi incluído.

create table private.tarefas_token (
  nome text not null,
  token text not null,
  criado_em timestamp with time zone default now(),
  constraint tarefas_token_pkey PRIMARY KEY (nome)
);
-- (sem RLS; schema private não é exposto pela API e não tem grants para anon/authenticated)

create table public.admins (
  user_id uuid not null,
  role text default 'admin'::text not null,
  created_at timestamp with time zone default now() not null,
  constraint admins_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'gestor'::text]))),
  constraint admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  constraint admins_pkey PRIMARY KEY (user_id)
);
alter table public.admins enable row level security;

create table public.avisos (
  id uuid default gen_random_uuid() not null,
  criado_em timestamp with time zone default now() not null,
  texto text not null,
  link text,
  tipo text default 'info'::text not null,
  inicio timestamp with time zone default now() not null,
  fim timestamp with time zone,
  ativo boolean default true not null,
  constraint avisos_tipo_check CHECK ((tipo = ANY (ARRAY['info'::text, 'alerta'::text, 'evento'::text]))),
  constraint avisos_pkey PRIMARY KEY (id)
);
alter table public.avisos enable row level security;

create table public.business_images (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  image_url text not null,
  display_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  constraint business_images_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint business_images_pkey PRIMARY KEY (id)
);
alter table public.business_images enable row level security;

create table public.business_owners (
  business_id uuid not null,
  user_id uuid not null,
  email text not null,
  verificado_em timestamp with time zone default now() not null,
  constraint business_owners_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint business_owners_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  constraint business_owners_pkey PRIMARY KEY (business_id, user_id)
);
alter table public.business_owners enable row level security;

create table public.businesses (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  name text not null,
  description text default ''::text not null,
  category text not null,
  subcategory text default ''::text not null,
  urgency_group text default ''::text not null,
  address text default ''::text not null,
  city text default 'Monte Verde'::text not null,
  latitude double precision,
  longitude double precision,
  phone text default ''::text not null,
  phone2 text default ''::text not null,
  whatsapp text default ''::text not null,
  email text default ''::text not null,
  instagram text default ''::text not null,
  website text default ''::text not null,
  hours jsonb,
  open_24h text default ''::text not null,
  tags text[] default '{}'::text[] not null,
  plan text default 'free'::text not null,
  featured boolean default false not null,
  status text default 'active'::text not null,
  validation text default 'pendente'::text not null,
  source text default ''::text not null,
  internal_notes text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  plan_expires_at timestamp with time zone,
  verified_at timestamp with time zone,
  amenities text[] default '{}'::text[] not null,
  cardapio_url text,
  constraint businesses_cardapio_url_check CHECK (((cardapio_url IS NULL) OR (cardapio_url ~ '^https://'::text))),
  constraint businesses_plan_check CHECK ((plan = ANY (ARRAY['free'::text, 'destaque'::text, 'premium'::text]))),
  constraint businesses_status_check CHECK ((status = ANY (ARRAY['active'::text, 'hidden'::text, 'draft'::text]))),
  constraint businesses_pkey PRIMARY KEY (id),
  constraint businesses_slug_key UNIQUE (slug)
);
alter table public.businesses enable row level security;

create table public.cardapio_itens (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  categoria text default ''::text not null,
  nome text not null,
  descricao text default ''::text not null,
  preco numeric(10,2),
  foto_url text,
  no_totem boolean default false not null,
  ativo boolean default true not null,
  ordem integer default 0 not null,
  criado_em timestamp with time zone default now() not null,
  constraint cardapio_itens_categoria_check CHECK ((char_length(categoria) <= 60)),
  constraint cardapio_itens_descricao_check CHECK ((char_length(descricao) <= 300)),
  constraint cardapio_itens_foto_url_check CHECK (((foto_url IS NULL) OR (foto_url ~ '^https://'::text))),
  constraint cardapio_itens_nome_check CHECK (((char_length(nome) >= 2) AND (char_length(nome) <= 80))),
  constraint cardapio_itens_preco_check CHECK (((preco IS NULL) OR (preco >= (0)::numeric))),
  constraint cardapio_itens_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint cardapio_itens_pkey PRIMARY KEY (id)
);
alter table public.cardapio_itens enable row level security;

create table public.concierge_uso (
  id bigint default nextval('concierge_uso_id_seq'::regclass) not null,
  visitante text default ''::text not null,
  ip text default ''::text not null,
  criado_em timestamp with time zone default now() not null,
  constraint concierge_uso_pkey PRIMARY KEY (id)
);
alter table public.concierge_uso enable row level security;

create table public.config (
  chave text not null,
  valor text default ''::text not null,
  atualizado_em timestamp with time zone default now(),
  constraint config_pkey PRIMARY KEY (chave)
);
alter table public.config enable row level security;

create table public.donos_historico (
  id bigint default nextval('donos_historico_id_seq'::regclass) not null,
  business_id uuid not null,
  user_id uuid,
  email text,
  acao text not null,
  metodo text,
  motivo text,
  por uuid,
  em timestamp with time zone default now() not null,
  constraint donos_historico_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint donos_historico_pkey PRIMARY KEY (id)
);
alter table public.donos_historico enable row level security;

create table public.edicoes (
  id bigint default nextval('edicoes_id_seq'::regclass) not null,
  criado_em timestamp with time zone default now() not null,
  business_id uuid not null,
  user_id uuid,
  campos jsonb not null,
  constraint edicoes_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint edicoes_pkey PRIMARY KEY (id)
);
alter table public.edicoes enable row level security;

create table public.events (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text default ''::text not null,
  category text default ''::text not null,
  date_start date not null,
  date_end date,
  time_start text default ''::text not null,
  location text default ''::text not null,
  image_url text default ''::text not null,
  link text default ''::text not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  constraint events_pkey PRIMARY KEY (id)
);
alter table public.events enable row level security;

create table public.interactions (
  id bigint not null,
  business_id uuid,
  kind text not null,
  term text default ''::text not null,
  results integer default '-1'::integer not null,
  visitor text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  source text,
  path text,
  constraint interactions_kind_check CHECK ((kind = ANY (ARRAY['visita'::text, 'pagina'::text, 'view'::text, 'tel'::text, 'whatsapp'::text, 'rota'::text, 'site'::text, 'instagram'::text, 'busca'::text, 'parceiro'::text, 'lead'::text, 'cupom'::text, 'compartilhar'::text]))),
  constraint interactions_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL,
  constraint interactions_pkey PRIMARY KEY (id)
);
alter table public.interactions enable row level security;

create table public.leads (
  id bigint not null,
  name text not null,
  phone text not null,
  email text default ''::text not null,
  company text default 'portal'::text not null,
  interest text default 'outro'::text not null,
  message text default ''::text not null,
  page text default ''::text not null,
  status text default 'novo'::text not null,
  notes text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint leads_company_check CHECK ((company = ANY (ARRAY['portal'::text, 'toca'::text, 'construtora'::text]))),
  constraint leads_status_check CHECK ((status = ANY (ARRAY['novo'::text, 'contatado'::text, 'proposta'::text, 'fechado'::text, 'perdido'::text, 'spam'::text]))),
  constraint leads_pkey PRIMARY KEY (id)
);
alter table public.leads enable row level security;

create table public.localizacao_sugestoes (
  business_id uuid not null,
  nome_guia text,
  nome_google text,
  endereco_google text,
  place_id text,
  lat double precision,
  lng double precision,
  confianca real,
  consultado_em timestamp with time zone default now(),
  constraint localizacao_sugestoes_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint localizacao_sugestoes_pkey PRIMARY KEY (business_id)
);
alter table public.localizacao_sugestoes enable row level security;

create table public.ofertas (
  id uuid default gen_random_uuid() not null,
  criado_em timestamp with time zone default now() not null,
  business_id uuid not null,
  titulo text not null,
  regras text,
  inicio timestamp with time zone default now() not null,
  fim timestamp with time zone,
  ativo boolean default true not null,
  usos integer default 0 not null,
  constraint ofertas_regras_check CHECK ((char_length(regras) <= 200)),
  constraint ofertas_titulo_check CHECK (((char_length(titulo) >= 4) AND (char_length(titulo) <= 80))),
  constraint ofertas_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint ofertas_pkey PRIMARY KEY (id)
);
alter table public.ofertas enable row level security;

create table public.pagamentos (
  id uuid default gen_random_uuid() not null,
  criado_em timestamp with time zone default now() not null,
  business_id uuid,
  nome_negocio text not null,
  contato_nome text,
  contato_whatsapp text,
  contato_email text,
  plano text not null,
  valor numeric(10,2) not null,
  status text default 'pendente'::text not null,
  mp_preference_id text,
  mp_payment_id text,
  metodo text,
  aprovado_em timestamp with time zone,
  vigente_ate timestamp with time zone,
  constraint pagamentos_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'aprovado'::text, 'recusado'::text, 'cancelado'::text, 'estornado'::text]))),
  constraint pagamentos_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL,
  constraint pagamentos_plano_fkey FOREIGN KEY (plano) REFERENCES planos(id),
  constraint pagamentos_pkey PRIMARY KEY (id)
);
alter table public.pagamentos enable row level security;

create table public.planos (
  id text not null,
  nome text not null,
  preco numeric(10,2) not null,
  dias integer default 30 not null,
  beneficios text[] default '{}'::text[] not null,
  ordem integer default 0 not null,
  ativo boolean default true not null,
  constraint planos_pkey PRIMARY KEY (id)
);
alter table public.planos enable row level security;

create table public.push_abertura (
  endpoint text not null,
  business_id uuid not null,
  criado_em timestamp with time zone default now() not null,
  constraint push_abertura_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint push_abertura_endpoint_fkey FOREIGN KEY (endpoint) REFERENCES push_assinaturas(endpoint) ON DELETE CASCADE,
  constraint push_abertura_pkey PRIMARY KEY (endpoint, business_id)
);
alter table public.push_abertura enable row level security;

create table public.push_assinaturas (
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  criado_em timestamp with time zone default now() not null,
  visitor text,
  chegada date,
  dias integer,
  ativo boolean default true not null,
  ultimo_erro text,
  constraint push_assinaturas_pkey PRIMARY KEY (endpoint)
);
alter table public.push_assinaturas enable row level security;

create table public.push_campanhas (
  id uuid default gen_random_uuid() not null,
  criado_em timestamp with time zone default now() not null,
  business_id uuid not null,
  criado_por uuid,
  texto text not null,
  agendado_para timestamp with time zone not null,
  status text default 'agendada'::text not null,
  enviada_em timestamp with time zone,
  enviados integer default 0 not null,
  alcance integer default 0 not null,
  constraint push_campanhas_status_check CHECK ((status = ANY (ARRAY['agendada'::text, 'enviada'::text, 'cancelada'::text]))),
  constraint push_campanhas_texto_check CHECK (((char_length(texto) >= 10) AND (char_length(texto) <= 120))),
  constraint push_campanhas_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint push_campanhas_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id) ON DELETE SET NULL,
  constraint push_campanhas_pkey PRIMARY KEY (id)
);
alter table public.push_campanhas enable row level security;

create table public.push_envios (
  endpoint text not null,
  chave text not null,
  enviado_em timestamp with time zone default now() not null,
  constraint push_envios_endpoint_fkey FOREIGN KEY (endpoint) REFERENCES push_assinaturas(endpoint) ON DELETE CASCADE,
  constraint push_envios_pkey PRIMARY KEY (endpoint, chave)
);
alter table public.push_envios enable row level security;

create table public.reivindicacoes (
  id uuid default gen_random_uuid() not null,
  criado_em timestamp with time zone default now() not null,
  business_id uuid not null,
  nome_contato text not null,
  whatsapp text not null,
  email text not null,
  cnpj text,
  cnpj_nome text,
  cnpj_situacao text,
  cnpj_municipio text,
  cnpj_confere boolean,
  codigo text not null,
  status text default 'pendente'::text not null,
  decidido_em timestamp with time zone,
  observacao text,
  user_id uuid,
  constraint reivindicacoes_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'verificada'::text, 'recusada'::text]))),
  constraint reivindicacoes_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint reivindicacoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL,
  constraint reivindicacoes_pkey PRIMARY KEY (id)
);
alter table public.reivindicacoes enable row level security;

create table public.totem_artes (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  imagem_url text not null,
  ativo boolean default true not null,
  ordem integer default 0 not null,
  criado_em timestamp with time zone default now() not null,
  constraint totem_artes_imagem_url_check CHECK ((imagem_url ~ '^https://'::text)),
  constraint totem_artes_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  constraint totem_artes_pkey PRIMARY KEY (id)
);
alter table public.totem_artes enable row level security;
