# Registro de Decisões de Arquitetura (ADR)

> **O que é um ADR?** *Architecture Decision Record* é um registro curto de **uma** decisão
> técnica: o contexto, o que foi decidido, as alternativas descartadas e as consequências.
> Em empresa, ele responde à pergunta "por que diabos fizeram assim?" meses depois.
> Em portfólio, mostra que você **pensa** antes de codar — é o que recrutador de DevOps procura.

---

## ADR-001 — GitHub Actions como agendador

**Contexto.** O bot precisa rodar sozinho várias vezes por dia, mesmo com o PC desligado.

**Decisão.** Usar GitHub Actions com gatilho `schedule` (cron), em repositório **público**.

**Alternativas descartadas.**
| Alternativa | Por que não |
|---|---|
| Agendador de Tarefas no PC (Windows 11) | Depende do PC ligado; não ensina CI/CD. |
| Conta AWS da empresa | Projeto pessoal em infraestrutura corporativa é uso indevido de recurso — seria um achado de auditoria (ISO 27001, controle 5.10 — uso aceitável de ativos). |
| Tarefa agendada do Claude | Consome cota do plano a cada execução; menos aprendizado de infraestrutura. |
| VPS própria | Custo mensal e manutenção de servidor para um projeto de semanas. |

**Consequências.**
- Custo zero: o GitHub informa que o uso de Actions é gratuito para runners padrão em repositórios públicos.
- O cron do GitHub **não é pontual**: em horários de pico a execução pode atrasar. Usamos o minuto 17 para fugir da virada da hora.
- Em repositório público, workflows agendados são desativados após 60 dias sem atividade no repositório. Para uma compra de Black Friday isso é irrelevante; para uso longo, basta qualquer commit.

---

## ADR-002 — Fontes de dados: só dados estruturados e públicos

> **Status: SUBSTITUÍDO pelo ADR-008** (20/11/2026). A busca VTEX não sobreviveu ao teste real.
> Mantido aqui de propósito: o histórico de decisões mostra também o que deu errado e por quê.

**Contexto.** O pedido original incluía "Google Shopping" e o Mercado Livre.

**Decisão.** Duas fontes, ambas publicadas **de propósito** pelas lojas:
1. **Busca pública de catálogo VTEX** (`/api/catalog_system/pub/products/search`) — endpoint documentado pela VTEX, o mesmo que a vitrine da loja usa. Também usamos a **simulação de carrinho** (`/api/checkout/pub/orderForms/simulation`) para saber o frete até o CEP.
2. **JSON-LD (schema.org/Product)** nas páginas de produto — o bloco de dados que a loja publica para o Google entender preço e disponibilidade.

**Fontes descartadas e por quê.**
| Fonte | Motivo | Substituto |
|---|---|---|
| Google Shopping | Não há API para consumidor; raspar o Google viola os termos e cai em CAPTCHA. | Alerta nativo "Acompanhar preço" do próprio Google Shopping. |
| Mercado Livre | Desde 2025 a busca exige token OAuth; o *refresh token* é de uso único e muda a cada renovação — guardar isso em GitHub Secrets exige reescrever o segredo a cada execução. Bom desafio para a **v2**. | Alertas do Promobit/Pelando. |
| Amazon, Magalu, Casas Bahia | Proteção anti-robô agressiva; IP de datacenter (GitHub) costuma ser recusado. | `urls_vigiadas` (o bot tenta com educação; se recusar, desiste) + alertas nativos. |

**Consequência.** Cobertura menor, mas estável: dados estruturados quebram muito menos que "raspar" o layout visual da página.

---

## ADR-003 — Bot educado, não furtivo

**Contexto.** Pedido: "o bot deve tomar cuidado para não levantar suspeitas do firewall".

**Decisão.** O bot **não tenta se esconder**. Ele evita ser incômodo:
- User-Agent honesto, com o link do repositório;
- obedece o `robots.txt` (RFC 9309) e o `Crawl-delay`;
- espera ≥ 10 s entre requisições ao mesmo site e tem teto de 12 requisições por site por execução;
- ao receber 401/403/429/503 ou página de verificação, **para** de acessar aquele site na execução e avisa no Telegram.

**O que foi deliberadamente NÃO feito:** rodízio de IP/proxy, falsificar navegador (User-Agent de Chrome, *fingerprint*), resolver CAPTCHA, atrasos aleatórios "para parecer humano".

**Por quê.**
1. **Ética e lei:** contornar uma barreira técnica que o dono do site colocou é ignorar um "não" explícito; pode violar os Termos de Uso da loja.
2. **Coerência profissional:** você é analista de segurança. Se visse no seu WAF um robô trocando de IP e fingindo ser Chrome, classificaria como tráfego malicioso. O portfólio deve mostrar o lado certo dessa linha.
3. **Na prática funciona melhor:** 3 execuções/dia × ~20 requisições espaçadas é tráfego desprezível. WAFs bloqueiam volume e padrão agressivo; um bot lento e identificado raramente incomoda.

---

## ADR-004 — Google Agenda via Web App do Apps Script

**Contexto.** Diferença grande de preço deve virar evento na agenda, "para ficar mais visível no celular".

**Decisão.** Um Web App do Google Apps Script (`apps_script/Codigo.gs`), publicado como **"Executar como: Eu"**, recebe um POST do bot e cria o evento com lembrete pop-up. O pedido só é aceito se trouxer um token secreto.

**Alternativa descartada.** Conta de serviço (*service account*) do Google Cloud + Calendar API. A documentação do Google diz que lembretes são informação privada de cada usuário autenticado e não são compartilhados entre usuários. Logo, um evento criado pela conta de serviço teria os lembretes **dela**, e o seu celular poderia não tocar. Além disso, exigiria projeto no Google Cloud, chave JSON e compartilhamento do calendário — mais superfície de ataque para o mesmo resultado.

**Consequência.** A URL do Web App é um segredo de fato (quem tem URL + token cria eventos na sua agenda). Ambos ficam só nos GitHub Secrets.

---

## ADR-005 — Histórico em JSON versionado no próprio repositório

**Decisão.** `data/historico.json`, com commit automático ao fim de cada execução.

**Prós:** zero infraestrutura; cada mudança de preço fica auditável no histórico do Git.
**Contras:** gera commits frequentes (ruído); não escala para milhares de produtos. Para a v2, SQLite como *artifact* ou um banco gratuito.

> **Atualização (28/11/2026):** o arquivo saiu da `main` e foi para o ramo `dados` — veja o ADR-009.

---

## ADR-006 — Segredos e repositório público

- Token do Telegram, chat ID, CEP e URL/token da agenda ficam em **GitHub Secrets** (criptografados; o GitHub mascara os valores nos logs).
- Repositório público ⇒ **logs das execuções também são públicos**. Por isso o código nunca imprime segredos e silencia o log de depuração do `urllib3`, que escreveria a URL do Telegram (com o token) por inteiro.
- `ci.yml` roda com `permissions: contents: read` (menor privilégio); só o `monitor.yml` tem `contents: write`, necessário para salvar o histórico.
- Próximo passo de maturidade: fixar as Actions por *commit SHA* em vez de tag (proteção contra cadeia de suprimentos).

---

## ADR-007 — "Mesmo produto" = mesmo código de fábrica

**Contexto.** Comparar preço entre lojas exige saber que dois anúncios são o mesmo aparelho; títulos variam muito.

**Decisão.** Cada modelo no `config.yaml` tem uma lista de códigos de fábrica (ex.: `42ezvca09m5`). Oferta cujo texto contém o código entra no grupo do modelo. Sem código ⇒ aparece no resumo, mas não participa do alerta de diferença.

**Consequência.** Zero falso positivo de "mesmo produto"; em troca, a lista de códigos precisa de manutenção manual (instruções no guia).

---

## ADR-008 — De "buscar no catálogo" para "vigiar páginas de produto"

**Contexto.** Primeiro diagnóstico real (20/11/2026), feito do PC de casa, com o bot identificado:

| Loja | Resultado | Leitura |
|---|---|---|
| Centralar | `robots.txt` proíbe o caminho da busca | Recusa explícita; respeitada |
| Midea | HTTP 400 `Bad Request! Scripts are not allowed!` (via CloudFront) | Recusa explícita a scripts na busca |
| Frigelar | HTTP 200 com HTML (`id="oracle-cc"`) | Não é VTEX: roda em Oracle Commerce Cloud |
| WebContinental, Dufrio, Leveros, Fast Shop | Mesma falha genérica | Busca indisponível para o bot |

Teste seguinte, em **páginas de produto** (JSON-LD), usando o próprio cliente do bot:

| Loja | Resultado |
|---|---|
| Midea | HTTP 200, JSON-LD OK (inclusive o status de estoque) |
| Gazin | HTTP 200, JSON-LD OK |
| KaBuM | HTTP 200, JSON-LD OK |
| Fast Shop | HTTP 404 (URL antiga) — a confirmar com URL atual |
| Ponto Frio | HTTP 403 — recusa; Casas Bahia/Extra (mesmo grupo) fora |

**Decisão.** Remover a busca VTEX e a simulação de frete. O bot passa a **vigiar uma lista curada de
páginas de produto** (`urls_vigiadas`), cada uma opcionalmente ligada a um `modelo`.

**Por quê.** As lojas recusam *busca* automática, mas publicam páginas de produto com JSON-LD de
propósito, para buscadores. Ler o que a loja publica para ser lido é o lado certo da linha do ADR-003.

**Consequências.**
- ✅ Funciona nas lojas que aceitam; código mais simples (menos uma fonte, menos um segredo — o CEP saiu).
- ✅ Novo alerta **"voltou ao estoque"**: 2 de 3 páginas testadas estavam esgotadas; a volta ao
  estoque é onde a promoção costuma aparecer.
- ⚠️ O bot **não descobre** anúncios novos — a descoberta é humana (alertas de Google Shopping,
  Promobit, Pelando) e a vigilância é automática.
- ⚠️ Frete não é mais verificado automaticamente; toda oferta vem com "confira o frete".
- ⚠️ O preço do JSON-LD é o da página (na Midea, conferido: o do cartão, R$ 2.188,42, contra
  R$ 2.079 no Pix). A comparação entre lojas segue justa porque o critério é o mesmo.
- ⚠️ Título genérico (ex.: "Ar Condicionado 9000 BTUs Inverter | Midea") não traz o código de
  fábrica → o campo `modelo` na URL resolve, e o bot avisa se a página mostrar o código de OUTRO modelo.
- 🔜 Descoberta automática e autorizada: API oficial do Mercado Livre (v2).

---

## ADR-009 — De hora em hora, avisando só quando há evento; histórico no ramo `dados`

**Contexto.** Com 3 execuções por dia, promoções relâmpago podiam começar e acabar entre duas leituras.
Mas rodar mais vezes com o desenho antigo traria três problemas: (1) o resumo completo a cada execução
viraria ruído e o usuário silenciaria o bot; (2) o alerta de queda comparava com a leitura **anterior**,
então quedas em degraus (3% + 3% + 3%) nunca passariam de 8%; (3) cada execução fazia commit do histórico
na `main`, o que impedia proteger a `main`.

**Decisão.**
- Cron de hora em hora (`17 * * * *`).
- Mensagem **só por evento**: 📉 queda, 🟢 volta ao estoque, 🆕 oferta nova, 🔥 diferença grande. Cada evento
  tem uma "chave" e é avisado uma única vez (idempotência).
- **Resumo diário** a partir de `notificacoes.resumo_diario_hora` (padrão 18h), na primeira execução do dia
  depois dessa hora — é o *heartbeat*: o silêncio do resto do dia fica inequívoco.
- Queda medida contra o **maior preço em vigor nas últimas 24 h**.
- Histórico no ramo **`dados`** (aberto com `git worktree` no workflow) e gravando **só mudanças**: preço
  igual não gera ponto novo; falhas guardam "desde quando" em vez de um contador. Resultado: commit só
  quando algo muda de fato.
- Na primeira execução no formato novo, as ofertas atuais são registradas em silêncio (senão todas
  chegariam como "oferta nova").

**Consequências.**
- ✅ A `main` passa a ter só código e pode ser protegida (exigir PR com CI verde).
- ✅ ~24 execuções/dia continuam gratuitas (repositório público, runner padrão).
- ⚠️ Cada loja recebe mais visitas por dia. Continua pouco (teto por execução, 10 s entre pedidos),
  mas é o limite para o User-Agent seguir verdadeiro ao dizer "poucas consultas por dia".
- ⚠️ O agendamento do GitHub é "melhor esforço": pode atrasar ou pular execuções em horário de pico.

---

## ADR-010 — Inclusão de TCL, Agratto, Philco e LG

**Contexto.** Ampliar as marcas para aumentar a chance de oferta, sem abrir mão de reputação.
Pesquisa de 28/11/2026 (Reclame Aqui e preços de 9.000 BTUs inverter só frio 220V no varejo):

| Marca | Evidência | Decisão |
|---|---|---|
| TCL (TCL SEMP) | RA1000, nota 8,3, 100% respondidas, 90,9% resolvidas (1º sem. 2026); nota do consumidor 7,05 | Incluída |
| Agratto (Ventisol) | Presente no Guia Reclame Aqui 2026 (92% de solução) | Incluída |
| Philco (Britânia) | Dados conflitantes entre fontes secundárias | Incluída, com cautela |
| LG | Produto bem avaliado; a *loja online* da LG está "Não recomendada" no Reclame Aqui | Incluída (comprar por outra loja) |
| Samsung | "Samsung Oficial" Não recomendada; modelo visto acima do teto | Fora |

**Decisão.** As quatro entram em `criterios.marcas`. Códigos quente/frio confirmados em anúncios
(`chtg2` TCL, `cst9qf` Agratto) entram em `codigos_quente_frio`. A Philco **não** ganha código: o mesmo
código (PAC9FB) aparece como "frio" num anúncio e "quente/frio" em outro.

**Consequências.** Marca nova sozinha não traz oferta: o bot só vê as páginas da lista. Cada página nova
precisa passar pelo modo diagnóstico, e cada `modelo` novo precisa do código conferido no fabricante.

---

## ADR-011 — Disparo pelo Apps Script, teto flexível e modelos conferidos

**Contexto (medido em 26–28/11/2026).**
- O cron do GitHub executou 4 de 6 agendamentos, com 3h40 a 6h20 de atraso; os das 06:17 sumiram.
  As execuções manuais (`workflow_dispatch`) começaram na hora.
- Na madrugada de Black Friday, a Gazin baixou a Elgin Eco Inverter II Connect de R$ 2.871,75 para
  R$ 2.169,90 e a Gree G-Top Auto de R$ 3.518,10 para R$ 2.669,90 (−24% cada); em menos de 10 h os
  preços voltaram. A Gree não gerou alerta: ficou R$ 169,90 acima do teto.
- 7 de 14 páginas não tinham `modelo`, então o alerta 🔥 (diferença entre lojas) quase não funcionava.

**Decisão.**
- `apps_script/Disparador.gs`: gatilho de tempo do Google, a cada 1 h, chama a API
  `POST /repos/{dono}/{repo}/actions/workflows/monitor.yml/dispatches` com um token *fine-grained*
  (só este repositório, só "Actions: Read and write", com validade). Projeto Apps Script separado do
  da agenda: cada um com a menor permissão possível.
- O cron do GitHub vira **rede de proteção**, a cada 6 h. Execuções que coincidirem não se atrapalham
  (`concurrency`) e os alertas não se repetem (chaves de alerta).
- Teto flexível: `criterios.tolerancia_teto_percentual` (padrão 10). Ofertas até 10% acima do teto geram
  os mesmos eventos, marcadas com 🟡 e o valor do excesso; no resumo, ficam numa seção separada.
- `modelo` preenchido em 13 de 14 páginas, com o código lido na ficha técnica de cada uma. A da KaBuM
  658141 fica sem modelo (a página mostra "Modelo: NULO"). Novo modelo: Midea AI AirVolution variante
  CB (42EFVCB09M5 / 38TAVCB09M5), que a Gazin anuncia como "AI Springer Midea".
- `data/historico.json` sai da `main` (e entra no `.gitignore`); a `main` passa a ser protegida por um
  *ruleset* (PR obrigatório, CI verde obrigatório, sem force push, sem apagar).

**Consequências.**
- ✅ Horário confiável; o caso da Black Friday passa a gerar alerta.
- ⚠️ Um segredo novo (token do GitHub) no Google, com validade: precisa ser renovado antes de vencer.
  Se vencer, o bot continua pelo cron de 6 h, e o Apps Script registra as falhas.
- ⚠️ A tolerância aumenta um pouco o volume de alertas. Para voltar ao teto rígido: `tolerancia_teto_percentual: 0`.
