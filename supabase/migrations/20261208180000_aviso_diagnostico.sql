-- Aviso por e-mail a cada diagnóstico novo.
-- Depois do insert em leads_diagnostico, o banco chama a Edge Function aviso-diagnostico pelo pg_net.
-- A chamada é assíncrona: o formulário não espera o e-mail sair.
--
-- A URL da função e o segredo ficam no Vault, nunca neste arquivo, porque o repositório é público.
-- Rodar uma vez no editor SQL, trocando os valores:
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/aviso-diagnostico', 'aviso_diagnostico_url');
--   select vault.create_secret('<o mesmo AVISO_SECRET da função>', 'aviso_diagnostico_secret');
--
-- Se o aviso falhar, o diagnóstico continua gravado: o gatilho nunca devolve erro.

create extension if not exists pg_net with schema extensions;

create or replace function public.avisar_diagnostico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_segredo text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'aviso_diagnostico_url';
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'aviso_diagnostico_secret';
  if v_url is null or v_segredo is null then
    return new;
  end if;

  perform net.http_post(
    url := v_url,
    body := to_jsonb(new),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aviso-secret', v_segredo),
    timeout_milliseconds := 20000
  );
  return new;
exception when others then
  raise warning 'Aviso de diagnóstico não enviado: %', sqlerrm;
  return new;
end;
$$;

-- só o gatilho usa a função; ninguém chama direto pela API
revoke all on function public.avisar_diagnostico() from public, anon, authenticated;

drop trigger if exists leads_diagnostico_aviso on public.leads_diagnostico;
create trigger leads_diagnostico_aviso
  after insert on public.leads_diagnostico
  for each row execute function public.avisar_diagnostico();
