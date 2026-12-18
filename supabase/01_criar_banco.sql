-- ============================================================
-- ADCO – banco de dados (rodar 1 vez no SQL Editor do Supabase)
-- Pode rodar de novo sem erro.
-- ============================================================

-- Perfis: papel 'gestor' (administrador), 'obra' (login de unidade) ou 'instrutor'
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  papel text not null default 'instrutor',
  obra text,
  criado_em timestamptz not null default now()
);
alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('instrutor','gestor','obra'));

create table if not exists public.config (
  chave text primary key,
  valor jsonb,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  unidade text,
  funcao text,
  nome text,
  data date,
  media numeric,          -- média de 0 a 10 (sem trava de valor)
  dados jsonb not null    -- avaliação completa (itens, orientações, plano, laudo, assinaturas)
);
create index if not exists avaliacoes_unidade_idx on public.avaliacoes(unidade);
create index if not exists avaliacoes_criado_idx on public.avaliacoes(criado_em desc);

-- Funções auxiliares (security definer para não cair em recursão nas regras)
create or replace function public.is_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from perfis where id = auth.uid() and papel = 'gestor');
$$;
create or replace function public.minha_obra() returns text
language sql stable security definer set search_path = public as $$
  select obra from perfis where id = auth.uid() and papel = 'obra';
$$;

-- Cria o perfil automaticamente para cada usuário novo
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfis(id, nome, papel, obra)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          coalesce(new.raw_user_meta_data->>'papel', 'instrutor'),
          new.raw_user_meta_data->>'obra')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.novo_usuario();

-- Perfis de usuários que já existiam
insert into public.perfis(id, nome)
select id, split_part(email,'@',1) from auth.users on conflict (id) do nothing;

-- Regras de acesso (RLS)
alter table public.perfis enable row level security;
alter table public.config enable row level security;
alter table public.avaliacoes enable row level security;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select using (id = auth.uid() or is_gestor());
drop policy if exists perfis_gestor on public.perfis;
create policy perfis_gestor on public.perfis for all using (is_gestor()) with check (is_gestor());

drop policy if exists config_ler on public.config;
create policy config_ler on public.config for select using (auth.uid() is not null);
drop policy if exists config_gravar on public.config;
create policy config_gravar on public.config for all using (is_gestor()) with check (is_gestor());

-- Gestor: tudo. Login de unidade: só a própria unidade. Instrutor: só o que criou.
drop policy if exists aval_ler on public.avaliacoes;
create policy aval_ler on public.avaliacoes for select using (
  is_gestor() or (minha_obra() is not null and unidade = minha_obra())
  or (minha_obra() is null and criado_por = auth.uid()));
drop policy if exists aval_inserir on public.avaliacoes;
create policy aval_inserir on public.avaliacoes for insert with check (
  is_gestor() or (minha_obra() is not null and unidade = minha_obra())
  or (minha_obra() is null and auth.uid() is not null and criado_por = auth.uid()));
drop policy if exists aval_alterar on public.avaliacoes;
create policy aval_alterar on public.avaliacoes for update using (
  is_gestor() or (minha_obra() is not null and unidade = minha_obra())
  or (minha_obra() is null and criado_por = auth.uid()))
  with check (
  is_gestor() or (minha_obra() is not null and unidade = minha_obra())
  or (minha_obra() is null and criado_por = auth.uid()));
drop policy if exists aval_apagar on public.avaliacoes;
create policy aval_apagar on public.avaliacoes for delete using (
  is_gestor() or (minha_obra() is not null and unidade = minha_obra())
  or (minha_obra() is null and criado_por = auth.uid()));

-- Permissões da API (usuário logado)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.avaliacoes, public.config, public.perfis to authenticated;
grant execute on function public.is_gestor(), public.minha_obra() to authenticated;

-- Conferência
select policyname, tablename from pg_policies where schemaname='public' order by tablename, policyname;
