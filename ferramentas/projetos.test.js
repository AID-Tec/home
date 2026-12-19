'use strict';
// =============================================================================
// projetos.test.js — catálogo multi-região + isolamento por --projeto
// Roda: node --test ferramentas/projetos.test.js (cwd = raiz do repo home)
// Sem rede, sem banco: só catálogo, CLI --ajuda e config lida do argv.
// =============================================================================
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { PROJETOS, PROJETO_PADRAO, achaProjeto, projetoDosArgs } = require('./projetos');

const RAIZ_HOME = path.resolve(__dirname, '..');

test('catálogo: Franca é o padrão e Salvador/BA existe com DDD e região próprios', () => {
  assert.equal(PROJETO_PADRAO, 'gorjeta-franca');
  assert.deepEqual(achaProjeto(), achaProjeto('gorjeta-franca'));
  assert.deepEqual(
    { cidade: achaProjeto('gorjeta-franca').cidade, regiao: achaProjeto('gorjeta-franca').regiao, ddd: achaProjeto('gorjeta-franca').ddd },
    { cidade: 'Franca SP', regiao: 'franca-sp', ddd: '16' });
  const s = achaProjeto('gorjeta-salvador');
  assert.equal(s.cidade, 'Salvador BA');
  assert.equal(s.cidadeCurta, 'Salvador');
  assert.equal(s.uf, 'BA');
  assert.equal(s.regiao, 'salvador-ba');
  assert.equal(s.ddd, '71');
  assert.ok(s.ritmo > 0);
  for (const [tag, p] of Object.entries(PROJETOS)) {
    assert.equal(p.tag, tag);
    assert.match(String(p.ddd), /^\d{2}$/);
    assert.ok(p.ritmo > 0 && p.ritmo <= 300, 'ritmo dentro da cota técnica');
  }
});

test('tag desconhecida falha com mensagem clara; achaProjeto(vazio) usa o padrão (Franca)', () => {
  assert.throws(() => achaProjeto('gorjeta-inexistente'), /desconhecido/);
  assert.equal(achaProjeto('').tag, 'gorjeta-franca');
});

test('projetoDosArgs: ausente = null; com valor; vazio/sem valor = "" (erro, nunca default)', () => {
  assert.equal(projetoDosArgs([]), null);
  assert.equal(projetoDosArgs(['--ajuda']), null);
  assert.equal(projetoDosArgs(['--projeto', 'gorjeta-salvador']), 'gorjeta-salvador');
  assert.equal(projetoDosArgs(['--projeto=gorjeta-salvador']), 'gorjeta-salvador');
  assert.equal(projetoDosArgs(['--projeto=']), '');
  assert.equal(projetoDosArgs(['--projeto', '']), '');
  assert.equal(projetoDosArgs(['--projeto']), '');
  assert.equal(projetoDosArgs(['--projeto', '--ajuda']), '');
});

test('CLI: --projeto vazio/sem valor falha com exit 2 em todas as ferramentas', () => {
  const casos = [
    ['ferramentas/disparo/disparar.js', '--projeto=', '--ajuda'],
    ['ferramentas/disparo/disparar.js', '--projeto'],
    ['ferramentas/disparo/vigia.js', '--projeto', ''],
    ['ferramentas/varredor/varredor.js', '--projeto='],
    ['ferramentas/varredor/maps_para_base.js', '--projeto='],
  ];
  for (const args of casos) {
    const r = spawnSync(process.execPath, args, { cwd: RAIZ_HOME, encoding: 'utf8', timeout: 15000 });
    assert.equal(r.status, 2, args.join(' ') + ' -> ' + (r.stderr || ''));
    assert.match(r.stderr, /--projeto sem valor/);
  }
});

test('disparar.js --ajuda mostra o projeto escolhido e recusa tag inválida', () => {
  const ok = spawnSync(process.execPath,
    ['ferramentas/disparo/disparar.js', '--projeto', 'gorjeta-salvador', '--ajuda'],
    { cwd: RAIZ_HOME, encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Projeto: gorjeta-salvador · Salvador BA · região salvador-ba/);
  assert.match(ok.stdout, /--projeto TAG/);

  const ruim = spawnSync(process.execPath,
    ['ferramentas/disparo/disparar.js', '--projeto', 'gorjeta-x', '--ajuda'],
    { cwd: RAIZ_HOME, encoding: 'utf8' });
  assert.equal(ruim.status, 2);
  assert.match(ruim.stderr, /projeto desconhecido: "gorjeta-x"/);
});

test('sem pg instalado (CI): require do varredor e flag vazia não exigem pg no topo', () => {
  /* Simula o checkout limpo do repo home (sem node_modules/npm install):
     bloqueia a resolução de 'pg' e confere que só quem conecta precisa dele. */
  const bloq = `
    const Module = require('module'), orig = Module._resolveFilename;
    Module._resolveFilename = function (req, ...rest) {
      if (req === 'pg') { const e = new Error("Cannot find module 'pg'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
      return orig.call(this, req, ...rest);
    };
    const rel = process.argv[1];
    process.argv = [process.execPath, rel].concat(process.argv.slice(2));
    require('./' + rel);
  `;
  const sonda = spawnSync(process.execPath,
    ['-e', bloq, 'ferramentas/varredor/varredor.js', '--projeto', 'gorjeta-salvador'],
    { cwd: RAIZ_HOME, encoding: 'utf8' });
  assert.equal(sonda.status, 0, sonda.stderr);
  for (const rel of ['ferramentas/varredor/varredor.js', 'ferramentas/varredor/maps_para_base.js']) {
    const r = spawnSync(process.execPath, ['-e', bloq, rel, '--projeto='],
      { cwd: RAIZ_HOME, encoding: 'utf8' });
    assert.equal(r.status, 2, rel + ' -> ' + (r.stderr || ''));
    assert.match(r.stderr, /--projeto sem valor/);
  }
});

test('varredor: --projeto troca cidade/região/DDD; DDD 71 aceita zap de Salvador e barra DDD 16', () => {
  const sonda = `
    process.argv = [process.execPath, 'varredor.js', '--projeto', 'gorjeta-salvador'];
    const v = require('./ferramentas/varredor/varredor.js');
    console.log(JSON.stringify({
      projeto: v.CFG.projeto, regiao: v.CFG.regiao, ddd: v.CFG.ddd, cidade: v.CFG.cidade,
      zap71: v.zapBom('71988887777'), zap16: v.zapBom('16988887777'),
      tels: Array.from(v.extrai('ligue (71) 3333-4444', [], '71').tels.keys())
    }));
  `;
  const r = spawnSync(process.execPath, ['-e', sonda], { cwd: RAIZ_HOME, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
  assert.equal(j.projeto, 'gorjeta-salvador');
  assert.equal(j.regiao, 'salvador-ba');
  assert.equal(j.ddd, '71');
  assert.equal(j.cidade, 'Salvador BA');
  assert.equal(j.zap71, '71988887777');
  assert.equal(j.zap16, null);
  assert.deepEqual(j.tels, ['(71) 3333-4444']);
});

test('varredor: sem --projeto continua Franca/SP (DDD 16) — comportamento antigo preservado', () => {
  const sonda = `
    process.argv = [process.execPath, 'varredor.js'];
    const v = require('./ferramentas/varredor/varredor.js');
    console.log(JSON.stringify({ projeto: v.CFG.projeto, ddd: v.CFG.ddd, cidade: v.CFG.cidade,
      zap16: v.zapBom('16988887777'), zap71: v.zapBom('71988887777') }));
  `;
  const r = spawnSync(process.execPath, ['-e', sonda], { cwd: RAIZ_HOME, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
  assert.equal(j.projeto, 'gorjeta-franca');
  assert.equal(j.ddd, '16');
  assert.equal(j.cidade, 'Franca SP');
  assert.equal(j.zap16, '16988887777');
  assert.equal(j.zap71, null);
});
