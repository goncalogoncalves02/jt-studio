# Mudança de morada do JT Studio em Setúbal

**Objetivo.** Quem procura o estúdio deve ler **Avenida 5 de outubro, 101, 2900-312 Setúbal** e conseguir chegar à entrada correta pelo mapa. Motores de pesquisa e assistentes devem conseguir extrair a mesma resposta do HTML público, com JavaScript desligado.

> Plano elaborado pelo **GPT‑6.2 Astra, esforço médio**, para revisão antes da implementação. A implementação foi atribuída ao **GPT‑6 Luna, esforço médio**. Ao executar, seguir a skill `superpowers:executing-plans`.

**Abordagem.** Reutilizar os componentes de React e as verificações existentes de Vite, Node e Playwright. Uma pequena fonte partilhada em JavaScript alimenta as páginas e os metadados React. O HTML autónomo do modo legacy conserva a cópia literal e tem um teste de paridade.

## Execução

- Base `ea28edb`. Implementação `e40bf0d` e documentação `1bb21ac` em commits assinados.
- O mapa da ficha abriu dentro dos Contactos no build local, no mesmo destino da ligação partilhada. Os testes e a inspeção de artefactos confirmaram a nova morada no HTML inicial, no DOM e nos dados estruturados, incluindo os artigos de teste.
- Os dois documentos coincidem com o conteúdo da worktree editorial e aparecem no diff do [PR #6](https://github.com/goncalogoncalves02/jt-studio/pull/6). A worktree foi preservada.
- Os nove gates do [CI integrado](https://github.com/goncalogoncalves02/jt-studio/actions/runs/46473676127) passaram no SHA do PR. O PR foi integrado na `main` em `7d0b822`.

## O que muda

Inventário de `origin/main` em 30 de novembro de 2026, SHA `ea28edbd75904dcc4c29aebf4b65f6045da473fc`. Nesse dia, o HTML público de início, contactos, FAQ e blog ainda identificava a morada antiga. O sitemap público listava seis páginas, incluindo o índice do blog. [Contactos](https://jaquelinetakiutistudio.com/contactos) · [FAQ](https://jaquelinetakiutistudio.com/info) · [Sitemap](https://jaquelinetakiutistudio.com/sitemap.xml)

| Ficheiro | Referências a tratar |
| --- | --- |
| `src/pages/Contact.jsx` | Cartão Morada, descrição da página usada também por Open Graph e Twitter, legenda, ligação «Abrir no Maps» e iframe Google com coordenadas e identificador antigos. O schema adicional `LocalBusiness` contém contactos telefónicos. |
| `src/components/Footer.jsx` | A ligação global «Setúbal, Portugal» usa o mesmo URL curto antigo do cartão e do botão. Mostrar a morada completa, incluindo no blog. |
| `src/data/faqData.js` | Resposta a «Onde fica o JT Studio em Setúbal?». `src/pages/Info.jsx` usa este registo para o acordeão e para `FAQPage.mainEntity[].acceptedAnswer.text`. |
| `src/components/SEO.jsx` | Schema global `BeautySalon.address`, `geo.latitude/longitude`, metas `geo.position` e `ICBM`. A região e a cidade continuam corretas. |
| `index.html` | `BeautySalon` literal no head e morada em `noscript`. O build pré-renderizado substitui o schema do template pelo da rota. O build legacy serve o template antes de carregar React. |
| `tests/legacy/legacy-build.test.mjs`, `tests/browser/existing-pages.spec.js` | O primeiro espera o objeto antigo completo por igualdade profunda. O segundo já verifica HTML antes e depois de JavaScript e interceta Google, Cookiebot e outros fornecedores externos. |

## 1. Fixar a base e o destino do mapa

- [x] Numa nova branch e worktree isoladas da mudança, partir do SHA mais recente de `origin/main` após fetch. Registar SHA e confirmar que a árvore começa limpa. Aplicar o AGENTS.md indicado pelo utilizador. Comparar com o inventário acima se `main` avançou. Localizar outras grafias, identificadores de mapa e referências em imagens, contactos e conteúdo editorial usando o sitemap e a pesquisa abaixo. Classificar resultados entre instruções atuais, história datada, testes e artefactos. Corrigir referências atuais em fontes próprias. Preservar citações, factos históricos e evidência datada. Uma indicação atual errada em artigo gerido pelo painel deve ser identificada pelo URL e seguir o fluxo editorial autorizado.
- [x] Confirmar a ligação de referência partilhada pelo utilizador. O URL curto redireciona para a ficha **Takiuti Studio – Micropigmentação & Tattoo Setúbal**, com o pino em `38.5254383, -8.8930472`. A morada indicada para o site é **Avenida 5 de outubro, 101, 2900-312 Setúbal**. O código postal é compatível com a tabela publicada para os ímpares 93–121. A verificação no navegador mostrou «Av. 5 de Outubro 101, 2900-312 Setúbal». [Google Maps do estúdio](https://maps.app.goo.gl/ow78yqB8xa1jrT7aA) · [Intervalos por porta](https://www.codigo-postal.pt/setubal/avenida-5-de-outubro/)
- [x] Usar a [ligação do estúdio](https://maps.app.goo.gl/ow78yqB8xa1jrT7aA) como destino nos Contactos e no rodapé. A partir da mesma ficha, obter o iframe através de «Partilhar → Incorporar mapa». Abrir ambos num navegador e confirmar que mostram a ficha do estúdio no mesmo ponto. Verificar como a ficha apresenta morada, porta e código postal e registar qualquer divergência. Se a verificação for coerente, usar as coordenadas do pino `38.5254383, -8.8930472` em `BeautySalon.geo` nos dois formatos e nas metas `geo.position` e `ICBM`. Preservar o título acessível, carregamento diferido, política de referenciador e comportamento existente de consentimento.

Pesquisa de inventário e, no fim, de resíduos nas fontes que alimentam o site:

```sh
rg -ni 'machadas|2900[ -]?466|38\.532|8\.898|5hpuH5kQ1kCkbFqt8|0x1ded7669472cf180|geo\.position|ICBM|google\.com/maps|maps\.app\.goo\.gl' .
```

## 2. Atualizar e provar a morada em todos os formatos

- [x] Com Node `24.21.0` e `npm ci`, começar pelos dois testes do inventário. No teste legacy, atualizar as expectativas literais de `PostalAddress` e `geo` conforme a confirmação do destino, manter a comparação profunda do schema completo e verificar a morada no `noscript`. No teste de browser, pedir o HTML sem executar JS e inspecionar também o DOM após hidratação e uma navegação interna. Verificar rua, porta, código postal, cidade e país em `BeautySalon`, além da ausência de dados geográficos antigos. Verificar o cartão e a legenda em contactos, as três ligações para o mesmo destino aprovado, o iframe aprovado, o rodapé noutro percurso, a resposta da FAQ visível ao expandir e o texto correspondente em `FAQPage`. Na página de contactos exigir que descrição, `og:description` e `twitter:description` contenham a morada atual. Confirmar que o template não deixa outro `BeautySalon` após hidratação. Correr os comandos focados abaixo para demonstrar as falhas nos valores antigos.
- [x] Criar `src/data/studioLocation.js` com rua e porta `Avenida 5 de outubro, 101`, código postal `2900-312`, cidade `Setúbal`, país `PT` e ligações aprovadas. Compor a morada completa a partir destes campos. Usar estes valores em Contact, Footer, FAQ e SEO. Escrever a primeira frase da resposta como «O JT Studio fica na Avenida 5 de outubro, 101, 2900-312 Setúbal.» e preservar o resto da resposta. Atualizar também as duas ocorrências no template. Usar o mesmo nome e telefone existentes. Manter as cidades servidas distintas da sede. Omitir detalhes de estacionamento, acessos, piso, proximidade ou data da mudança que o titular não tenha fornecido.
- [x] Confirmar que a morada é legível em mobile e desktop, que o texto pode quebrar em várias linhas, e que é possível abrir o link por teclado mesmo quando o iframe fica bloqueado. Testar o destino externo real e o iframe em sessão de navegador normal, para o n.º 101. Registar apenas URL, morada apresentada e resultado. O Playwright interceta o Google e só prova que a aplicação indica o destino esperado.
- [x] Executar na worktree isolada, com Chromium do Playwright instalado. Fazer `build:legacy` antes de `test:legacy`, que lê `dist/index.html`. O comando browser prepara os seus próprios builds e servidor local. Preparar a fixture publicada depois do browser, pois o build legacy pode limpar `dist`.

```sh
npm run lint
npm run build:fixture && node scripts/check-public-artifacts.mjs
npm run test:unit
npm run build:legacy && npm run test:legacy
npm run test:browser -- tests/browser/existing-pages.spec.js tests/browser/public-blog.spec.js
npm run build:fixture:published && node scripts/check-public-artifacts.mjs dist/published-fixture/manifest.json
rg -li 'machadas|2900[ -]?466|38\.532|8\.898|5hpuH5kQ1kCkbFqt8|0x1ded7669472cf180' dist --glob '*.html' --glob '*.js' --glob '*.json'
```

- [x] Exigir checks verdes e pesquisa sem correspondências nas saídas públicas atuais (código 1 do `rg` significa zero resultados). Inspecionar as rotas `/`, `/contactos`, `/info`, `/servicos`, `/galeria`, `/blog`, um artigo de fixture publicada e variantes com barra suportadas. Confirmar uma morada coerente no HTML indexável, morada legível no rodapé e schemas válidos, bem como os canónicos, sitemap, robots e `noindex` privados já existentes. Usar fixtures locais para o blog, sem acesso ao ambiente de produção. As respostas explícitas e os dados estruturados consistentes servem SEO local, GEO, AEO e LLMO. Para AEO, verificar se a pergunta «Onde fica o JT Studio em Setúbal?» tem uma resposta direta no HTML inicial. Para GEO e LLMO, verificar se essa resposta, a morada estruturada e a página canónica de contactos estão coerentes e acessíveis a crawlers de pesquisa, incluindo o `OAI-SearchBot`. O `robots.txt` atual já permite acesso público. A aceitação incide na informação publicada pelo site. A atualização dos resultados externos é observada após a publicação. [Google Search e funcionalidades de IA](https://developers.google.com/search/docs/appearance/ai-features) · [Dados estruturados de empresas locais](https://developers.google.com/search/docs/appearance/structured-data/local-business)

## 3. Incluir a documentação pendente no mesmo novo PR

- [x] No fim da implementação, conferir `git status --short` e o diff dos dois documentos na worktree original. Preservar essa worktree e todas as suas alterações. A partir da worktree nova, exportar e verificar o patch limitado aos dois caminhos, incluindo qualquer alteração staged ou unstaged relativamente ao HEAD da origem.

```sh
blog_wt=/home/goncalo/.codex/worktrees/e094/jt-studio
docs_patch=$(mktemp)
git -C "$blog_wt" diff --binary HEAD -- docs/blog-handoff.md docs/blog-development.md > "$docs_patch"
git apply --check "$docs_patch"
```

- [x] Aplicar o patch na nova worktree e rever os dois diffs. Se `main` já tiver parte do conteúdo ou houver conflito, reconciliar apenas os parágrafos pendentes com a versão atual. Confirmar que nenhum terceiro ficheiro da worktree antiga foi transferido. Correr `git diff --check`, verificar caminhos e referências documentais, preparar commits assinados conforme configuração e repetir a validação correspondente no SHA final.
- [x] Quando decorrer a publicação autorizada, abrir **um novo PR** contra `main` com a mudança de morada e os dois documentos. Confirmar no diff **remoto** do GitHub que os dois documentos contêm as alterações identificadas na origem, que a morada e os testes estão presentes e que o SHA remoto coincide com o validado. Acompanhar o workflow `Blog Editorial Verification` até ao estado final no SHA do PR, com os nove gates descritos no runbook. O CI usa um ambiente sintético descartável. Preservar a worktree original até esta confirmação. Qualquer limpeza posterior carece de autorização específica.

## 4. Confirmar após publicação

- [ ] Após merge e deploy autorizados, repetir a verificação no domínio público por HTTP e navegador. Percorrer o sitemap publicado, incluindo artigos nessa altura existentes. Em contactos e FAQ, confrontar resposta visível, HTML inicial e JSON-LD. Abrir o mapa desde o rodapé e confirmar a entrada em telemóvel. Guardar URL, data e resultado. Se um fornecedor devolver dados antigos, identificar a origem antes de pedir nova indexação.
- [ ] Com acesso e autorização do titular, atualizar a **ficha existente** do Google Business Profile, rever o pin e eventual reverificação; alinhar a morada no SumUp Bookings, Instagram e diretórios efetivamente usados. Usar Search Console para inspecionar e, se necessário, pedir nova leitura de contactos e FAQ. Observar posteriormente a morada citada e a respetiva fonte em resultados locais e respostas de assistentes. Registar se a resposta ou o resultado ainda usa a morada antiga e identificar a fonte citada antes de corrigir. A atualização de índices, fichas e respostas externas tem calendário próprio. [Mudar um perfil existente](https://support.google.com/business/answer/12756178) · [Pedir nova leitura ao Google](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl) · [Informação da OpenAI para editores](https://help.openai.com/en/articles/12627856-publishers-and-developers-faq)
