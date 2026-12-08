// Edge Function: manda um e-mail a cada diagnóstico novo.
// Quem chama é o gatilho public.avisar_diagnostico (migração 20261208180000), pelo pg_net, logo depois do insert.
// Envia pelo SMTP da Hostinger na porta 465, porque as Edge Functions bloqueiam as portas 25 e 587.
// Publicar com --no-verify-jwt: a proteção é o cabeçalho x-aviso-secret, que só o banco conhece.
// Segredos (supabase secrets set): SMTP_USER, SMTP_PASS e AVISO_SECRET; opcionais: SMTP_HOST e AVISO_PARA
// (destinatários separados por vírgula; sem ele, o aviso vai para o próprio SMTP_USER).
import nodemailer from 'npm:nodemailer@6.9.16';
import { montarEmail, type Lead } from './email.ts';

const env = (k: string) => (Deno.env.get(k) ?? '').trim();

// comparação em tempo constante, para o segredo não vazar pelo tempo de resposta
function iguais(a: string, b: string) {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let d = 0;
  for (let i = 0; i < ea.length; i++) d |= ea[i] ^ eb[i];
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Método não permitido', { status: 405 });

  const segredo = env('AVISO_SECRET');
  if (!segredo || !iguais(req.headers.get('x-aviso-secret') ?? '', segredo)) {
    return new Response('Não autorizado', { status: 401 });
  }

  let lead: Lead;
  try {
    lead = await req.json();
  } catch {
    return new Response('JSON inválido', { status: 400 });
  }
  if (!lead || typeof lead !== 'object' || Array.isArray(lead)) {
    return new Response('JSON inválido', { status: 400 });
  }

  const user = env('SMTP_USER');
  const pass = Deno.env.get('SMTP_PASS') ?? '';
  if (!user || !pass) return new Response('SMTP sem configuração', { status: 500 });

  const { assunto, texto, html } = montarEmail(lead);
  const transporte = nodemailer.createTransport({
    host: env('SMTP_HOST') || 'smtp.hostinger.com',
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  try {
    await transporte.sendMail({
      from: { name: 'Site NOVRA', address: user },
      to: env('AVISO_PARA') || user,
      subject: assunto,
      text: texto,
      html,
    });
  } catch (e) {
    // só a mensagem do erro: os dados do lead não vão para o log
    console.error('Aviso de diagnóstico não enviado:', e instanceof Error ? e.message : String(e));
    return new Response('Falha no envio', { status: 502 });
  }

  return new Response('ok');
});
