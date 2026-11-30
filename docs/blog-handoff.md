# Blog editorial — pausa e ponto de retoma (execução de 2026-10-11)

## Produção em 30 de novembro de 2026

- O utilizador fez merge do [PR #5](https://github.com/goncalogoncalves02/jt-studio/pull/5)
  para `main` em `ea28edbd75904dcc4c29aebf4b65f6045da473fc`. Os nove gates
  do [CI do PR](https://github.com/goncalogoncalves02/jt-studio/actions/runs/46208419881)
  passaram em `0ae96f9a0f3040f10539e580c772eae75dbf49a7`. O merge tem
  a mesma árvore Git. O GitHub não mostra uma execução separada no commit de merge.
- O [Netlify publicou o deploy de produção](https://app.netlify.com/projects/neon-tartufo-9ea1b3/deploys/6b0da2afcd4194be8a26a704)
  desse commit. O [manifesto público](https://jaquelinetakiutistudio.com/blog-release.json)
  devolveu o mesmo ID de deploy e a release inicial
  `00000000-0000-0000-0000-000000000001`. `/blog` e `/admin` devolveram
  HTML próprio com HTTP 200. `/admin` enviou `X-Robots-Tag: noindex, nofollow`
  e `GET /api/admin/session` sem sessão devolveu HTTP 401.
- O histórico do Supabase `jt-studio` coincide com os 16 ficheiros do Git.
  A migração `20261128122727_task10_image_display_width.sql` foi aplicada e
  verificada com documentos antigos, larguras válidas e valores inválidos.
  A conta administradora está associada e o bucket de rascunhos é privado.
- Antes de entregar o painel à cliente, seguir a
  [validação em produção](blog-development.md#production-acceptance-after-merge).
  O login, logout, gravação, upload e primeira publicação editorial no
  Netlify real continuam por validar. Confirmar também a revogação da chave
  Supabase anteriormente exposta, o contexto Production dos segredos e as
  definições de registo público e login anónimo. A validação em iPhone
  físico com VoiceOver e a pré-visualização no WhatsApp estão pendentes.

## Retoma em 25 de novembro de 2026

*Registo histórico. O estado atual está na secção acima.*

**O próximo passo é testar o login no painel local ligado ao Supabase
JT Studio.** A ligação a este backend e a criação da sessão de teste aguardam
autorização explícita. Após autorização, seguir o
[procedimento de teste](blog-development.md#local-https-admin-smoke-test-with-the-configured-account).
O utilizador introduz a chave do servidor num terminal com entrada oculta e a
palavra-passe no próprio painel.

- **Código e CI.** A worktree é `/home/goncalo/.codex/worktrees/e094/jt-studio`,
  branch `feature/blog-editorial`. O commit assinado `95381189f89ba41cd56ba0b7698307db3218f61e`
  está publicado nessa branch. O [PR #5](https://github.com/goncalogoncalves02/jt-studio/pull/5)
  está em rascunho para `main`. [Blog Editorial Verification](https://github.com/goncalogoncalves02/jt-studio/actions/runs/45710853291)
  passou os nove gates nesse SHA. A [revisão automática do Claude](https://github.com/goncalogoncalves02/jt-studio/actions/runs/45710852872)
  falhou na execução e não produziu um resultado de revisão. O título do PR
  contém `[skip netlify]`, de acordo com a configuração de previews do projeto.
- **Supabase cloud jt-studio.** As 15 migrações aprovadas foram aplicadas e os
  nomes e versões da listagem remota foram comparados com o Git. A leitura
  final confirmou a conta administradora associada, e-mail confirmado,
  palavra-passe registada e um início de sessão recente no Supabase. O login
  através do painel ainda está por verificar. Para descobrir o UUID sem
  duplicar dados da conta, ler `authorized_owner_id` no singleton de
  `blog_private.settings`. A evidência de provisionamento está em
  `.superpowers/sdd/2026-10-11-blog-editorial/task10-cloud-20261125/supabase-provisioning.md`.
- **Estado para publicação.** O Netlify atual publica automaticamente a
  partir de main. O painel e as Functions do blog ainda não estão
  configurados em produção. A rota pública `/admin` ainda devolve a página
  inicial do site. A cópia estática local serviu para a revisão visual,
  incluindo imagens, e o utilizador aceitou dispensar um preview estático
  adicional. O ensaio autenticado local, a validação em iPhone/VoiceOver e
  a pré-visualização WhatsApp continuam por fazer.
- **Autorizações.** Os anteriores push e PR em rascunho, as 15 migrações e
  o vínculo da conta foram autorizados e executados. A ligação do painel
  local ao Supabase, as alterações de configuração Auth ou Netlify, a
  passagem a pronto para revisão, o merge e o deploy dependem do respetivo
  âmbito de autorização. O modelo Supabase de recuperação permanece o
  original, porque a edição no painel exige SMTP próprio.

> **Etapa 10, implementação e verificação integrada local.** O comando
> `npm run verify:blog` encadeia lint, testes unitários e SQL, builds,
> E2E e Chromium. A prova do fluxo editorial usa Auth, PostgreSQL, Storage,
> browser e artefactos reais no ambiente de testes. O hook e a API do
> Netlify são simulados. O workflow de PR foi preparado para um runner
> efémero, com Supabase local e fixtures sintéticas.
>
> A cobertura local inclui 163 testes unitários, sete gates SQL, concorrência,
> três provas legacy, 33 testes Chromium e os E2E existentes e novo. O fluxo
> publicou dez artigos com um único hook simulado e manteve o rascunho fora.
> Confirmou a revisão e remoção, a repetição do mesmo snapshot após falha e
> a rejeição do callback tardio. Em viewport de 390 px e rede de 200 kbit/s
> com 400 ms RTT, o browser escolheu a variante de 480 px (11 648 bytes),
> sem overflow horizontal.
>
> A revisão do coordenador encontrou uma falha de arranque em base nova.
> O resumo e o build rejeitavam o identificador da release inicial. A
> correção aceita o valor criado pela migração no resumo, build e verificação
> do manifesto. Os pedidos, tentativas e payloads do hook mantêm a validação
> existente.
>
> O ensaio vazio aplicou as 15 migrações em PostgreSQL 17.11. A CLI local
> reportou zero ocorrências em `db advisors --local` e cinco avisos de
> variáveis sem uso em `db lint --local`, todos em migrações anteriores.
> O primeiro arranque da experiência no Docker Desktop abriu temporariamente
> as portas da base sintética em interfaces externas. Os containers foram
> parados, os listeners fecharam e a execução do fluxo usou binds explícitos
> para `127.0.0.1`. O ambiente persistente ficou ativo.
>
> Consultar [o runbook](blog-development.md) e a evidência local em
> `.superpowers/sdd/2026-10-11-blog-editorial/task10-local-20261125/`.
> O CI remoto passou entretanto, conforme o estado de retoma acima. O teste
> autenticado, WhatsApp, iPhone físico com VoiceOver e deploy continuam pendentes.

> **Implementação local da etapa 9.** O painel `/admin` mantém a navegação,
> a tipografia e a paleta do site. A lista lateral acompanha o editor em desktop.
> Em mobile, a lista, a escrita e a revisão têm vistas próprias.
>
> O editor visual suporta gravação serial, gestão de conflitos entre abas,
> imagens privadas com texto alternativo, pré-visualização e revisão do conjunto
> a publicar. O teste com Auth, Storage, Functions e PostgreSQL locais confirmou
> um único envio ao provider simulado e o estado online após verificar o deploy
> e o manifesto gerado. O fallback WebP mantém a regra de ficheiros sem perfis ICC.
>
> Aplicada ao PostgreSQL local a migração
> `20261124231453_task9_editorial_panel.sql`. O painel e os codecs são carregados
> por módulos separados. O HTML inicial e o sitemap públicos omitem dados editoriais
> privados. A revisão visual foi feita em Chromium a 390 e 1440 px.
>
> Evidência em `.superpowers/sdd/2026-10-11-blog-editorial/task9-local-20261124/`.
> A validação em iPhone físico com VoiceOver e a integração com o Netlify real
> ficam pendentes.

> **Verificação local da etapa 8, 24 de novembro de 2026.** Os builds de código
> e do hook partilham uma reserva persistente. A reconciliação confirma um deploy
> online pela API do Netlify e pelo manifesto público do artefacto. Uma resposta
> ambígua do hook conserva a reserva e uma falha terminal comprovada permite
> repetir explicitamente a mesma release.
>
> A migração `20261124224000_task8_build_slot_reconciliation.sql` foi aplicada ao
> PostgreSQL 17.11 local. Gates com Node 24.21.0: lint, 154 testes unitários,
> sete gates SQL com rollback, E2E com Supabase real e provider Netlify simulado,
> 29 testes Chromium, três testes legacy e checkers com 0, 2 e 100 artigos.
> O E2E observou contenção real com `pg_blocking_pids`, perda da resposta do
> hook, bloqueio de resultados incertos, retry verificado e callback tardio.
> O slot e os 17 artigos preparados protegidos foram verificados após os testes.
> O histórico das fixtures sintéticas foi preservado com as autoridades revogadas.
>
> Evidência em `.superpowers/sdd/2026-10-11-blog-editorial/task8-local-20261124/`.
> O teste do Netlify real e da publicação atómica fica pendente de uma integração
> autorizada. O estado das etapas 9 e 10 consta acima.

> **Aceitação local da etapa 7, 22 de novembro de 2026.** A migração de
> revalidação da sessão Supabase do commit `9ab1d25` foi aplicada ao PostgreSQL
> 17.11 do projeto de testes. O inventário revisto preservou os 14 containers
> e 307 volumes protegidos. Foram retomados os quatro containers do backend
> e o serviço Storage, mantendo o inicializador parado e o volume existente.
>
> Gates finais com Node 24.21.0: lint, 144 testes unitários, seis gates SQL com
> rollback e mementos iguais, concorrência física, E2E Functions/Auth/Storage,
> 29 testes browser, três testes legacy, build e checkers das fixtures com
> 0, 2 e 100 artigos. O E2E confirmou dez artigos numa release e um único POST
> aceite pelo hook simulado. A primeira tentativa E2E parou por falta da revisão
> de Chromium do Playwright. A repetição usou o Chromium fixado e passou.
>
> Evidência em `.superpowers/sdd/2026-10-11-blog-editorial/task7-local-acceptance-20261122/`.
> A etapa 8 permanece por iniciar. CI remoto e Netlify real ficam por validar.

> **Estado em 22 de novembro de 2026:** a revisão da etapa 7 no commit `1542c77`
> identificou uma lacuna na revalidação da sessão Supabase após o lock dos
> artigos preparados. A migração incremental
> `20261122231804_task7_publication_confirmation_provider_fence.sql` acrescenta
> essa guarda à composição da publicação, preservando a assinatura, os grants
> e o contrato da RPC pública. A prova de catálogo falhou na definição anterior
> e passou após a migração num PostgreSQL 18 descartável, com os grants internos
> preservados. Node 24.21.0: 143/143 testes unitários e lint completos.
>
> **Aceitação pendente:** o preflight do runtime original rejeitou o inventário
> atual por conter recursos adicionais. Os sete containers e os 236 volumes
> protegidos do inventário anterior continuam presentes. O Supabase de testes
> não foi iniciado e a migração não foi aplicada nesse ambiente. Faltam os
> gates SQL, concorrência e E2E do runtime original para fechar a etapa 7.
> Evidência em `.superpowers/sdd/2026-10-11-blog-editorial/task7-confirmation-review-20261122/`.
> A etapa 8 permanece por iniciar.

> **Estado autoritativo em 13 de outubro de 2026:** etapas 1–6 aceites localmente no commit `eb2d5a7e7f53d8db0f624a20e49556219d546f49`, após revisão independente [R1–R8](../.superpowers/sdd/2026-10-11-blog-editorial/task6-independent-accepted-eb2d5a7-20261013/report.md). Gates finais R8: build legacy; lint completo; browser 29/29; legacy 3/3; build público limpo e checker de 100 artigos (108 rotas/4 aliases). Os 131 testes unitários e os checkers anteriores de fixture vazia (8 rotas) e publicada (10 rotas) continuam válidos para contratos inalterados; não foram novamente executados no gate final R8. CI remoto, Netlify/CDN em produção e dispositivo físico não foram verificados.
>
> **Atualização Task 7, 13 de outubro de 2026:** o utilizador autorizou esta fatia; a implementação e os gates locais estão concluídos e aguardam commit/revisão independente do coordenador. Não declarar a Task 7 aceite antes dessa revisão. Inclui confirmação com reserva atómica, progresso persistente por objeto, claim única de dispatch e resultado ambíguo `unknown` sem retry automático, mais deadline partilhado de 48 s nos pedidos de Function. A migração incremental `20261013184937_task7_publication_summary_provider_fence.sql` acrescenta a verificação live da sessão provider ao summary existente, preservando contrato e grants.
>
> Gates locais finais: 143 unitários; seis gates SQL com rollback e mementos iguais em PostgreSQL 17.11; concorrência física com `pg_blocking_pids`; E2E local Functions/Auth/Storage e hook stub; lint completo; build legacy; 3 legacy; fixtures vazia/publicada e checker; browser 29/29; checker limpo 100 artigos (108 rotas/4 aliases). E2E confirmou dez artigos prontos na mesma release e observou 1,949 s para seis pedidos locais (269–398 ms cada), com um único POST recebido e aceite pelo stub. Depois da claim, o E2E repetido também passou a fence do status com IDs exatos da authority original. O primeiro resultado E2E `400`/`unknown`, o defeito causal do preload `Request`, a prova RED que sem fence permite um POST após revogação, as falhas de fixture SQL/EROFS e a rejeição de auto-review à mutação de ID fixo foram conservados no diretório de evidência Task7; não são suprimidos nem confundidos com regressões finais. Logs e ledger estão em `.superpowers/sdd/2026-10-11-blog-editorial/task7-implementation-20261013/`.
>
> A migração foi aplicada apenas ao Supabase local através da CLI 2.120.0; não houve reset, replay amplo, hook real, cloud, CI remoto, produção, push, PR, merge, deploy ou teste físico. Sem novas fixtures históricas removidas; o setup antigo usa request UUID aleatório e falha/liberta apenas a sua reserva temporária, condicionada pela tupla completa e ausência de dispatch. Manter o checker de 100 artigos limpo: não deixar artefactos do harness Task2/5 no `dist` depois do gate.
>
> **Estado anterior à Task7:** etapas 1–6 aceites localmente no commit `eb2d5a7e7f53d8db0f624a20e49556219d546f49`, após revisão independente. `npm run build` permanece no limite legacy; a fonte de release confirmada da Task 8 ainda é necessária para publicação de produção. Os estados e bloqueios abaixo pertencem ao histórico e são supersedidos por esta atualização.

> **Estado confirmado em 2026-10-12:** etapas 1–5 aceites localmente. As cinco
> correções da etapa 5 foram concluídas no commit assinado+DCO `5628d93`, filho
> de `3422117`. O coordenador repetiu 16 gates com outputs/exit codes duráveis:
> 122/122 unit tests, 4/4 browser tests, builds, lint focado, grafo instalado,
> SQL Storage, bloqueios PostgreSQL físicos e E2E real Functions/Auth/Storage.
> Revisão independente: R1–R5 addressed, sem regressões bloqueantes; mais 9/9
> unidades de media e 3/3 probes de finally/respostas tardias, com mutações causais.
> O lint global mantém o baseline histórico RED; CI remoto, produção e iPhone
> físico não foram verificados. Em 2026-10-13, o utilizador autorizou a etapa 6: páginas públicas, HTML
> estático e SEO, conforme o plano aprovado. Implementação em curso; etapas
> 7–10 não iniciadas. As referências à pausa abaixo são históricas.

> **Actualização Task 6, 2026-10-13:** correções R1–R5 da revisão independente
> implementadas no filho assinado+DCO de `99b235b`; gates locais finais verdes:
> 129 testes unitários, 26 testes browser, lint completo, build/testes legados,
> fixtures e verificadores de artefactos. A revisão independente deste filho e a
> aceitação da Task 6 estão pendentes. Sem push, PR, merge, deploy, Task 7 ou
> integração com dados/produção. Relatório, ledger, outputs, exit codes e hashes
> encontram-se em `.superpowers/sdd/2026-10-11-blog-editorial/task6-corrections-20261013/`.

> **Actualização R6, 2026-10-13:** a apresentação DocumentV1 foi completada com
> estilos limitados ao corpo dos artigos. O teste usa CSS gerado e confirma
> headings/listas/links/foco por teclado, hidratação SSR e viewport 390px. Gates
> completos voltaram a passar (129 unit, 27 browser, 3 legacy, fixtures e lint).
> Correção local em commit filho assinado+DCO de `c44fba5`; revisão independente
> e aceitação Task 6 continuam pendentes. Reporte/evidência em
> `.superpowers/sdd/2026-10-11-blog-editorial/task6-formatting-r6-20261013/`.
>
> **Actualização R7–R8, 2026-10-13:** o checker de artefactos valida agora os nós
> `<script>` pelo DOM parseado, incluindo perfil estático confiável, bundle Vite e
> bootstrap/JSON-LD inertes. A navbar das páginas Blog/artigo começa opaca e com
> contraste imediato; a navbar legacy mantém o aspeto transparente no topo e opaco
> ao scroll. Gates finais: 131 unit, 28 browser, 3 legacy, fixtures/checkers vazio,
> dois artigos e 100 artigos, lint, sintaxe e diff-check verdes. Commit local filho
> assinado+DCO de `b7f4bb5`; revisão independente e aceitação Task 6 continuam
> pendentes. Evidência/report/ledger em
> `.superpowers/sdd/2026-10-11-blog-editorial/task6-corrections-r7-r8-20261013/`.
> Sem Task 7, push, PR, merge, deploy, cloud ou integração.
>
> **Conclusão da correção R8 404, 2026-10-13:** a navbar mantém o fundo escuro
> opaco com transição imediata em `/blog/missing`, `/404` e `/admin`, alinhando as
> classes SSR e hidratadas. O teste browser compara a resposta HTTP, as classes e
> contraste calculado do CSS compilado em 1280px/390px, e verifica recuperação pelo
> menu desktop/mobile. As cinco rotas legacy preservam o tema e os gates afetados
> passaram (build legacy, 3 testes legacy, lint, 29 browser e checker limpo de 100
> artigos). Commit local assinado+DCO filho de `80ad9fe`; revisão independente e
> aceitação Task 6 pendentes. Evidência fechada em
> `.superpowers/sdd/2026-10-11-blog-editorial/task6-r8-404-completion-20261013/`.
> Sem Task 7, push, PR, merge, deploy, cloud ou integração.
>
> A baseline protegida perdida em `/tmp` foi recuperada do inventário durável
> exato: 7 containers e 236 volumes continuam presentes. Apenas o mesmo Storage
> foi arrancado após preflight/revisão independente; initializer, volume, dados,
> estado e locks foram preservados. A verificação operacional original passou
> com Node 26.8.1; os gates da aplicação usaram Node 24.21.0.
> Inventário final: owner NULL, zero autoridades app/provider ativas e orphan
> privado retido. Gemini headless recusou comandos; GPT Luna 6 High continuou a
> mesma correção, mantendo o diff existente. Sem push, PR, merge, deploy ou cloud.
>
> Evidência ignorada em `.superpowers/sdd/2026-10-11-blog-editorial/`:
> `coordinator-resume-20261012.md`, `coordinator-task5-final-20261012/` e
> `task5-independent-corrections-5628d93-20261012/`. Conservar os probes R1 para
> integrar a cobertura durável da identidade do controller no editor/gate futuro;
> checks JWT após respostas reforçariam a prova R4 em corridas futuras lentas.
> São notas de cobertura não bloqueantes, sem defeito atual demonstrado.
> As secções abaixo são o checkpoint histórico da pausa; o estado acima e o ledger
> atual prevalecem. Não repetir init/resume, resetar dados ou substituir o trabalho.

Pausa registada na passagem para 2026-10-12 (Europe/Lisbon).

O utilizador pediu uma pausa por limite de utilização. Não continuar implementação,
testes ou agentes até pedir a retoma. Este documento é o ponto de entrada do estado
atual; as entradas cronológicas anteriores não representam trabalho ainda pendente.

## Estado confirmado na pausa

- Repositório principal: `/home/goncalo/projects/jt-studio`, `main` em
  `5749be91186f79587ed5d3ee5a0688f75a4a6564`. Tem `AGENTS.md` local ainda não
  versionado. Push para main publica automaticamente no Netlify.
- Implementação: `/home/goncalo/.codex/worktrees/e094/jt-studio`, branch
  `feature/blog-editorial`, HEAD `3422117a08389370eca89b31980f55d67740abbe`.
- Worktree documental anterior: `/home/goncalo/.codex/worktrees/8d4a/jt-studio`,
  `docs/blog-editorial-design`, HEAD `8307839`; não é a árvore de implementação.
- Etapas 1–4 aceites localmente. Base aceite da etapa 4:
  `6124e2267003ba401cbf5152d774071ab342b7cb`.
- A etapa 5 tem commit local assinado e DCO, mas **não está aceite**. A revisão
  independente pediu cinco correções; existem alterações locais por concluir.
- Etapas 6–10 não iniciadas. O plano completo de execução local foi aprovado;
  a pausa suspende essa execução até ao pedido de retoma.
- Sem push, PR, merge, deploy ou alterações cloud. Não existe prova de CI remoto,
  Lambda/Netlify em produção ou aceitação num iPhone físico.

Fontes: [especificação aprovada](blog-spec.md),
[plano aprovado](superpowers/plans/2026-10-11-blog-editorial.md),
[runbook de desenvolvimento e verificação](blog-development.md).

## Trabalho local a preservar

Na pausa, `git status --short --untracked-files=all` identificou:

```text
 M package-lock.json
 M scripts/build-media-harness.mjs
 M src/admin/MediaPicker.jsx
 M tests/e2e/blog-media.mjs
 M tests/unit/media-api.test.mjs
?? tests/browser/media-picker-harness/index.html
?? tests/browser/media-picker-harness/main.jsx
?? tests/browser/media-picker.spec.js
```

O diff acompanhado tinha 288 inserções e 30 remoções em cinco ficheiros.
Há código para as cinco correções, incluindo um harness React/Playwright real
com transportes simulados. Isso não estabelece que as correções estejam
concluídas, que os novos testes tenham passado ou que o lock/instalação estejam
consistentes. Não executar reset, checkout de ficheiros, limpeza ou reinstalação
para substituir este trabalho. Os ficheiros novos também devem ser revistos.

O implementador `/root/blog_task5` (GPT Luna 6 High) foi interrompido. Foram
identificados e enviados SIGTERM apenas aos processos Node próprios de testes
unitários PID 401300 e 401233, ambos na worktree de implementação, executando
`tests/unit/supabase-local.test.mjs` e/ou `tests/unit/docker-loopback-proxy.test.mjs`.
O resultado desses processos interrompidos não é um gate concluído. Docker Desktop,
containers e volumes foram preservados. Não iniciar novos testes durante a pausa.

## Próxima ação: concluir a revisão da etapa 5

Ler primeiro o relatório independente completo
`/tmp/jt-studio-task5-final-independent-review-3422117.md` e o brief de correção
`/tmp/jt-studio-task5-review-corrections-20261011.md`. Os cinco pedidos foram aceites
pelo coordenador dentro do âmbito da etapa 5, sem nova dependência ou arquitetura:

1. **R1 P1 — estado privado após mudança de sessão.** Limpar preview, media,
   estado e progresso em logout/sessão sucessora; abortar a operação antiga.
   Capturar o epoch original em todos os pedidos e proteger callbacks/finally
   pelo epoch e identidade do controller. Provar que uma resposta antiga não
   apaga nem reconstitui o estado de uma operação nova.
2. **R2 P2 — cancelar e progresso.** Botão acessível para cancelar processamento
   e upload; progresso em português; cancelamento não conclui media nem altera
   o artigo. Distinguir a prova de componente com mocks da prova real do servidor.
3. **R3 P2 — lockfile.** Restaurar as raízes nanoid 3.3.12 e source-map-js 1.2.1,
   preservando resoluções nested válidas para PostCSS 8.5.29 de Vue, que requer
   nanoid ^3.3.19 e source-map-js ^1.2.2. Preservar Sharp 0.35.5 e a sua closure.
   Verificar o lock, instalação e alterações de ordenação sem upgrades alheios.
4. **R4 P2 — Storage com JWT ainda válido.** Prova HTTP direta de GET/POST
   privado com JWT do owner cuja assinatura/expiração ainda são válidas, mas
   apenas a autoridade da aplicação foi revogada; repetir num contexto distinto
   com apenas a sessão do provider expirada. Controlos positivos antes, autoridade
   oposta ainda ativa, negação específica e ausência de novas escritas depois.
   Não guardar tokens no browser, ficheiros ou logs. Preservar objetos/histórico;
   invalidar apenas a autoridade dos fixtures próprios no finally.
5. **R5 P2 — descodificação completa.** Teste WebP de 26 bytes com RIFF/VP8L
   estruturalmente válido, metadata 40×20 legível e pixels inválidos. O teste deve
   rejeitar e falhar causalmente quando só a descodificação completa é retirada
   numa cópia transitória, preservando o servidor original.

Após retoma: reconciliar HEAD/diff/ledger/processos/autoridade dos fixtures;
continuar a mesma etapa com um implementador, executar os gates afetados,
criar commit local assinado+DCO filho de `3422117`, congelar evidência e fazer
revisão independente das correções. Só então aceitar a etapa 5 e passar à 6.
Gemini Flash 3.8 High via `agy` estava indisponível para execução headless;
o fallback Luna 6 High foi estabelecido. Confirmar capacidades atuais sem trocar
modelos por iniciativa própria. Sol 6.1 High coordena e revê; Astra Medium é
reservado à escalation prevista no AGENTS.md. Não houve falha fundamental da
abordagem nem re-plan consumido por estes pedidos de revisão.

## Evidência já concluída antes das correções

O commit `3422117` passou build, build de fixture, 121 unit tests (zero falhas/skips),
lint focado, syntax/diff-check, gate SQL Storage, bloqueios PostgreSQL reais com
`pg_blocking_pids` e expiração, E2E de Functions/Auth/Storage e duas corridas
físicas de logout/resposta tardia. O coordenador confirmou assinatura/DCO, parent
exato e repetiu os 121 testes. Estes resultados pertencem ao commit anterior,
**não ao diff das correções na pausa**.

O E2E provou upload/complete privado, preview no-store, idempotência, RLS
não-owner/anon, promoção imutável confirmada e imagem pública anónima diretamente
pelo URL Supabase em Chromium. Cancelamento após escrita real retém o orphan
privado mas nega o RPC tardio; preview descarregado antes do logout é negado
antes de devolver pixels. A prova específica R4 acima continua pendente.

O ZIP Linux x64/nodejs24.x com Sharp passou import e roundtrip WebP na máquina
local. Isto não comprova execução no runtime de produção.

- Pacote imutável final: `/tmp/jt-studio-task5-final-review-3422117-r3.tar`, SHA-256
  `ce106fb19e881dfc4c47ff5359b79ec74a356a3a2223ef0248d2bcd5263443af`.
- Patch desse pacote: SHA-256
  `ed1ff16c53b2284ef726eaed4c88f2899915132010c432a6b379f0a9e0e3e4d0`.
- ZIP: `/tmp/jt-studio-task5-sharp-function-package/blog-media.zip`, SHA-256
  `cb17cf35c0d34ac9abd19c49d10068c08e36e403169cd149b142b37c8a04a513`.
- Ledger ignorado: `.superpowers/sdd/2026-10-11-blog-editorial/progress.md`,
  `task5-ledger.md`, `task5-report.md` e logs finais nessa mesma pasta.

O lint global continua vermelho (1 282 achados em artefactos gerados/ignorados e
NavBar preexistente). A etapa 6 inclui resolver os ignores operacionais e o NavBar;
não remover cobertura, enfraquecer gates ou apresentar o lint global como verde.
Os parágrafos antigos dos relatórios que dizem “clean worktree” ou “review pending”
descrevem a entrega anterior; este ponto de pausa e o diff atual prevalecem.

## Ambiente local e dados protegidos

Runtime Node: `/tmp/jt-studio-runtime/node-v24.21.0-linux-x64/bin`;
cache npm `/tmp/jt-studio-npm-cache`; browsers `/tmp/jt-studio-browsers`.
Comandos e variáveis restantes estão no runbook. A worktree de implementação é
read-only na sandbox normal: escritas locais aprovadas precisaram de escalations
limitadas ao âmbito; não usar sudo, chmod ou alterações globais como workaround.

Backend local `jt-studio-blog-tests`, API `127.0.0.1:54341`, PostgreSQL
`127.0.0.1:54342`, bridge `jt-studio-blog-tests-network`. Docker Desktop é partilhado.
Baseline protegida `/tmp/jt-studio-protected-docker-20261011.json`: sete containers
e 236 volumes preexistentes, incluindo Keepy. Os IDs da baseline têm 12 caracteres:
comparar prefixo único com nome exato, não igualdade com IDs de 64 caracteres.

Storage próprio (última verificação concluída: healthy, Node UID/GID 1000:1000,
sem ports, apenas bridge própria, 1 CPU/768 MiB/Pids 256/CapDrop ALL/nnp):

- Service `supabase_storage_jt-studio-blog-tests`, ID
  `64db731c94b829cd30427a0b30630e5979e17f15d157d297ac13d7fe0a5910e1`.
- Initializer finito, exited 0, ID
  `fc07c13392c9b099a44ac67f3d175dd87980513a907596b62c71fd01774417bc`.
- Volume persistente `supabase_storage_jt-studio-blog-tests`; tem uploads/orphans.
- Imagem `supabase/storage-api:v1.79.36@sha256:a68a0da4ab90eea4ce0bac36a2b855a162c8f3c03973615c6795995448f7d154`.
- Estado e locks: `task5-storage-runtime.json` e `task5-storage-runtime*.lock`
  no ledger ignorado; preservar. Recovery dos mesmos IDs concluída e aceite.

Não repetir init/start/resume só porque houve pausa. Confirmar estado real em modo
read-only pelo runbook antes de qualquer lifecycle. Não resetar a base, remover
fixtures, objetos, volumes, imagens ou parar o daemon partilhado. A migração
`20261011204337_blog_private_media.sql` já foi aplicada; não a reescrever.

Último E2E final concluído: owner `5117c4e2-1f8d-41b4-b630-9c99e9958605`, media
`720cf4d0-8061-45d0-bf30-831ceecbf89b`, orphan cancelado
`a8ff489b-89d0-4426-961a-58ac0c99115d`. O inventário pós-run confirmou owner NULL,
zero autoridades ativas e sessões provider, histórico e objetos retidos. Antes de
novo teste confirmar novamente; não tratar este inventário histórico como atual.

As autorizações explícitas de Sharp 0.35.5 e dos recursos Storage exatos já foram
dadas e resolveram rejeições de auto-review; não pedir de novo. Não abrangem
limpeza adicional nem alterações cloud. Context7 esgotou quota mensal nesta
execução; foi usado fallback para documentação oficial/pinned. Se continuar
indisponível amanhã, declarar a limitação e manter fontes primárias.

## Produto e sequência a manter

Editor visual Tiptap gratuito, prioridade iPhone/acessibilidade, capa opcional;
artigos sobre técnicas/dúvidas para SEO português e clientes de Setúbal/Lisboa.
Uma conta manual Supabase, autorização server/RLS, sessão em cookie HttpOnly;
nenhum token de sessão em localStorage. Fotos de ficheiros diversos, incluindo
HEIC/HEIF iPhone, convertidas/comprimidas para WebP no browser. Decoder corrigido
libheif 1.23.6 + libde265 1.1.3, artefactos e fontes preservados.

Gravações/uploads não fazem deploy. Um conjunto inteiro confirmado gera um
snapshot imutável e um único dispatch normalmente; não retry cego de resultado
ambíguo. Imagens públicas diretas Supabase, privadas através do BFF autenticado.
As próximas etapas são páginas/SEO (6), confirmação/dispatch (7), build/reconciliação
serializada (8), painel móvel/autosave/distribuição LGPL (9) e gate integrado (10).
Consultar os contratos detalhados no plano em vez de reinventar decisões. O
provisionamento cloud terá plano concreto e aprovação própria; não foi feito.
