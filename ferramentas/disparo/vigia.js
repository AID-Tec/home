#!/usr/bin/env node
/* =========================================================================
   VIGIA da rotina do Pacto — ferramentas/disparo/vigia.js
   ---------------------------------------------------------------------------
   Por que existe: o rotina.yml avisa a cada execução (sucesso ou falha), mas
   NÃO avisa quando nada acontece — cron que não dispara, workflow travado,
   envio que roda e não sai nada. O dono só descobre vendo o GitHub.

   Este script roda 1x por dia (20:30 de Brasília, depois do último gatilho)
   e responde UMA pergunta: "a rotina de hoje rodou e enviou?" — se o
   agendador atrasar e o vigia cair no dia seguinte antes das 19h, ele julga
   o último dia útil anterior (D-06: era isso que escondeu os incidentes de
   23/11 e 30/11 — rodava atrasado e emitia só "leitura").

   O que olha (tudo leitura, nada é enviado):
     1. os runs do workflow "Pacto · rotina de envio" do dia julgado;
     2. se os 6 gatilhos (9h07, 13h07, 15h07, 17h07, 18h07, 19h30 BRT)
        dispararam;
     3. quantos e-mails saíram hoje (tabela envios do painel);
     4. o tamanho da fila (dry-run do próprio disparar.js);
     5. negociação parada (decisão do dono, 13/11/2026): leads com status
        demo/ligou/zap sem movimento há 5 dias úteis — só CONTAGEM na
        mensagem; quem retoma a conversa é o dono (o sistema NÃO manda
        e-mail em negociação em curso). Nada é apagado nunca.

   Depois manda UM aviso no WhatsApp/Telegram (notifier local, com reserva no
   Render) com o veredito. Sem dado de prospecto na mensagem — só contagem
   (o log do Actions é público, mesma regra do modo sigilo do disparar.js).

   Uso:
     node vigia.js                          avisa (é o que o Actions roda)
     node vigia.js --sem-aviso              só imprime o que seria mandado (teste)
     node vigia.js --projeto gorjeta-salvador   vigia outra região (padrão: franca)
   ========================================================================= */
'use strict';

const { execFileSync } = require('child_process');
const path = require('path');
const { PROJETO_PADRAO, PROJETOS, achaProjeto, projetoDosArgs } = require('../projetos');

const BASE = path.join(__dirname, '..', '..');
const ARQ_ENV = path.join(BASE, '.env');
const NOME_WORKFLOW = 'Pacto · rotina de envio';
/* multi-região: --projeto TAG (padrão gorjeta-franca) escolhe os dados do
   banco e o ritmo; o catálogo fica em ferramentas/projetos.js. Flag sem valor
   = erro claro (exit 2); nunca cai calada em Franca. */
const _brutoProjeto = projetoDosArgs(process.argv.slice(2));
if (_brutoProjeto === '') {
  console.error('--projeto sem valor (use: ' + Object.keys(PROJETOS).join(', ') + ')');
  process.exit(2);
}
const PROJETO = _brutoProjeto === null ? PROJETO_PADRAO : _brutoProjeto;
let PROJ;
try { PROJ = achaProjeto(PROJETO); } catch (e) {
  console.error(e.message);
  process.exit(2);
}
const RITMO_DIA = PROJ.ritmo;  // ritmo do projeto (ver ferramentas/projetos.js)
const NEG_DIAS_UTEIS = 5;               // negociação parada: demo/ligou/zap sem
                                        // movimento há 5 dias úteis (dono, 13/11/2026)
const TZ = 'America/Sao_Paulo';
const GATILHOS_UTC = [12, 16, 18, 20, 21, 22]; // 09:07, 13:07, 15:07, 17:07, 18:07 e 19:30 de Brasília
const TOL_ATRASO_MIN = 210;             // o GitHub já atrasou 3h; 17:51 p/ 18:00
const DIA_EN = { Mon: 'seg', Tue: 'ter', Wed: 'qua', Thu: 'qui', Fri: 'sex',
                 Sat: 'sab', Sun: 'dom' };

/* ----------------------------- leituras --------------------------------- */
function leChaves() {
  const env = Object.assign({}, process.env);
  try {
    require('fs').readFileSync(ARQ_ENV, 'utf8').split(/\r?\n/).forEach(linha => {
      const l = linha.trim();
      if (!l || l[0] === '#' || l.indexOf('=') < 1) return;
      const k = l.slice(0, l.indexOf('=')).trim();
      let v = l.slice(l.indexOf('=') + 1).trim();
      if ((v[0] === '"' && v[v.length - 1] === '"') || (v[0] === "'" && v[v.length - 1] === "'")) v = v.slice(1, -1);
      if (!(k in env) || env[k] === '') env[k] = v;
    });
  } catch (e) { /* sem arquivo: só o ambiente */ }
  return env;
}

function cfgApp() {
  const fs = require('fs');
  const txt = fs.readFileSync(path.join(BASE, 'pacto', 'app.js'), 'utf8');
  const url = /var SB_URL\s*=\s*'([^']+)'/.exec(txt);
  const key = /var SB_KEY\s*=\s*'([^']+)'/.exec(txt);
  if (!url || !key) throw new Error('nao achei SB_URL/SB_KEY em pacto/app.js');
  return { url: url[1], anon: key[1] };
}

/* relógio de Brasília — mesma ideia do brl() do disparar.js */
function brt(d) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(d);
  const g = t => (p.find(x => x.type === t) || {}).value;
  return {
    iso: g('year') + '-' + g('month') + '-' + g('day'),
    hora: Number(g('hour')),
    rotulo: (DIA_EN[g('weekday')] || g('weekday')) + ' ' + g('day') + '/' + g('month') +
            ' ' + g('hour') + ':' + g('minute')
  };
}

/* ------------------------------ GitHub ---------------------------------- */
async function gh(tok, caminho) {
  const r = await fetch('https://api.github.com/' + caminho, {
    headers: { Authorization: 'token ' + tok, Accept: 'application/vnd.github+json',
               'User-Agent': 'aid-vigia' }
  });
  if (!r.ok) throw new Error('GitHub ' + caminho + ' -> ' + r.status);
  return r.json();
}

/* gatilhos de hoje que NÃO dispararam (janela: -15min a +210min do cron) */
function gatilhosFaltando(runs) {
  const faltando = [];
  for (const h of GATILHOS_UTC) {
    const alvo = h * 60;
    const achou = runs.some(r => {
      if ((r.event || '') !== 'schedule') return false;
      const d = new Date(r.created_at);
      const min = d.getUTCHours() * 60 + d.getUTCMinutes();
      const naJanela = m => m >= alvo - 15 && m <= alvo + TOL_ATRASO_MIN;
      return naJanela(min) || naJanela(min + 1440);
    });
    if (!achou) faltando.push(String(h - 3).padStart(2, '0') + 'h');  // UTC-3 = BRT
  }
  return faltando;
}

/* Projeto dono de um run do rotina.yml (multi-região): o run-name carrega
   "[<tag>]" — agendados = gorjeta-franca; workflow_dispatch = projeto
   escolhido. Run antigo sem marca pertence ao projeto padrão. */
function projetoDoRun(run) {
  const txt = String((run && run.name) || '') + ' ' + String((run && run.display_title) || '');
  const m = /\[(gorjeta-[a-z0-9-]+)\]/.exec(txt);
  return m ? m[1] : PROJETO_PADRAO;
}

/* -------------------------- painel e fila ------------------------------- */
/* login do painel (mesma autenticação para todas as leituras) */
async function loginPainel(cfg, env) {
  const r = await fetch(cfg.url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: cfg.anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.PACTO_EMAIL, password: env.PACTO_SENHA })
  });
  if (!r.ok) throw new Error('login do painel falhou (' + r.status + ')');
  return (await r.json()).access_token;
}

async function enviadosHoje(cfg, tok, isoDia) {
  const ini = isoDia + 'T03:00:00.000Z';            // 00:00 de Brasília
  const q = await fetch(cfg.url + '/rest/v1/envios?select=id&projeto=eq.' + PROJETO +
    '&enviado_em=gte.' + encodeURIComponent(ini) + '&limit=10000',
    { headers: { apikey: cfg.anon, Authorization: 'Bearer ' + tok } });
  if (!q.ok) throw new Error('nao li envios (' + q.status + ')');
  return (await q.json()).length;
}

/* dias úteis (seg–sex) entre a data ISO e hoje; 0 se for o mesmo dia.
   Conta de manhã (12:00Z) para não escorregar no fuso. */
function diasUteisAte(isoDe, isoHoje) {
  const d = new Date(isoDe + 'T12:00:00Z');
  const h = new Date(isoHoje + 'T12:00:00Z');
  let n = 0;
  for (let t = new Date(d); t < h; t.setUTCDate(t.getUTCDate() + 1)) {
    const w = t.getUTCDay();
    if (w >= 1 && w <= 5) n++;
  }
  return n;
}

/* negociação parada (decisão do dono, 13/11/2026): demo/ligou/zap sem
   movimento (atualizado_em, que o painel grava a cada mudança de status)
   há NEG_DIAS_UTEIS dias úteis. O sistema NÃO manda e-mail em negociação
   em curso — quem retoma é o dono; o vigia só avisa. A mensagem leva só
   CONTAGEM por status (log do Actions é público): o "quem" se vê no
   painel, filtrando pelo status. */
async function negociacoesParadas(cfg, tok, isoHoje) {
  const r = await fetch(cfg.url + '/rest/v1/prospectos?select=status,atualizado_em' +
    '&projeto=eq.' + PROJETO + '&status=in.(demo,ligou,zap)&limit=5000',
    { headers: { apikey: cfg.anon, Authorization: 'Bearer ' + tok } });
  if (!r.ok) throw new Error('nao li prospectos (' + r.status + ')');
  const rows = await r.json();
  const cont = { demo: 0, ligou: 0, zap: 0 };
  let paradas = 0;
  for (const x of rows) {
    const dt = x.atualizado_em ? new Date(x.atualizado_em) : null;
    if (!dt || isNaN(dt)) continue;
    const dia = brt(dt).iso;
    if (diasUteisAte(dia, isoHoje) >= NEG_DIAS_UTEIS) {
      paradas++;
      cont[x.status] = (cont[x.status] || 0) + 1;
    }
  }
  return { paradas: paradas, cont: cont };
}

/* fila: reaproveita o dry-run testado do disparar.js (nada sai no --rotina) */
function lerFila(projeto) {
  const vazio = { vencidos: null, aguardando: null };
  let out = '';
  try {
    out = execFileSync(process.execPath,
      [path.join(__dirname, 'disparar.js'), '--rotina', '--projeto', projeto || PROJETO],
      { cwd: BASE, encoding: 'utf8', timeout: 180000, env: process.env,
        maxBuffer: 8 * 1024 * 1024 });
  } catch (e) {
    out = String(e.stdout || '');      // pode sair com código != 0 e ainda ter a lista
  }
  if (!out) return vazio;
  const v = /vencidos pra enviar \.+\s*(\d+)/.exec(out);
  const a = /aguardando vencer \.+\s*(\d+)/.exec(out);
  return { vencidos: v ? Number(v[1]) : null, aguardando: a ? Number(a[1]) : null };
}

/* --------------------------- julgamento --------------------------------- */
/* Dia completo a julgar (D-06): depois das 19h de Brasília julga o próprio
   dia; antes disso (vigia atrasado para a madrugada/dia seguinte) julga o
   último dia ÚTIL anterior — seg–sex, mesmo feriado, porque o cron do
   Actions não conhece feriado. É o que impede o "só leitura" que escondeu
   os incidentes de 23/11 e 30/11. Puro: testável sem rede. */
function diaJulgado(hoje) {
  const d = new Date(hoje.iso + 'T12:00:00Z');
  const finde = d.getUTCDay() === 0 || d.getUTCDay() === 6;
  if (finde || hoje.hora < 19) {
    do { d.setUTCDate(d.getUTCDate() - 1); } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  }
  return d.toISOString().slice(0, 10);
}

/* rótulo curto de um dia ISO: "seg 30/11" */
function rotuloDia(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  const wd = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'][d.getUTCDay()];
  return wd + ' ' + iso.slice(8, 10) + '/' + iso.slice(5, 7);
}

/* Veredito do dia julgado — função pura (fixtures nos testes).
   c: { agendados, rodando, falhou, faltando, enviados, fila, neg }
   Devolve { nivel: ok|alerta|erro, motivos: [] }. O dia julgado é SEMPRE
   completo (diaJulgado garante), por isso não existe mais "info". */
function julga(c) {
  let nivel = 'ok';
  const motivos = [];
  const manual = !!c.manual;   /* projeto sem cron (piloto): só dispatch manual */
  if (!manual && c.agendados.length === 0 && c.rodando === 0) {
    nivel = 'erro';
    motivos.push('NENHUM gatilho disparou — o cron não rodou.');
  } else if (c.faltando.length) {
    nivel = 'alerta';
    motivos.push('gatilho das ' + c.faltando.join(' e ') + ' não disparou (ou está atrasado).');
  }
  if (manual && c.agendados.length === 0 && c.rodando === 0 &&
      (c.fila.vencidos || 0) > 0) {
    if (nivel === 'ok') nivel = 'alerta';
    motivos.push('fila com ' + c.fila.vencidos + ' vencido(s) e nenhum dispatch manual hoje — rode o workflow à mão.');
  }
  if (c.falhou) {
    if (nivel !== 'erro') nivel = 'alerta';
    motivos.push(c.falhou + ' execução(ões) FALHOU — ver o log do Actions.');
  }
  if (c.enviados === 0 && (c.fila.vencidos || 0) > 0 &&
      c.agendados.length + c.rodando > 0) {
    nivel = 'erro';
    motivos.push('rodou mas NADA saiu (' + c.fila.vencidos +
      ' vencidos na fila) — pode ser cofre de segredos vazio ou trava de horário.');
  } else if (c.enviados > 0 && c.enviados < RITMO_DIA &&
             (c.fila.vencidos || 0) >= RITMO_DIA) {
    if (nivel === 'ok') nivel = 'alerta';
    motivos.push('só ' + c.enviados + ' de ' + RITMO_DIA + ' saíram com ' +
      c.fila.vencidos + ' vencidos.');
  }
  if (c.rodando) motivos.push(c.rodando + ' execução ainda rodando.');
  if (c.neg && c.neg.paradas) {
    if (nivel === 'ok') nivel = 'alerta';
    motivos.push(c.neg.paradas + ' negociação(ões) parada(s) há ' + NEG_DIAS_UTEIS +
      '+ dias úteis (demo ' + c.neg.cont.demo + ' · ligou ' + c.neg.cont.ligou +
      ' · zap ' + c.neg.cont.zap + ') — não é a rotina: retomar a conversa no painel.');
  }
  return { nivel: nivel, motivos: motivos };
}

/* ------------------------------ aviso ----------------------------------- */async function avisar(env, titulo, mensagem) {
  const local = env.NOTIFIER_LOCAL_URL;
  const nuvem = env.NOTIFIER_URL;
  const chave = env.NOTIFIER_KEY;
  if (!local && !nuvem) { console.log('[sem notifier configurado]'); return false; }
  const corpo = JSON.stringify({ fonte: 'github-actions', titulo, mensagem });
  const manda = async url => {
    try {
      const r = await fetch(url + '/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-notifier-key': chave || '' },
        body: corpo
      });
      return r.ok;
    } catch (e) { return false; }
  };
  if (local && await manda(local)) return true;
  if (nuvem && await manda(nuvem)) return true;
  return false;
}

/* ------------------------------- main ----------------------------------- */
async function main() {
  const semAviso = process.argv.includes('--sem-aviso');
  const env = leChaves();
  const agora = new Date();
  const hoje = brt(agora);

  /* 1) runs de hoje */
  const token = env.GH_TOKEN || env.GITHUB_TOKEN || env.TOKEN_CLASSIC;
  const repo = process.env.GITHUB_REPOSITORY || 'AID-Tec/home';
  if (!token) throw new Error('sem token do GitHub (GH_TOKEN ou TOKEN_CLASSIC)');

  const wfs = await gh(token, 'repos/' + repo + '/actions/workflows?per_page=100');
  const wf = (wfs.workflows || []).find(w => w.name === NOME_WORKFLOW);
  if (!wf) throw new Error('nao achei o workflow "' + NOME_WORKFLOW + '"');

  const rr = await gh(token, 'repos/' + repo + '/actions/workflows/' + wf.id +
    '/runs?per_page=50');
  /* dia julgado: hoje se já passou das 19h; senão o último dia útil
     anterior (o agendador atrasa e o vigia cai na madrugada — D-06) */
  const dia = diaJulgado(hoje);
  const atrasado = dia !== hoje.iso;
  /* multi-região: cada run pertence a UM projeto (run-name "[<tag>]").
     Só entram no veredito os runs do projeto deste vigia; o piloto de um
     projeto sem cron (manual) é julgado só pelos dispatches manuais dele. */
  const manual = PROJETO !== PROJETO_PADRAO;
  const runs = (rr.workflow_runs || [])
    .filter(r => brt(new Date(r.created_at)).iso === dia)
    .filter(r => projetoDoRun(r) === PROJETO);
  const agendados = manual ? runs : runs.filter(r => (r.event || '') === 'schedule');
  const ok = runs.filter(r => r.conclusion === 'success').length;
  const falhou = runs.filter(r => r.conclusion === 'failure').length;
  const rodando = runs.filter(r => r.status === 'queued' || r.status === 'in_progress').length;
  const faltando = manual ? [] : gatilhosFaltando(agendados);

  /* 2) quanto saiu no dia julgado + fila + negociação parada */
  const cfg = cfgApp();
  const tokPainel = await loginPainel(cfg, env);
  const enviados = await enviadosHoje(cfg, tokPainel, dia);
  const neg = await negociacoesParadas(cfg, tokPainel, hoje.iso);
  const fila = lerFila(PROJETO);

  /* 3) veredito do dia julgado (sempre completo — função pura, testada) */
  const v = julga({ agendados, rodando, falhou, faltando, enviados, fila, neg, manual });
  const nivel = v.nivel;
  const motivos = v.motivos;
  if (atrasado) {
    motivos.unshift('vigia rodou atrasado — julgando o último dia útil (' +
      rotuloDia(dia) + '), não o de hoje.');
  }

  const icone = nivel === 'erro' ? '🔴' : nivel === 'alerta' ? '⚠️' : '✅';
  const marcaProjeto = PROJETO === PROJETO_PADRAO ? '' : ' [' + PROJETO + ']';
  const titulo = icone + ' Pacto · vigia' + marcaProjeto + ' ' + rotuloDia(dia) + ' ' +
    (nivel === 'ok' ? '— tudo certo' : nivel === 'alerta' ? '— atenção' : '— PROBLEMA');

  const linhas = [
    rotuloDia(dia) + (atrasado ? ' (julgado em ' + hoje.rotulo + ')' : ''),
    manual ? ('dispatches manuais: ' + runs.length +
      (ok ? ' · ' + ok + ' ok' : '') + (falhou ? ' · ' + falhou + ' falhou ❌' : ''))
      : ('gatilhos: ' + (agendados.length + rodando) + ' de ' + GATILHOS_UTC.length +
      (ok ? ' · ' + ok + ' ok' : '') + (falhou ? ' · ' + falhou + ' falhou ❌' : '')),
    'enviados: ' + enviados + ' de ' + RITMO_DIA,
    'fila: ' + (fila.vencidos != null ? fila.vencidos + ' vencidos' : '?') +
      (fila.aguardando != null ? ' · ' + fila.aguardando + ' aguardando' : '')
  ];
  if (motivos.length) {
    linhas.push('');
    motivos.forEach(m => linhas.push('• ' + m));
    linhas.push('');
    linhas.push('https://github.com/' + repo + '/actions');
  }
  const mensagem = linhas.join('\n');

  console.log(titulo);
  console.log('-'.repeat(60));
  console.log(mensagem);

  if (semAviso) { console.log('\n(--sem-aviso: nada foi mandado)'); return; }

  const entregue = await avisar(env, titulo, mensagem);
  console.log('\naviso: ' + (entregue ? 'entregue ✓' : 'NÃO entregue (notifier off?)'));
  if (!entregue) process.exitCode = 1;   // o Actions mostra vermelho e tenta de novo
}

if (require.main === module) {
  main().catch(e => {
    console.error('VIGIA QUEBROU: ' + (e && e.message ? e.message : e));
    process.exitCode = 1;
  });
}

/* exportado só para os testes (testes/vigia.test.js) — o CLI é o main acima */
module.exports = { gatilhosFaltando, GATILHOS_UTC, brt, diaJulgado, rotuloDia, julga, projetoDoRun };
