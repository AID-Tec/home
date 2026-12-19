'use strict';
/* ==========================================================================
   projetos.js — catálogo de projetos/regiões do Gestão Gorjeta.

   Um produto, um código, um banco: cada região é uma TAG de projeto
   (prospectos.projeto / envios.projeto / campanhas.projeto) com a própria
   cidade, DDD (filtro de telefone do varredor) e ritmo diário.
   `regiao` é o rótulo geográfico descritivo gravado junto (prospectos.envios).
   Projeto novo = uma entrada aqui + as etapas no schema.sql. As páginas do
   painel (pacto/*.html) têm um mapa inline equivalente (não usam require).
   ========================================================================== */
const PROJETOS = {
  'gorjeta-franca': {
    tag: 'gorjeta-franca',
    cidade: 'Franca SP',
    cidadeCurta: 'Franca',
    uf: 'SP',
    regiao: 'franca-sp',
    ddd: '16',
    ritmo: 40
  },
  'gorjeta-salvador': {
    tag: 'gorjeta-salvador',
    cidade: 'Salvador BA',
    cidadeCurta: 'Salvador',
    uf: 'BA',
    regiao: 'salvador-ba',
    ddd: '71',
    ritmo: 40
  }
};
const PROJETO_PADRAO = 'gorjeta-franca';

function achaProjeto(tag) {
  const t = String(tag || PROJETO_PADRAO).trim();
  const p = PROJETOS[t];
  if (!p) {
    throw new Error('projeto desconhecido: "' + t + '" (use: ' +
      Object.keys(PROJETOS).join(', ') + ')');
  }
  return p;
}

/* Lê --projeto TAG / --projeto=TAG do argv.
   Devolve null quando a flag NÃO apareceu (vale o padrão do projeto) e ''
   quando apareceu sem valor (quem chama deve recusar com erro claro, exit 2
   — nunca cair calado em Franca). */
function projetoDosArgs(argv) {
  const args = argv || [];
  for (let i = 0; i < args.length; i++) {
    const a = String(args[i]);
    if (a === '--projeto') {
      const v = args[i + 1];
      return (v === undefined || String(v).trim() === '' || String(v).indexOf('--') === 0)
        ? '' : String(v).trim();
    }
    if (a.indexOf('--projeto=') === 0) return a.slice(10).trim();
  }
  return null;
}

module.exports = { PROJETOS, PROJETO_PADRAO, achaProjeto, projetoDosArgs };
