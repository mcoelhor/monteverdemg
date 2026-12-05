-- Políticas RLS, grants para anon/authenticated, triggers, buckets de Storage e jobs do pg_cron,
-- extraídos da produção em 27/11/2026. Somente configuração, sem dados.

-- ======================= POLÍTICAS RLS =======================
create policy "admin ve admins" on public.admins as PERMISSIVE for SELECT to authenticated
  using (((user_id = auth.uid()) OR private.is_admin()));
create policy avisos_admin on public.avisos as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy avisos_publico on public.avisos as PERMISSIVE for SELECT to anon, authenticated
  using ((ativo AND (inicio <= now()) AND ((fim IS NULL) OR (fim > now()))));
create policy "admin escreve imagens" on public.business_images as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy imagens_dono on public.business_images as PERMISSIVE for ALL to authenticated
  using (private.is_owner(business_id))
  with check (private.is_owner(business_id));
create policy "publico le imagens" on public.business_images as PERMISSIVE for SELECT to public
  using (true);
create policy donos_admin on public.business_owners as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy donos_veem_os_seus on public.business_owners as PERMISSIVE for SELECT to authenticated
  using (((user_id = auth.uid()) OR private.is_admin()));
create policy "admin escreve lugares" on public.businesses as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy lugares_do_dono on public.businesses as PERMISSIVE for SELECT to authenticated
  using (private.is_owner(id));
create policy "publico le ativos" on public.businesses as PERMISSIVE for SELECT to public
  using (((status = 'active'::text) OR private.is_admin()));
create policy cardapio_dono on public.cardapio_itens as PERMISSIVE for ALL to authenticated
  using ((private.is_owner(business_id) OR private.is_admin()))
  with check ((private.is_owner(business_id) OR private.is_admin()));
create policy cardapio_publico on public.cardapio_itens as PERMISSIVE for SELECT to anon, authenticated
  using ((ativo AND (EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = cardapio_itens.business_id) AND (b.status = 'active'::text))))));
create policy config_admin on public.config as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy config_leitura on public.config as PERMISSIVE for SELECT to anon, authenticated
  using (true);
create policy donos_historico_admin on public.donos_historico as PERMISSIVE for SELECT to public
  using (private.is_admin());
create policy edicoes_admin on public.edicoes as PERMISSIVE for SELECT to authenticated
  using (private.is_admin());
create policy "admin escreve eventos" on public.events as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy "publico le eventos ativos" on public.events as PERMISSIVE for SELECT to public
  using ((active OR private.is_admin()));
create policy "admin le cliques" on public.interactions as PERMISSIVE for SELECT to authenticated
  using (private.is_admin());
create policy "visitante registra clique" on public.interactions as PERMISSIVE for INSERT to anon, authenticated
  with check (((kind = ANY (ARRAY['visita'::text, 'pagina'::text, 'view'::text, 'tel'::text, 'whatsapp'::text, 'rota'::text, 'site'::text, 'instagram'::text, 'busca'::text, 'parceiro'::text, 'lead'::text, 'compartilhar'::text])) AND (char_length(term) <= 120) AND (char_length(visitor) <= 32)));
create policy "admin atualiza leads" on public.leads as PERMISSIVE for UPDATE to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy "admin le leads" on public.leads as PERMISSIVE for SELECT to authenticated
  using (private.is_admin());
create policy "visitante envia lead" on public.leads as PERMISSIVE for INSERT to anon, authenticated
  with check (((status = 'novo'::text) AND (notes = ''::text) AND ((char_length(name) >= 2) AND (char_length(name) <= 120)) AND ((char_length(phone) >= 8) AND (char_length(phone) <= 40)) AND (char_length(message) <= 2000)));
create policy ofertas_dono on public.ofertas as PERMISSIVE for ALL to authenticated
  using ((private.is_owner(business_id) OR private.is_admin()))
  with check ((private.is_owner(business_id) OR private.is_admin()));
create policy ofertas_publico on public.ofertas as PERMISSIVE for SELECT to anon, authenticated
  using (((ativo AND (inicio <= now()) AND ((fim IS NULL) OR (fim > now()))) OR private.is_owner(business_id) OR private.is_admin()));
create policy pagamentos_admin_edicao on public.pagamentos as PERMISSIVE for UPDATE to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy pagamentos_admin_leitura on public.pagamentos as PERMISSIVE for SELECT to authenticated
  using (private.is_admin());
create policy planos_admin on public.planos as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy planos_leitura on public.planos as PERMISSIVE for SELECT to anon, authenticated
  using ((ativo OR private.is_admin()));
create policy push_admin on public.push_assinaturas as PERMISSIVE for SELECT to authenticated
  using (private.is_admin());
create policy campanhas_dono_le on public.push_campanhas as PERMISSIVE for SELECT to authenticated
  using ((private.is_owner(business_id) OR private.is_admin()));
create policy reivindicacoes_admin on public.reivindicacoes as PERMISSIVE for ALL to authenticated
  using (private.is_admin())
  with check (private.is_admin());
create policy reivindicacoes_minhas on public.reivindicacoes as PERMISSIVE for SELECT to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)));
create policy artes_dono on public.totem_artes as PERMISSIVE for ALL to authenticated
  using ((private.is_owner(business_id) OR private.is_admin()))
  with check ((private.is_owner(business_id) OR private.is_admin()));
create policy artes_publico on public.totem_artes as PERMISSIVE for SELECT to anon, authenticated
  using ((ativo AND (EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = totem_artes.business_id) AND (b.status = 'active'::text))))));
-- Tabelas com RLS ligada e SEM nenhuma política (acesso só via service_role / funções SECURITY DEFINER):
--   public.concierge_uso, public.localizacao_sugestoes, public.push_abertura, public.push_envios

-- Storage (storage.objects)
create policy fotos_dono_apaga on storage.objects as PERMISSIVE for DELETE to authenticated
  using (((bucket_id = 'fotos'::text) AND ((storage.foldername(name))[1] = 'lugares'::text) AND private.is_owner(((storage.foldername(name))[2])::uuid)));
create policy fotos_dono_envia on storage.objects as PERMISSIVE for INSERT to authenticated
  with check (((bucket_id = 'fotos'::text) AND ((storage.foldername(name))[1] = 'lugares'::text) AND private.is_owner(((storage.foldername(name))[2])::uuid)));
create policy fotos_upload_temporario on storage.objects as PERMISSIVE for INSERT to authenticated
  with check (((bucket_id = 'fotos'::text) AND private.is_admin()));

-- ======================= BUCKETS =======================
-- bucket fotos       público=true  limite=2 MB    tipos={image/webp,image/jpeg,image/png}
-- bucket toca-posts  público=true  limite=8 MB    tipos={image/jpeg,image/png}
-- bucket mapas       público=true  limite=100 MB  tipos={application/octet-stream,application/json}
--   (escrita no bucket "mapas" só pela edge function mapa-pacotes com service_role)

-- ======================= GRANTS (anon / authenticated) =======================
-- Grants padrão do Supabase no schema public; a proteção efetiva é a RLS acima.
-- Exceções relevantes: businesses para anon tem SELECT só por coluna; push_campanhas só SELECT para authenticated;
-- donos_historico sem INSERT/UPDATE/DELETE. O schema private não tem grants para anon/authenticated.
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.admins to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.avisos to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.business_images to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.business_owners to anon, authenticated;
grant DELETE, INSERT, REFERENCES, TRIGGER, TRUNCATE, UPDATE on public.businesses to anon;
grant SELECT (address, amenities, cardapio_url, category, city, created_at, description, email, featured, hours, id, instagram, latitude, longitude, name, open_24h, phone, phone2, plan, plan_expires_at, slug, status, subcategory, tags, updated_at, urgency_group, verified_at, website, whatsapp) on public.businesses to anon;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.businesses to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.cardapio_itens to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.config to anon, authenticated;
grant REFERENCES, SELECT, TRIGGER, TRUNCATE on public.donos_historico to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.edicoes to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.events to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.interactions to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.leads to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.ofertas to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.pagamentos to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.planos to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.push_abertura to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.push_assinaturas to anon, authenticated;
grant SELECT on public.push_campanhas to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.push_envios to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.reivindicacoes to anon, authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.totem_artes to anon, authenticated;

-- ======================= TRIGGERS (do projeto; os internos do storage foram omitidos) =======================
CREATE TRIGGER trg_admin_por_email AFTER INSERT OR UPDATE OF email_confirmed_at, email ON auth.users FOR EACH ROW EXECUTE FUNCTION private.admin_por_email();
CREATE TRIGGER trg_log_dono AFTER INSERT OR DELETE ON public.business_owners FOR EACH ROW EXECUTE FUNCTION private.log_dono();
CREATE TRIGGER trg_um_dono BEFORE INSERT ON public.business_owners FOR EACH ROW EXECUTE FUNCTION private.um_dono_por_vez();
CREATE TRIGGER businesses_touch BEFORE UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER cardapio_limite BEFORE INSERT ON public.cardapio_itens FOR EACH ROW EXECUTE FUNCTION private.limite_cardapio();
CREATE TRIGGER leads_touch BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER ofertas_limite BEFORE INSERT OR UPDATE ON public.ofertas FOR EACH ROW EXECUTE FUNCTION private.limite_ofertas();
CREATE TRIGGER artes_limite BEFORE INSERT ON public.totem_artes FOR EACH ROW EXECUTE FUNCTION private.limite_artes();

-- ======================= PG_CRON =======================
-- job push-enviar  agenda="*/5 * * * *"
--   select net.http_post(
--     url := 'https://<PROJETO>.supabase.co/functions/v1/push?acao=enviar',
--     headers := jsonb_build_object('Content-Type','application/json',
--                'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
--     body := '{}'::jsonb, timeout_milliseconds := 50000);
-- (o segredo é lido do Vault na hora; nenhum valor fica no comando)
