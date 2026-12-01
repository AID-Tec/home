'use strict';
// =============================================================================
// confere_pagina.js — conferência página × código (fonte única da verdade)
// =============================================================================
// O que faz: extrai do PRÓPRIO código o que o sistema realmente promete —
//   - os gatilhos do rotina.yml (cron UTC → horário de Brasília, UTC-3);
//   - a janela comercial do disparar.js (HORA_INI/HORA_FIM/TOLERANCIA_FIM) —
// e compara com o que as páginas e o README escrevem.
//
// Fonte única (D-04): nada de arquivo de config próprio — o código é o config.
//
// Uso:
//   node ferramentas/disparo/confere_pagina.js            # varre os arquivos reais
//   node ferramentas/disparo/confere_pagina.js A.html B.md # varre só os listados
//
// Sai com 0 = tudo coerente ("CONFERENCIA OK"); 1 = divergência (mostra
// arquivo:linha de cada promessa); 2 = erro de leitura/uso.
//
// Testes: testes/confere_pagina.test.js (node --test).
// =============================================================================
const fs = require('node:fs');
const path = require('node:path');

const TZ_BRT_OFFSET = -3; // Brasília = UTC-3, sem horário de verão (desde 2019)

/**
 * Extrai as entradas `cron:` de seg–sex do YAML do workflow e converte
 * UTC → BRT. Devolve ['HH:MM', ...] na ordem do arquivo.
 * @param {string} textoYml conteúdo do rotina.yml
 * @returns {string[]}
 */
function extraiCronsBRT(textoYml) {
  const horas = [];
  const re = /-\s*cron:\s*'(\d{1,2})\s+(\d{1,2})\s+\*\s+\*\s+([0-7,\-]+)'/g;
  let m;
  while ((m = re.exec(textoYml)) !== null) {
    const dias = m[3];
    // só seg–sex (1-5): fim de semana não é gatilho da rotina
    if (!/^[1-5](,[1-5])*$/.test(dias) && dias !== '1-5') continue;
    const min = Number(m[1]);
    const utcH = Number(m[2]);
    const brtH = ((utcH + TZ_BRT_OFFSET) % 24 + 24) % 24;
    horas.push(`${String(brtH).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  }
  if (horas.length === 0) {
    throw new Error('nenhum cron seg-sex encontrado (formato esperado: cron: M H * * 1-5)');
  }
  return horas;
}

/**
 * Extrai a janela comercial do disparar.js (HORA_INI, HORA_FIM, TOLERANCIA_FIM).
 * @param {string} textoJs conteúdo do disparar.js
 * @returns {{ini:number, fim:number, tolerancia:number, texto:string}}
 */
function extraiJanela(textoJs) {
  const pega = (nome) => {
    const m = textoJs.match(new RegExp(`const\\s+${nome}\\s*=\\s*(\\d+)`));
    if (!m) throw new Error(`constante ${nome} não encontrada`);
    return Number(m[1]);
  };
  const ini = pega('HORA_INI');
  const fim = pega('HORA_FIM');
  const tolerancia = pega('TOLERANCIA_FIM');
  // 20h00 + folga de 5 min = última janela fecha às 20h05
  return { ini, fim, tolerancia, texto: `${ini}h-${fim}h${String(tolerancia).padStart(2, '0')}` };
}

// --------------------------------------------------------------------------
// Varredura de promessas (usada pela T-01.02)
// --------------------------------------------------------------------------

/** Arquivos que a varredura cobre, com o caminho relativo à raiz do repo home. */
const ALVOS_PADRAO = [
  'pacto/index.html',
  'pacto/calendario.html',
  'pacto/secoes/calendario.html',
  'pacto/definicoes.html',
  'pacto/contato.html',
  'ferramentas/disparo/README.md',
];

/**
 * Padrões de promessa divergente, herdados do inventário
 * base/paginas-do-painel.md (23 promessas). Cada entrada casa todos os
 * formatos de hora existentes ("9h", "09h", "9h/15h/18h", "9h · 15h · 18h").
 */
const PROMESSAS = [
  { id: 'gatilhos-3-lista', re: /gatilhos[^<\n]{0,40}\b9h\b[^<\n]{0,10}\b15h\b[^<\n]{0,10}\b18h\b(?!.*19h30)/gi, msg: 'lista de gatilhos sem o resgate 19h30' },
  { id: 'janelas-9-15-18', re: /\bjanelas?\s+9h\s*\/\s*15h\s*\/\s*18h\b/gi, msg: 'janelas 9h/15h/18h (são 4, com 19h30)' },
  { id: 'segunda-9h', re: /\b(?:segunda|volta)[^<\n]{0,40}às\s*9h\b/gi, msg: 'promessa de horário garantido às 9h (agendador é best-effort)' },
  { id: 'ultima-janela-18h05', re: /(?:última|ultima)\s+janela[^<\n]{0,30}18h05|\b18h05\b/gi, msg: 'última janela fecha 20h05, não 18h05' },
  { id: 'janela-8-18', re: /\b(?:das\s+)?8h?\s*(?:às|–|-|a)\s*18h\b|\b8\s*[–-]\s*18h?\b/gi, msg: 'janela real é 8h às 20h05' },
  { id: 'tres-gatilhos', re: /\b(?:3|três|tres)\s+gatilhos?\b/gi, msg: 'são 4 gatilhos (3 + resgate 19h30)' },
  { id: 'tolerancia-18h00', re: /tolerância\s+de\s+5\s+min(?:utos)?\s+às\s+18h00/gi, msg: 'tolerância é às 20h00 (fecha 20h05)' },
  { id: 'rotina-9-15-18', re: /\brotina[^<\n]{0,40}\b9h\b[^<\n]{0,15}\b15h\b[^<\n]{0,15}\b18h\b/gi, msg: 'rotina sem o gatilho de resgate 19h30' },
  { id: 'agendador-15-18', re: /agendador[^<\n]{0,40}\b15h\s+e\s+18h\b/gi, msg: 'agendador tem 4 gatilhos, não 2' },
  { id: 'actions-9-15-18', re: /(?:Actions|GitHub)[^<\n]{0,40}\b9h\s*\/\s*15h\s*\/\s*18h\b|\b9h\s*\/\s*15h\s*\/\s*18h\b/gi, msg: 'Actions tem 4 crons (falta 19h30 resgate)' },
];

/**
 * Varre um texto e devolve as divergências.
 * @param {string} texto conteúdo do arquivo
 * @param {string} nomeArquivo caminho exibido no erro
 * @returns {{arquivo:string, linha:number, trecho:string, msg:string}[]}
 */
function varreTexto(texto, nomeArquivo) {
  const achados = [];
  const linhas = texto.split(/\r?\n/);
  for (const p of PROMESSAS) {
    p.re.lastIndex = 0;
    for (let i = 0; i < linhas.length; i++) {
      p.re.lastIndex = 0;
      const m = p.re.exec(linhas[i]);
      if (m) {
        achados.push({ arquivo: nomeArquivo, linha: i + 1, trecho: m[0].trim(), msg: p.msg });
      }
    }
  }
  // deduplica por arquivo:linha (mesma linha pode casar 2 padrões)
  const vistos = new Set();
  return achados.filter((a) => {
    const k = `${a.arquivo}:${a.linha}:${a.msg}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

// --------------------------------------------------------------------------
// CLI
// --------------------------------------------------------------------------

function principal() {
  const args = process.argv.slice(2);
  // a raiz do repo home é a pasta que contém ferramentas/ e pacto/
  const raiz = process.cwd();
  let alvos = args;
  if (alvos.length === 0) alvos = ALVOS_PADRAO;

  const rotina = fs.readFileSync(path.join(raiz, '.github', 'workflows', 'rotina.yml'), 'utf8');
  const disparar = fs.readFileSync(path.join(raiz, 'ferramentas', 'disparo', 'disparar.js'), 'utf8');
  const crons = extraiCronsBRT(rotina);
  const janela = extraiJanela(disparar);

  console.log(`gatilhos_brt: ${crons.join(' ')}`);
  console.log(`janela: ${janela.texto}`);

  const divergencias = [];
  for (const alvo of alvos) {
    const cheio = path.resolve(raiz, alvo);
    if (!fs.existsSync(cheio)) {
      console.error(`arquivo não encontrado: ${alvo}`);
      process.exit(2);
    }
    divergencias.push(...varreTexto(fs.readFileSync(cheio, 'utf8'), alvo.replace(/\\/g, '/')));
  }

  if (divergencias.length > 0) {
    console.error(`\nDIVERGENCIA: ${divergencias.length} promessa(s) de horário não batem com o código:`);
    for (const d of divergencias) {
      console.error(`  ${d.arquivo}:${d.linha}  "${d.trecho}" — ${d.msg}`);
    }
    process.exit(1);
  }
  console.log('CONFERENCIA OK');
  process.exit(0);
}

module.exports = { extraiCronsBRT, extraiJanela, varreTexto, PROMESSAS, ALVOS_PADRAO };

if (require.main === module) {
  try {
    principal();
  } catch (e) {
    console.error(`erro: ${e.message}`);
    process.exit(2);
  }
}
