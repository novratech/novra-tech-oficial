// Monta o e-mail de aviso a partir de uma linha de public.leads_diagnostico.
// Fica separado do index.ts para dar para gerar a prévia localmente sem enviar nada.

export type Lead = Record<string, unknown>;

const PAINEL = 'https://www.novratech.com.br/painel';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// texto de cada campo: listas viram "a · b", vazio vira ''
function valor(v: unknown): string {
  if (Array.isArray(v)) return v.filter(Boolean).map(String).join(' · ');
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

// mesma ordem e mesmos nomes do painel
const GRUPOS: [string, [string, string][]][] = [
  ['Contato', [
    ['nome', 'Nome'], ['cargo', 'Cargo'], ['empresa', 'Empresa'], ['segmento', 'Segmento'],
    ['email', 'E-mail'], ['whatsapp', 'WhatsApp'],
  ]],
  ['Porte e decisão', [
    ['faturamento', 'Faturamento'], ['investimento', 'Investimento'], ['urgencia', 'Urgência'],
    ['decisao', 'Decisão'], ['funcionarios', 'Funcionários'], ['time_operacao', 'Time de operação'],
  ]],
  ['Respostas', [
    ['desafio', 'Desafio'], ['impacto', 'Impacto'], ['perde_tempo', 'Onde perde tempo'],
    ['ja_tentou', 'Já tentou'], ['custo_inacao', 'Se nada mudar'], ['sistemas', 'Sistemas hoje'],
    ['solucoes', 'Soluções'],
  ]],
];

const FONTE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function montarEmail(lead: Lead) {
  const v = (k: string) => valor(lead[k]);
  const quem = v('empresa') || v('nome') || 'Sem nome';
  const criado = lead.created_at ? new Date(String(lead.created_at)) : new Date();
  const quando = criado.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const zap = v('whatsapp').replace(/\D/g, '');
  const linkZap = zap ? `https://wa.me/${zap}` : '';

  const assunto = ['Novo diagnóstico: ' + quem, v('faturamento'), v('urgencia')].filter(Boolean).join(' · ');

  // versão em texto puro, para quem lê sem HTML
  const texto = [
    `Novo diagnóstico recebido em ${quando}.`,
    '',
    ...GRUPOS.flatMap(([titulo, campos]) => {
      const linhas = campos.filter(([k]) => v(k)).map(([k, rotulo]) => `${rotulo}: ${v(k)}`);
      return linhas.length ? [titulo.toUpperCase(), ...linhas, ''] : [];
    }),
    linkZap ? `Chamar no WhatsApp: ${linkZap}` : '',
    `Abrir o painel: ${PAINEL}`,
    '',
    v('origem') ? `Origem: ${v('origem')}` : '',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim();

  const grupoHtml = ([titulo, campos]: [string, [string, string][]]) => {
    const linhas = campos.filter(([k]) => v(k));
    if (!linhas.length) return '';
    return `
    <tr><td style="padding:28px 32px 0;font-family:${FONTE};">
      <p style="margin:0 0 4px;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#6e6e73;">${esc(titulo)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${linhas.map(([k, rotulo]) => `
        <tr><td style="padding:12px 0;border-bottom:1px solid #e8e8ed;">
          <p style="margin:0;font-size:13px;color:#6e6e73;">${esc(rotulo)}</p>
          <p style="margin:3px 0 0;font-size:15px;line-height:1.45;color:#1d1d1f;">${esc(v(k))}</p>
        </td></tr>`).join('')}
      </table>
    </td></tr>`;
  };

  const subtitulo = [v('nome'), v('cargo')].filter(Boolean).join(', ');
  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(assunto)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f7;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;">
    <tr><td style="padding:32px 32px 0;font-family:${FONTE};">
      <p style="margin:0;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#6e6e73;">Novo diagnóstico · ${esc(quando)}</p>
      <h1 style="margin:10px 0 0;font-size:26px;line-height:1.2;font-weight:600;color:#1d1d1f;">${esc(quem)}</h1>
      ${subtitulo && subtitulo !== quem ? `<p style="margin:6px 0 0;font-size:16px;color:#6e6e73;">${esc(subtitulo)}</p>` : ''}
    </td></tr>
    <tr><td style="padding:22px 32px 0;font-family:${FONTE};">
      ${linkZap ? `<a href="${esc(linkZap)}" style="display:inline-block;margin:0 12px 8px 0;padding:12px 22px;border-radius:999px;background:#2a64f6;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">Chamar no WhatsApp</a>` : ''}
      <a href="${PAINEL}" style="display:inline-block;margin:0 0 8px;padding:12px 0;color:#1f5bd8;font-size:15px;font-weight:600;text-decoration:none;">Abrir o painel</a>
    </td></tr>
    ${GRUPOS.map(grupoHtml).join('')}
    <tr><td style="padding:28px 32px 32px;font-family:${FONTE};font-size:12px;line-height:1.5;color:#86868b;">
      Aviso automático do site novratech.com.br, enviado quando alguém conclui o formulário de diagnóstico.${v('origem') ? `<br>Origem: ${esc(v('origem'))}` : ''}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  return { assunto, texto, html };
}
