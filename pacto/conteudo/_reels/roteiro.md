# Reel 2 — voz do dono (2ª peça de vídeo, publicada em 08/12/2026)

Preparado em 18/11/2026; **publicado em 08/12/2026** via Graph API
(`instagram.com/reel/DgtAAawSKxU/`) — ordem do dono no mesmo dia
("já deveria ter feito"), superando a regra original de publicação
manual no app com data a definir.
Formato: 9:16, 53 s (o plano original pedia 30–45 s), voz do dono
(mesmo pipeline do reel 1 — XTTS v2).

## Por que este roteiro

O reel 1 (02/11) abriu a conta. Este fecha a semana com a MESMA dor dos
posts 06–08 (rateio no papel, falta sem registro): quem viu o carrossel
encontra a mesma mensagem em vídeo — consistência de público.

## Gancho (0–3 s)

"A gorjeta de um dia inteiro, dividida no papel. Foi assim que eu vi."

## Dor (3–12 s)

"Caderno, soma na mão, memória de quem trabalhou. Faltou alguém? Quem
decide é a conversa do dia seguinte — e nada fica escrito."

## Virada (12–22 s)

"Essa empresa migrou do papel pra planilha, e da planilha pro sistema.
Não por moda: por volume. Dezenas de colaboradores, dois turnos, todo dia."

## O que faz (22–35 s)

"Hoje o dia fecha sozinho: quem trabalhou, quem faltou (com motivo
escrito), o que vai direto no mês e o que fica retido pra férias e 13º.
Relatório pronto pro contador."

## CTA (35–42 s)

"Se a sua casa ainda divide no papel, é isso que a gente resolve.
aidtr.com.br/whats"

## Regras de produção

- **Texto na tela:** os mesmos trechos, 1 linha por vez, Montserrat
  (design system AID).
- **Imagens:** telas do painel + arte dos posts 06–08 (consistência
  visual com a semana).
- **Edição:** cortes a cada 2–3 s; a voz manda, trilha baixa.
- **Números:** NENHUM número específico sem confirmação do dono antes
  de publicar (os ~60 funcionários/30 por turno são fala aproximada).
- **CTA:** só `aidtr.com.br/whats` — nunca número de WhatsApp.
- **Publicação:** feita em 08/12/2026 via Graph API (mesma cadeia do
  reel 1); a publicação manual no app era a regra original (18/11).

## Padrão de edição OBRIGATÓRIO para todos os vídeos (dono, 09/12/2026)

Pedido antigo do dono, não atendido até a data — passa a valer para
**todos os vídeos** (reels, stories, carrossel em vídeo):

1. **Legenda** queimada no vídeo, sincronizada com a fala (não é só o
   texto fixo da capa: cada frase falada aparece no tempo da voz).
2. **Efeitos sonoros (SFX)** marcando transições e ações (ex.: papel,
   carimbo, clique).
3. **Motion graphics representando o que está sendo falado** (ex.:
   papel → planilha → sistema, soma, relógio/ponto, ficha do
   colaborador, relatório fechando).

O `reels2.py` atual só monta slides + voz — o pipeline novo
(v4) precisa das 3 camadas acima. Até o v4, qualquer entrega de vídeo
sem essas camadas está incompleta.

**Exceção:** testes internos de voz (página de escuta, como a Opção J)
circulam sem as 3 camadas; a versão publicada, nunca.

## v2 — correção da narração (08/12/2026, aguardando escolha do dono)

O dono arquivou o v1 no IG no mesmo dia ("Vou arquivar. Tá ruim") —
defeitos medidos no áudio: buraco de 3,07 s (voz_1), 3 pausas >0,9 s
(voz_3), "vi" falado com acento, fala robótica e eco no "resolve".
Duas versões corrigidas geradas no mesmo dia (`gera_voizes_v2.py` +
`apara_voizes.py`, cadeia aprovada I=-16 TP=-1.5 nas duas):

| arquivo | voz | duração | maior silêncio | QA |
|---|---|---|---|---|
| `reel-2-v2-edge.mp4` | pt-BR-AntonioNeural +6% (a do reel 1) | 43,9 s | 1,75 s (entre blocos) | 0 buraco interno, −16,8 LUFS |
| `reel-2-v2-xtts.mp4` | voz do dono (XTTS v2 frase a frase, temp 0.7) | 47,6 s | 0,91 s (entre blocos) | 0 buraco interno, −17,2 LUFS |

v1 (arquivado): 53,2 s, buraco de 3,08 s, −16,6 LUFS (medido com
`tmp-projeto/qa_mp4.py` no original) — fonte original
guardada em `tmp-projeto/reel-2-v1-original.mp4` + cópia publicada em
`conteudo/postados/reel-2-voz-do-dono/reel.mp4`. Pasta `vozes/`
restaurada ao v1; variantes em `vozes_v2edge/` e `vozes_v2xtts/`
(com backup em `_antes-trim/`). **Nada publicado: o dono escolhe a
versão e aprova antes (§9).**

### Como regerar o mp4 de uma variante (proveniência da montagem)

Como era na v2 (o `reels2.py` da época só montava a partir de `vozes/` com
nome fixo `reel-2-voz-do-dono.mp4` — a troca era manual; **desde a v3 ele
aceita `[pasta] [saída]`, ver a receita abaixo**):

1. `python apara_voizes.py vozes_v2<var>` (apara buracos >0,9 s);
2. copiar `vozes_v2<var>/voz_*.mp3` para `vozes/`;
3. `python reels2.py` (gera `reel-2-voz-do-dono.mp4`);
4. renomear para `reel-2-v2-<var>.mp4`;
5. restaurar `vozes/*.mp3` de `tmp-projeto/vozes_v1_backup/`.

A variante nova já nasce com a cadeia aprovada no próprio
`gera_voizes_v2.py` (XTTS e Edge); o aparador tem backup automático.

## v3 — terceira rodada: três vozes para o dono escolher (09/12/2026)

Feedback do dono sobre a v2 (09/12): a voz dele saiu **"rouca e pouco
dinâmica"**; a profissional é **"outro personagem… o que mais tem na
internet… pessoas cansadas de conteúdos de IA"**; e ele lembrou de
**um teste inicial excelente** ("bastante natural… fluidez fantástica")
— o diário dos testes (`D:\AIDSolucoes\ferramentas\clonagem-voz\PROGRESSO.md`)
mostra que foram 2 achados: o XTTS **por bloco inteiro**
(`split_sentences=False`, sem temperature) é o método do teste de 02/11,
e a voz **Jeff** (`pt_BR-jeff-medium`, Piper) foi a que ele escolheu
como "entonação natural" em 31/10.

Três candidatas (`gera_voizes_v3.py`, mesmo roteiro da v1/v2):

| pasta / mp4 | voz | o que testa | duração | QA (`qa_mp4.py`) |
|---|---|---|---|---|
| `vozes_v3_bloco/` → `reel-2-v3-bloco.mp4` | XTTS por bloco (método do teste "fantástico") + cadeia completa | fluidez sem pausa fixa; se a rouquidão continua, não é o frase-a-frase | 49,7 s | 0 buraco interno, −17,2 LUFS, máx 1,27 s (transição) |
| `vozes_v3_semrnn/` → `reel-2-v3-semrnn.mp4` | idem, **sem o arnndn** (só highpass + loudnorm) | se a rouquidão some, o `somnolent.rnnn` é o culpado | 49,7 s | 0 buraco interno, −17,1 LUFS, idêntico ao bloco |
| `vozes_v3_jeff/` → `reel-2-v3-jeff.mp4` | Piper Jeff + highpass + loudnorm | a voz que ele já escolheu nos testes iniciais | 46,3 s | 0 buraco interno, −17,5 LUFS, máx 1,37 s (transição) |

As 3 pastas passaram por `apara_voizes.py` (buracos internos >0,9 s do
XTTS por bloco: −2,1 s na voz_1, −1,9 s na voz_4); sobrou só silêncio
FINAL do bloco 5 (borda, vira folga do último slide — não é buraco).

Receita de montagem (a partir da v3 `reels2.py` aceita argumentos —
nada de copiar para `vozes/` nem restaurar):

```
python gera_voizes_v3.py jeff          # rápido
python gera_voizes_v3.py xtts          # lento (CPU), venv clonagem-voz
# OBRIGATÓRIO: corta buracos internos >0,9s (se pular, o defeito do v1 volta)
python apara_voizes.py vozes_v3_bloco
python apara_voizes.py vozes_v3_semrnn
python apara_voizes.py vozes_v3_jeff
python reels2.py vozes_v3_bloco reel-2-v3-bloco.mp4
python reels2.py vozes_v3_semrnn reel-2-v3-semrnn.mp4
python reels2.py vozes_v3_jeff reel-2-v3-jeff.mp4
python ..\..\tmp-projeto\qa_mp4.py reel-2-v3-<var>.mp4
```

Auditoria/escuta em `tmp-projeto/exibir-videos/` (Tailscale
`100.125.22.110:8765`). **Nada publicado: o dono escolhe e aprova (§9).**

## v3 rodada 5 — clonagem da voz do dono (Chatterbox MIT, 10/12/2026)

O dono pediu para testar a **própria voz** com a ferramenta nova e
escolheu SANTA (Kokoro) como voz oficial (09/12). Motor do
teste: **Chatterbox Multilingual V3** (Resemble AI, licença MIT,
repositório descontinuado em ago/2026 (não arquivado no GitHub), instalado do GitHub no commit
`ab55923c27757c90cfcc407baa57dc25a7d25217` (10/12/2026), no venv isolado `.venv-chatterbox` (torch 2.6.0 CPU) — sem tocar no venv
do Kokoro/XTTS.

| pasta / mp4 | voz | referência | duração | QA (`qa_mp4.py`) |
|---|---|---|---|---|
| `vozes_v3_chatterbox/` → `reel-2-v3-chatterbox-dono.mp4` | sua voz clonada (multilíngue com `language_id='pt'`) | `ferramentas/clonagem-voz/teste/referencia.wav` (29,3 s) | 40,9 s | 0 buraco interno, −17,3 LUFS, pausas de transição até 1,38 s |

QA completo (`qa_mp4.py`): 40,94 s, 1080x1920, aac 48 kHz,
−17,3 LUFS, TP −4,1 dBTP; 6 pausas > 0,6 s, 5 acima de 0,9 s
(1,38 s em 3,9 s; 1,06 s em 13,2 s; 0,79 s em 17,8 s; 1,09 s em
23,5 s; 1,00 s em 35,1 s; 0,93 s em 40,0 s) — todas de transição
de bloco/slide (FOLGA 0,70 + DISSOLVE 0,32 do `reels2.py`),
nenhuma interna.

Pesos: `from_pretrained` baixa o checkpoint do Hugging Face com
`revision="main"`; a revisão exata não fica registrada no projeto
(cache do HF fora da pasta única) — pendência de reprodutibilidade.

Custo nesta máquina (i7-4510U, 8 GB, sem GPU): **~25 min para os 5
blocos** (~75× mais lento que tempo real), além de ~100 s para carregar
o modelo. `apara_voizes.py` não cortou nada (sem buraco > 0,9 s).

Receita:

```
# cwd: video\reels_2026-11-18
# clonagem (venv isolado, torch CPU)
D:\AIDSolucoes\ferramentas\clonagem-voz\.venv-chatterbox\Scripts\python.exe gera_voizes_chatterbox.py
# apara e monta (venv do Kokoro/XTTS, que tem PIL + imageio-ffmpeg)
D:\AIDSolucoes\ferramentas\clonagem-voz\.venv\Scripts\python.exe apara_voizes.py vozes_v3_chatterbox
D:\AIDSolucoes\ferramentas\clonagem-voz\.venv\Scripts\python.exe reels2.py vozes_v3_chatterbox reel-2-v3-chatterbox-dono.mp4
# QA (da raiz do projeto)
python tmp-projeto\qa_mp4.py video\reels_2026-11-18\reel-2-v3-chatterbox-dono.mp4
```

Escuta: `tmp-projeto/exibir-videos/` — **Opção J** (sua voz) ao lado
da **H (Santa, oficial)**. Nada publicado: o dono compara e decide (§9).

## v4 (14/12) — texto do dono, legenda queimada, SFX, motion e trilha

O dono corrigiu o texto falado. Esta é a versão que vale (voz = Opção J,
a voz dele clonada pelo Chatterbox; nada de outra voz):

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

**Publicado em 18/12/2026 às 08h16 (BRT)** — `instagram.com/reel/DhFn8yjBUHA/`
(media `17936713767428401`). Antes de publicar, checado ao vivo na conta: o
v1 do reel 2 (`DgtAAawSKxU`) já estava fora do perfil (arquivado pelo dono em
08/12). O dono aprovou o v4 e fixou este padrão para os próximos vídeos
(a trilha atual fica; as animações podem ser aperfeiçoadas). Registro em
`conteudo/postados/reel-2-voz-do-dono-v4/`.

Regra de fala × legenda: a **legenda mantém a palavra do dono** (parênteses
e "13º"); a **fala** troca os parênteses por vírgula e diz "décimo terceiro",
porque o sintetizador lê parênteses e ordinal de forma estranha.

`monta_v4.py` (novo) monta o vídeo com o padrão de edição obrigatório
(dono, 09/12): legenda queimada e sincronizada por bloco (proporção de
caracteres encaixada nas pausas reais do `silencedetect`), SFX sintetizados
(whoosh, papel, moeda, pop, tick, chime, thud), motion por frase (papel,
moedas que se dividem, caderno com nomes à mão, papel → planilha → sistema,
painel de fechamento, CTA) e **trilha própria** (pad + arpejo + kick +
shaker sintetizados com numpy/scipy — sem licença de terceiros), com ducking
sob a voz. Mix final em `loudnorm=I=-16:TP=-1.5` (padrão IG).

Receita v4:

```
# cwd: video\reels_2026-11-18
D:\AIDSolucoes\ferramentas\clonagem-voz\.venv-chatterbox\Scripts\python.exe gera_voizes_chatterbox.py
D:\AIDSolucoes\ferramentas\clonagem-voz\.venv\Scripts\python.exe apara_voizes.py vozes_v4_chatterbox
D:\AIDSolucoes\ferramentas\clonagem-voz\.venv\Scripts\python.exe monta_v4.py vozes_v4_chatterbox reel-2-v4.mp4
# conferência rápida (540x960, 15 fps)
... monta_v4.py vozes_v4_chatterbox preview-v4.mp4 --preview
# QA (da raiz do projeto)
python tmp-projeto\qa_mp4.py video\reels_2026-11-18\reel-2-v4.mp4
```

QA medido (`tmp-projeto/qa_mp4.py`, `reel-2-v4.mp4`):

| Versão | Duração | Vídeo | Áudio | Loudness | TP | Silêncios > 0,9 s |
| --- | --- | --- | --- | --- | --- | --- |
| v4 (16/12, pós-auditoria) | 44,17 s | 1080×1920, 30 fps | aac 48 kHz | -17,0 LUFS | -1,9 dBTP | 0 |

Texto de tela (revisão pós-auditoria de 16/12): a manchete da cena 4 passou
a "Hoje o dia fecha / facilmente" e o balão da cena 2 a "e nada ficava
escrito" — a auditoria pegou "O dia fecha sozinho" (redação da v1) na
manchete. A regressão agora confere `HEADLINES` contra a palavra do dono
(palavras do bloco do dono, ignorando ligações, mínimo de 3), além de
`CAPS`/`ROTEIRO` e da presença dos blocos do padrão de edição no render.

Custo: `monta_v4.py` em 1080p30 leva ~6-8 min nesta máquina (frames em
PIL + pipe do ffmpeg); o preview (540x960@15) leva ~2 min.
