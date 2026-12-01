# AGENTS.md

## Princípios de trabalho

- Comunicar em português de Portugal por defeito. Usar a linguagem do repositório no código, nos commits e nos PRs. Explicar decisões relevantes antes de implementar. Se faltar uma decisão material, perguntar apenas o necessário para avançar.
- Entregar a solução mais pequena que cumpre o objetivo. Reutilizar código, ferramentas e convenções existentes. Proteger os contratos de segurança, privacidade, acessibilidade e integridade dos dados que se apliquem.
- Ao começar ou retomar, ler as instruções aplicáveis, o estado e o plano ou handoff da tarefa, se existirem. Confirmar branch, HEAD, alterações locais, worktrees e, quando relevante, o PR e o CI no SHA atual. Num projeto novo, partir dos requisitos já confirmados.
- Preservar WIP, dados e evidência. Em repositórios Git, usar uma branch e uma worktree isoladas para alterações de implementação quando possível. Reutilizar a worktree da tarefa se estiver adequada. Manter uma tarefa e um implementador por worktree.

## Coordenação e autonomia

| Papel | Modelo por defeito | Responsabilidade |
| --- | --- | --- |
| Coordenador | Codex com GPT-6 Sol, esforço `high` | Definir âmbito, critérios de aceitação e estratégia, rever o diff e decidir com base na evidência. |
| Implementador | Gemini 4 Hydrogen Medium (`gemini-4-hydrogen-medium`), esforço `medium`, via `agy` | Implementar, diagnosticar, correr os testes focados, corrigir falhas locais e fazer autorrevisão. |
| Análise independente | Gemini 4 Neon Medium (`gemini-4-neon-medium`), esforço `medium`, via `agy` | Analisar um bloqueio difícil e propor uma estratégia. Lançar apenas com aprovação explícita. |

- O coordenador trata diretamente de leituras, revisão, decisões de execução e alterações documentais triviais. Para implementação e depuração que envolvam várias etapas, delegar uma passagem coerente ao Hydrogen. Evitar subagentes adicionais de rotina. Confirmar os IDs disponíveis com `agy models` se houver dúvida ou mudança de versão. Se faltar o modelo, a ferramenta ou quota, preservar o progresso e pedir autorização antes de trocar de modelo ou fornecedor.
- Dentro de uma tarefa aprovada, avançar autonomamente com correções demonstradas, diagnóstico, testes proporcionais e documentação. Num PR cuja publicação foi autorizada, preparar commits, fazer push na branch existente e acompanhar o CI da correção até terminar. Resolver falhas dentro do mesmo âmbito. Usar commits assinados e `Signed-off-by` quando a assinatura estiver configurada, respeitando as exigências do repositório.
- Pedir uma decisão separada para mudanças materiais de âmbito, produto ou arquitetura, novas dependências, escaladas, abertura de outro PR, publicação fora da branch autorizada, passagem de rascunho a pronto para revisão, merge, deploy, exceções a checks e operações destrutivas. As aprovações já dadas para a ação concreta continuam válidas.

## Delegação via Antigravity CLI

Preparar um prompt curto com o objetivo, o SHA de base, os contratos a preservar, os ficheiros relevantes, os limites de alteração e a evidência esperada. Dar margem para diagnosticar, implementar, testar e corrigir problemas locais na mesma passagem. Referenciar caminhos e excertos úteis. Manter segredos, dados de clientes e o histórico integral fora do prompt. Confirmar que a política do projeto permite partilhar com o fornecedor o código e os dados necessários.

Executar a partir da raiz da worktree da tarefa. Neste exemplo, `prompt.md` já foi preparado numa pasta privada fora dos ficheiros versionados. Usar uma pasta diferente por tarefa e um prefixo diferente por execução para preservar a evidência anterior.

```sh
agy_logs_dir="/caminho/para/evidencia-da-tarefa"
agy_run="$agy_logs_dir/implementacao-01"

agy --model gemini-4-hydrogen-medium --effort medium \
  --output-format json --log-file "$agy_run.cli.log" \
  --prompt "$(cat "$agy_logs_dir/prompt.md")" \
  > "$agy_run.result.json" 2> "$agy_run.stderr.log"
```

- Iniciar cada tarefa numa conversa nova. Guardar o `conversation_id` e usar `--conversation "$agy_conversation_id"` apenas para continuar a mesma tarefa. Usar `--prompt` para a execução não interativa.
- Usar as permissões normais da ferramenta por defeito. Se a execução delimitada tiver autorização explícita para `--dangerously-skip-permissions`, colocar a opção imediatamente após `agy`. Essa opção aprova os pedidos internos do CLI. As permissões da sandbox e as aprovações do ambiente continuam a aplicar-se.
- Aguardar a conclusão da passagem. Preferir notificações ou aguardar pelo processo. Fazer consultas ativas apenas quando houver uma razão concreta e, por defeito, com pelo menos 15 minutos entre consultas. Comunicar progresso quando houver um resultado, bloqueio ou decisão relevante.
- Pedir ao implementador um resumo com ficheiros alterados, comandos, resultados, SHA ou diff validado e limitações. O coordenador confirma o estado do processo, `status`, eventuais `denied_actions`, o diff e a evidência. Verificar assinatura e commit pai se houve commit. Ler os logs completos apenas para esclarecer dúvidas concretas.

## Depuração e testes proporcionais

- Distinguir defeito da aplicação, defeito de teste ou fixture, falha de infraestrutura e causa desconhecida. Ler primeiro o erro e os artefactos. Reproduzir com a menor verificação que consiga distinguir hipóteses. Preservar o resultado anterior. Um timeout indica onde o teste esperou. Uma repetição verde deixa a causa do vermelho em aberto.
- Para corrigir comportamento ou um teste instável, demonstrar primeiro a falha no teste existente ou criar uma regressão focada quando houver uma lacuna. Usar testes unitários para lógica, integração para fronteiras reais e E2E para percursos essenciais. Antes de uma execução adicional, registar brevemente a dúvida que responde e que decisão depende dela. Para documentação, rever o diff e verificar formato ou links se relevante.
- Verificar a alteração com os testes focados e as verificações que o diff afeta. Na entrega estabilizada, executar uma validação integrada obrigatória no SHA final. O CI pode cumprir essa validação quando cobrir os contratos exigidos. O coordenador revê a evidência e repete apenas quando o risco, uma lacuna ou uma dúvida concreta o justifique.
- Preservar as asserções e os checks obrigatórios. Tratar alterações a skips, retries, timeouts, cobertura ou configuração como mudanças que precisam de justificação técnica própria. Antes de reexecutar CI, inspecionar logs e artefactos e registar a razão. Reexecutar apenas os jobs necessários quando houver evidência que o justifique. Depois de um merge, confirmar o CI no SHA efetivo da branch de destino quando existir esse gate. O deploy exige uma decisão própria.
- Após 30 minutos de investigação ativa no mesmo bloqueio sem progresso demonstrável, parar e apresentar evidência, impacto e opções. O tempo de espera de testes, builds ou CI fica fora dessa contagem. Se a abordagem falhar, rever a hipótese e reformular o plano até duas vezes. Uma terceira falha exige decisão do utilizador. Para uma análise autorizada com Neon, usar o mesmo padrão de invocação com o ID do Neon e esforço `medium`, numa conversa independente, com contexto de leitura e estratégia. O Hydrogen continua a implementar.

## Fecho e retoma

- Conferir o pedido, o diff e os checks antes de declarar a tarefa concluída. Reportar o que foi entregue, o que foi verificado, o SHA ou PR quando relevante e o que ficou pendente. Guardar decisões e estado confirmado na documentação do projeto. Manter prompts, logs e artefactos transitórios numa pasta ignorada pelo Git ou temporária, com acesso apropriado.
- Se o projeto precisar de regras próprias, acrescentá-las aqui ou apontar para a documentação existente. Indicar apenas o que ajuda a trabalhar, como fontes de verdade, comandos de verificação, requisitos de release e recursos a preservar. Quando ainda não houver comandos definidos, descobrir os que o projeto oferece e explicar qualquer lacuna de validação.
