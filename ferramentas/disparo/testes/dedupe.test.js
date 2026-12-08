'use strict';
/* Regra do dono (08/12, pendência 25): mesmo e-mail = 1 envio só. */
const test = require('node:test');
const assert = require('node:assert');
const { escolheDuplicado } = require('../dedupe');

test('pendente x email -> fica o email (follow-up, não 1º contato repetido)', () => {
  const pendente = { id: 1, email: 'a@b.c', status: 'pendente' };
  const email = { id: 2, email: 'a@b.c', status: 'email' };
  assert.strictEqual(escolheDuplicado(pendente, email), email);
  assert.strictEqual(escolheDuplicado(email, pendente), email);
});

test('email x email -> fica o primeiro (mesmo plano de qualquer um)', () => {
  const um = { id: 1, email: 'a@b.c', status: 'email' };
  const dois = { id: 2, email: 'a@b.c', status: 'email' };
  assert.strictEqual(escolheDuplicado(um, dois), um);
});

test('pendente x pendente -> fica o primeiro (1º contato único)', () => {
  const um = { id: 1, email: 'a@b.c', status: 'pendente' };
  const dois = { id: 2, email: 'a@b.c', status: 'pendente' };
  assert.strictEqual(escolheDuplicado(um, dois), um);
});
