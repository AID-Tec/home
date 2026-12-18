# Reel 2 v4 — voz do dono + texto corrigido (publicado em 18/12/2026)

**Publicado em 18/12/2026 às 08h16 (BRT)** via Graph API — mesma cadeia do
reel-2 v1 (container REELS → `FINISHED` em 60 s → publish), sem apagar
nada. Media id `17936713767428401` —
[instagram.com/reel/DhFn8yjBUHA/](https://www.instagram.com/reel/DhFn8yjBUHA/).

Antes de publicar: conferido ao vivo na conta (`/media` da Graph API) que o
reel-2 v1 (`DgtAAawSKxU`, 08/12) não estava mais no perfil — arquivado pelo
dono em 08/12 — e que nenhum outro reel do projeto estava no ar além do
reel 1. Nada a arquivar de novo.

Formato medido (`tmp-projeto/qa_mp4.py`): 1080x1920, 30 fps, 44,17 s,
−17,0 LUFS (alvo loudnorm −16), TP −1,9 dBTP, 0 silêncios > 0,9 s.
Vídeo no Pages: `pacto/conteudo/_revisao/reel-2-voz-do-dono-v4.mp4`.

Fonte da verdade do texto: `video/reels_2026-11-18/roteiro.md` §v4 e as
constantes `CAPS`/`HEADLINES` de `video/reels_2026-11-18/monta_v4.py`
(legenda) e `ROTEIRO` de `video/reels_2026-11-18/gera_voizes_chatterbox.py`
(fala).

Regra de fala × legenda: a legenda mantém a palavra do dono (parênteses e
"13º"); a fala troca os parênteses por vírgula e diz "décimo terceiro".

Padrão de edição (dono, 09/12; virou **padrão oficial de vídeo** em 18/12):
legenda queimada e sincronizada, efeitos sonoros, motion graphics
representando o que é falado e trilha de fundo. Trilha sintetizada no
próprio projeto (numpy/scipy), sem música de terceiros — a mesma fica
mantida nos próximos vídeos (dono, 18/12).

Texto falado (5 blocos):

1. Vi realidades em que a gorjeta de um dia inteiro era dividida no papel.
2. Caderno, soma na mão, memória de quem trabalhou. Será que faltou alguém?
   Quem decide isso é a conversa do dia seguinte — e nada ficava escrito.
3. Empresas assim migraram do papel para a planilha, e da planilha para o
   sistema. Não por moda: por volume. Dezenas de colaboradores, dois turnos,
   expediente todo dia.
4. Hoje o dia fecha facilmente: quem trabalhou, quem faltou (com motivo
   escrito), o que vai direto no mês e o que fica retido para férias e 13º.
   Relatório pronto para o contador.
5. Se sua empresa ainda divide gorjeta no papel, é isso que a gente resolve.

Voz: Chatterbox Multilingual V3 (MIT) clonando a voz do dono — Opção J,
aprovada em 14/12. Montagem: `monta_v4.py` (1080x1920, 30 fps).

Legenda publicada: `legenda.txt` (texto do dono + CTA única
`aidtr.com.br/whats` + 8 hashtags fixas).
