'use strict';
// T-02.04 · Vigia — GATILHOS_UTC cobre as 6 tentativas do rotina.yml
// TDD: criado junto com a cobertura dos 6 crons (13h07 e 17h07 BRT novos).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { gatilhosFaltando, GATILHOS_UTC } = require('../vigia.js');

// 6 runs "schedule" simulados, um por gatilho (09:07, 13:07, 15:07, 17:07,
// 18:07, 19:30 BRT = 12:07, 16:07, 18:07, 20:07, 21:07, 22:30 UTC)
const RUNS_6 = GATILHOS_UTC.map((h, i) => ({
  event: 'schedule',
  created_at: `2026-11-30T${String(h).padStart(2, '0')}:${i === 5 ? '30' : '07'}:00Z`,
}));

test('GATILHOS_UTC cobre as 6 tentativas do rotina.yml (UTC)', () => {
  assert.deepStrictEqual(GATILHOS_UTC, [12, 16, 18, 20, 21, 22]);
});

test('com 6 runs (um por gatilho) o vigia não aponta nenhum faltando', () => {
  assert.deepStrictEqual(gatilhosFaltando(RUNS_6), []);
});

test('sem nenhum run ele aponta as 6 tentativas faltando', () => {
  assert.deepStrictEqual(gatilhosFaltando([]),
    ['09h', '13h', '15h', '17h', '18h', '19h']);
});

test('só o run da manhã: cobre 09h e aponta as 5 restantes', () => {
  // tolerância é -15min a +210min do cron: um run sozinho das 12:07 UTC
  // só cobre o alvo das 12 UTC (09h BRT)
  const umRun = [RUNS_6[0]];
  assert.deepStrictEqual(gatilhosFaltando(umRun),
    ['13h', '15h', '17h', '18h', '19h']);
});

test('funcional: os crons do rotina.yml batem com GATILHOS_UTC do vigia', () => {
  const raizRepoHome = path.resolve(__dirname, '..', '..', '..');
  const { extraiCronsBRT } = require('../confere_pagina.js');
  const yml = fs.readFileSync(path.join(raizRepoHome, '.github', 'workflows', 'rotina.yml'), 'utf8');
  const crons = extraiCronsBRT(yml);           // 6 horas BRT do workflow
  // GATILHOS_UTC em horas BRT tem de casar 1:1 com os crons do workflow
  const doVigia = GATILHOS_UTC.map(h => {
    const brt = (h - 3 + 24) % 24;
    return brt === 19 ? '19h30' : `${String(brt).padStart(2, '0')}h`;
  });
  const dosCrons = crons.map(h => {
    const [hh, mm] = h.split(':');
    return mm === '30' ? `${hh}h30` : `${hh}h`;
  });
  assert.deepStrictEqual(doVigia, dosCrons,
    `vigia ${doVigia.join(',')} ≠ rotina.yml ${dosCrons.join(',')}`);
  assert.strictEqual(crons.length, 6, 'esperava 6 crons seg-sex no rotina.yml');
});

// ---------------------------------------------------------------------------
// T-02.06 · Vigia julga o último dia útil quando roda atrasado (D-06)
// ---------------------------------------------------------------------------

const { diaJulgado, rotuloDia, julga, projetoDoRun } = require('../vigia.js');

test('diaJulgado: depois das 19h julga o próprio dia', () => {
  assert.strictEqual(diaJulgado({ iso: '2026-12-01', hora: 20 }), '2026-12-01');
  assert.strictEqual(diaJulgado({ iso: '2026-12-01', hora: 19 }), '2026-12-01');
});

test('diaJulgado: antes das 19h julga o último dia útil (caso do incidente 30/11)', () => {
  // vigia atrasado rodando às 04h de terça 01/12 → julga segunda 30/11
  assert.strictEqual(diaJulgado({ iso: '2026-12-01', hora: 4 }), '2026-11-30');
  // às 10h de uma quarta → julga a terça anterior
  assert.strictEqual(diaJulgado({ iso: '2026-12-02', hora: 10 }), '2026-12-01');
});

test('diaJulgado: fim de semana sempre cai para a sexta anterior', () => {
  assert.strictEqual(diaJulgado({ iso: '2026-12-05', hora: 4 }), '2026-12-04'); // sáb
  assert.strictEqual(diaJulgado({ iso: '2026-12-06', hora: 20 }), '2026-12-04'); // dom
  assert.strictEqual(diaJulgado({ iso: '2026-11-30', hora: 4 }), '2026-11-27'); // seg cedo → sex
});

test('julga: com runs de ontem o veredito é erro/alerta, nunca info', () => {
  const c = {
    agendados: RUNS_6.slice(0, 3),   // só 3 dos 6 gatilhos dispararam
    rodando: 0, falhou: 1,
    faltando: gatilhosFaltando(RUNS_6.slice(0, 3)),
    enviados: 0, fila: { vencidos: 137, aguardando: 5 },
    neg: { paradas: 0, cont: { demo: 0, ligou: 0, zap: 0 } },
  };
  const v = julga(c);
  assert.notStrictEqual(v.nivel, 'info', 'não pode mais emitir "só leitura"');
  assert.ok(v.nivel === 'erro' || v.nivel === 'alerta', `esperava erro/alerta, veio ${v.nivel}`);
});

test('julga: nenhum gatilho + zero envios com fila vencida = erro (incidente 30/11)', () => {
  const v = julga({
    agendados: [], rodando: 0, falhou: 0, faltando: [],
    enviados: 0, fila: { vencidos: 137, aguardando: 5 },
    neg: { paradas: 0, cont: { demo: 0, ligou: 0, zap: 0 } },
  });
  assert.strictEqual(v.nivel, 'erro');
  assert.ok(v.motivos.some(m => m.includes('NENHUM gatilho')), v.motivos.join(' | '));
});

test('julga: rodou mas zero enviados com fila cheia = erro (mesmo com gatilhos ok)', () => {
  const v = julga({
    agendados: RUNS_6, rodando: 0, falhou: 0, faltando: [],
    enviados: 0, fila: { vencidos: 137, aguardando: 5 },
    neg: { paradas: 0, cont: { demo: 0, ligou: 0, zap: 0 } },
  });
  assert.strictEqual(v.nivel, 'erro');
  assert.ok(v.motivos.some(m => m.includes('NADA saiu')), v.motivos.join(' | '));
});

test('julga: tudo certo devolve ok (sem motivos de problema)', () => {
  const v = julga({
    agendados: RUNS_6, rodando: 0, falhou: 0, faltando: [],
    enviados: 40, fila: { vencidos: 0, aguardando: 10 },
    neg: { paradas: 0, cont: { demo: 0, ligou: 0, zap: 0 } },
  });
  assert.strictEqual(v.nivel, 'ok');
  assert.deepStrictEqual(v.motivos, []);
});

test('rotuloDia devolve "seg 30/11" para 2026-11-30', () => {
  assert.strictEqual(rotuloDia('2026-11-30'), 'seg 30/11');
});

// ---------------------------------------------------------------------------
// Multi-região: runs atribuídos ao projeto pelo run-name ("[<tag>]")
// ---------------------------------------------------------------------------

test('projetoDoRun: "[<tag>]" define o dono do run; sem marca = projeto padrão', () => {
  assert.strictEqual(projetoDoRun({ name: 'Pacto · rotina de envio [gorjeta-salvador]' }), 'gorjeta-salvador');
  assert.strictEqual(projetoDoRun({ name: 'Pacto · rotina de envio [gorjeta-franca]' }), 'gorjeta-franca');
  assert.strictEqual(projetoDoRun({ name: 'Pacto · rotina de envio' }), 'gorjeta-franca');
  assert.strictEqual(projetoDoRun({ name: 'x', display_title: 'rotina [gorjeta-salvador]' }), 'gorjeta-salvador');
});

test('julga: projeto manual sem dispatch e fila vazia = ok (não cobra cron)', () => {
  const v = julga({
    manual: true,
    agendados: [], rodando: 0, falhou: 0, faltando: [],
    enviados: 0, fila: { vencidos: 0, aguardando: 10 },
    neg: { paradas: 0, cont: { demo: 0, ligou: 0, zap: 0 } },
  });
  assert.strictEqual(v.nivel, 'ok');
  assert.deepStrictEqual(v.motivos, []);
});

test('julga: projeto manual com fila vencida e sem dispatch = alerta (não erro de cron)', () => {
  const v = julga({
    manual: true,
    agendados: [], rodando: 0, falhou: 0, faltando: [],
    enviados: 0, fila: { vencidos: 12, aguardando: 10 },
    neg: { paradas: 0, cont: { demo: 0, ligou: 0, zap: 0 } },
  });
  assert.strictEqual(v.nivel, 'alerta');
  assert.ok(v.motivos.some(m => m.includes('dispatch manual')), v.motivos.join(' | '));
});
