'use strict';
// T-01.01 · Extrator da fonte única (crons e janela)
// TDD: este arquivo existe ANTES de confere_pagina.js — deve falhar primeiro.
// Valida que o extrator devolve os crons do rotina.yml convertidos UTC→BRT
// e a janela comercial do disparar.js (HORA_INI/HORA_FIM/TOLERANCIA_FIM).
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const { extraiCronsBRT, extraiJanela, varreTexto, PROMESSAS } = require('../confere_pagina.js');

// Fixtures: recorte do contrato real dos dois arquivos-fonte.
const FIX_ROTINA = [
  'on:',
  '  schedule:',
  "    - cron: '7 12 * * 1-5'   # 09:07 BRT (seg–sex)",
  "    - cron: '7 18 * * 1-5'   # 15:07 BRT (seg–sex)",
  "    - cron: '7 21 * * 1-5'   # 18:07 BRT (seg–sex)",
  "    - cron: '30 22 * * 1-5'  # 19:30 BRT (resgate)",
  '  workflow_dispatch:',
].join('\n');

const FIX_DISPARAR = [
  'const HORA_INI = 8;        // 08:00 de Brasília',
  'const HORA_FIM = 20;       // 20:00 de Brasília',
  'const TOLERANCIA_FIM = 5;  // folga depois das 20h00',
].join('\n');

test('extraiCronsBRT converte os crons UTC para horário de Brasília', () => {
  const crons = extraiCronsBRT(FIX_ROTINA);
  assert.deepStrictEqual(crons, ['09:07', '15:07', '18:07', '19:30']);
});

test('extraiCronsBRT ignora crons de fim de semana (não são 1-5)', () => {
  const fix = "    - cron: '0 12 * * 0'  # domingo\n    - cron: '7 12 * * 1-5'";
  assert.deepStrictEqual(extraiCronsBRT(fix), ['09:07']);
});

test('extraiJanela devolve 8h às 20h05 (fim + tolerância)', () => {
  const janela = extraiJanela(FIX_DISPARAR);
  assert.deepStrictEqual(janela, { ini: 8, fim: 20, tolerancia: 5, texto: '8h-20h05' });
});

test('extraiCronsBRT falha ruidosamente se não achar nenhum cron', () => {
  assert.throws(() => extraiCronsBRT('nome: nada aqui'), /cron/i);
});

test('funcional: CLI na raiz do repo home devolve os valores dos arquivos reais', () => {
  const raizRepoHome = path.resolve(__dirname, '..', '..', '..');
  const r = spawnSync(process.execPath, ['ferramentas/disparo/confere_pagina.js'], {
    cwd: raizRepoHome, encoding: 'utf8',
  });
  // exit 1 = divergência real nas páginas (esperado até a sprint-02 corrigir);
  // exit 2 = erro de leitura das fontes (não pode acontecer);
  assert.ok(r.status === 0 || r.status === 1, `exit inesperado ${r.status}:\n${r.stderr}`);
  // o extrator tem de ler os arquivos REAIS: 4 gatilhos BRT + janela
  for (const hora of ['09:07', '15:07', '18:07', '19:30']) {
    assert.ok(r.stdout.includes(hora), `saída deveria conter ${hora}:\n${r.stdout}`);
  }
  assert.ok(r.stdout.includes('8h-20h05'), `saída deveria conter a janela 8h-20h05:\n${r.stdout}`);
  assert.ok(!r.stderr.includes('erro:'), `CLI não pode ter falhado ao ler as fontes:\n${r.stderr}`);
});

// ---------------------------------------------------------------------------
// T-01.02 · Varredor de promessas — provado contra fixtures
// ---------------------------------------------------------------------------

const FIX_DIR = path.join(__dirname, 'fixtures');

test('varredor: fixture divergente → exit 1 apontando arquivo:linha', () => {
  const r = spawnSync(process.execPath, [
    'ferramentas/disparo/confere_pagina.js',
    'ferramentas/disparo/testes/fixtures/pagina_divergente.html',
  ], { cwd: path.resolve(__dirname, '..', '..', '..'), encoding: 'utf8' });
  assert.strictEqual(r.status, 1, `esperava exit 1:\n${r.stdout}\n${r.stderr}`);
  assert.match(r.stderr, /pagina_divergente\.html:\d+/, 'tem de apontar arquivo:linha');
});

test('varredor: fixture fiel → exit 0 (CONFERENCIA OK)', () => {
  const r = spawnSync(process.execPath, [
    'ferramentas/disparo/confere_pagina.js',
    'ferramentas/disparo/testes/fixtures/pagina_fiel.html',
  ], { cwd: path.resolve(__dirname, '..', '..', '..'), encoding: 'utf8' });
  assert.strictEqual(r.status, 0, `esperava exit 0:\n${r.stdout}\n${r.stderr}`);
  assert.ok(r.stdout.includes('CONFERENCIA OK'), r.stdout);
});

test('varredor: todas as promessas do inventário casam na fixture divergente', () => {
  const fs = require('node:fs');
  const texto = fs.readFileSync(path.join(FIX_DIR, 'pagina_divergente.html'), 'utf8');
  const achados = varreTexto(texto, 'pagina_divergente.html');
  // cada padrão PROMESSAS tem de acusar pelo menos uma vez (as 23 promessas
  // do inventário são representadas pelos blocos de comentário da fixture)
  for (const p of PROMESSAS) {
    assert.ok(
      achados.some((a) => a.msg === p.msg),
      `padrão "${p.id}" não acusou nada na fixture divergente`
    );
  }
  // e nenhuma promessa pode passar em branco
  assert.ok(achados.length >= PROMESSAS.length,
    `esperava ≥${PROMESSAS.length} achados, veio ${achados.length}`);
});

test('varredor: fixture fiel não gera nenhum achado', () => {
  const fs = require('node:fs');
  const texto = fs.readFileSync(path.join(FIX_DIR, 'pagina_fiel.html'), 'utf8');
  assert.deepStrictEqual(varreTexto(texto, 'pagina_fiel.html'), []);
});

test('varredor: arquivo inexistente → exit 2 (erro, não divergência)', () => {
  const r = spawnSync(process.execPath, [
    'ferramentas/disparo/confere_pagina.js', 'nao/existe.html',
  ], { cwd: path.resolve(__dirname, '..', '..', '..'), encoding: 'utf8' });
  assert.strictEqual(r.status, 2);
});
