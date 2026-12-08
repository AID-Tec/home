/* Dedupe de contatos por e-mail — regra do dono (08/12, pendência 25):
   mesmo e-mail = 1 envio só, nunca várias vezes.
   Quando o mesmo e-mail aparece em 2 registros, quem JÁ está na
   sequência (status 'email') vence o registro 'pendente' — o plano
   manda o follow-up certo, nunca um 1º contato repetido para quem já
   recebeu. Fora do escopo daqui: quem decide se o registro entra na
   lista é montaLista() do disparar.js (status, segmento, duplicado). */

'use strict';

function escolheDuplicado(atual, novo) {
  if (atual.status === 'pendente' && novo.status !== 'pendente') {
    return novo;
  }
  return atual;
}

module.exports = { escolheDuplicado };
