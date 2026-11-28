# ❄️ Monitor de preços de ar-condicionado

**Apresentação do projeto / Project overview (PT · EN):**
https://julianocasemiro.github.io/monitor-ar-condicionado/

> **EN:** A Python bot on GitHub Actions that watches air-conditioner prices hourly, with no server
> and no cost, and alerts on Telegram only when a deal matters. Built as an auditable system:
> least privilege, secrets management, a blameless post-mortem, a tested branch ruleset and
> every architecture decision recorded ([docs/DECISOES.md](docs/DECISOES.md)).

Bot que vigia páginas de produto em lojas online atrás de **ar-condicionado split inverter, só frio, 220V, 9.000 ou 12.000 BTUs**
das marcas **Gree, Midea, Elgin, TCL, Agratto, Philco e LG**, dentro de um teto de preço (com tolerância de 10% para ofertas "quase no teto"). Roda de hora em hora e
avisa pelo **Telegram** só quando há novidade (mais um resumo por dia); quando o mesmo
modelo está muito mais barato numa loja do que em outra, cria um **evento no Google Agenda**.

Projeto pessoal de estudo de **DevOps e segurança**: agendamento com GitHub Actions, CI com testes automáticos,
gestão de segredos, controle de mudanças com ruleset, resposta a incidente documentada
([docs/INCIDENTES.md](docs/INCIDENTES.md)), integração entre serviços (Telegram, Google Apps Script)
e coleta de dados responsável na web. Código escrito em par com IA (Claude); requisitos, revisão
de cada PR, operação e testes em produção conduzidos pelo autor.

## Arquitetura

```mermaid
flowchart LR
    Z[Apps Script<br/>gatilho de 1 h] -->|API workflow_dispatch| A[GitHub Actions<br/>+ cron reserva 6 h]
    A --> B[bot Python]
    B -->|JSON-LD das páginas<br/>de produto vigiadas| C[(Lojas)]
    B --> D[filtros + regras]
    D -->|só eventos +<br/>resumo diário| E[Telegram]
    D -->|diferença grande| F[Web App<br/>Apps Script] --> G[Google Agenda]
    B <-->|commit automático<br/>só quando algo muda| H[(ramo dados:<br/>data/historico.json)]
```

## Estrutura

| Caminho | Papel |
|---|---|
| `config.yaml` | Toda a regra de negócio: marcas, BTUs, teto, modelos, páginas vigiadas, limites de alerta |
| `bot/http_educado.py` | Cliente HTTP "bom cidadão": robots.txt, intervalo, teto de requisições, respeita bloqueios |
| `bot/extratores.py` | Lê o JSON-LD (nome, preço, estoque) das páginas de produto |
| `bot/filtros.py` | Decide se o anúncio é o aparelho certo (marca, inverter, BTU, só frio, 220V) |
| `bot/regras.py` | Teto, regra do 12k, queda de preço, volta ao estoque, diferença entre lojas |
| `bot/notificadores.py` | Telegram e webhook da agenda |
| `bot/historico.py` | Memória entre execuções (`data/historico.json`, no ramo `dados`) |
| `bot/main.py` | Orquestra tudo; modos `--simular`, `--diagnostico`, `--testar` |
| `apps_script/Codigo.gs` | Web App que cria o evento no Google Agenda |
| `.github/workflows/monitor.yml` | Execução agendada |
| `.github/workflows/ci.yml` | Lint + testes a cada push |
| `tests/` | Testes automáticos (pytest) com dados de exemplo |
| `docs/GUIA_PASSO_A_PASSO.md` | Tutorial completo de implantação, do zero |
| `docs/DECISOES.md` | Registro das decisões de arquitetura (ADRs) |

## Uso rápido

```bash
pip install -r requirements-dev.txt
python -m pytest -v                 # testes
python -m bot.main --diagnostico    # o que cada página vigiada devolve
python -m bot.main --simular        # roda tudo sem enviar nada
```

## Princípios

- **Educado, não furtivo** — identifica-se, obedece `robots.txt`, espaça as requisições e desiste quando o site recusa (ver ADR-003).
- **Segredos fora do código** — tudo em GitHub Secrets; nada sensível nos logs públicos (ADR-006).
- **Configuração separada do código** — mudar critério é editar YAML, não Python.

## Status e próximos passos

- [x] v1 (busca VTEX) — descartada após diagnóstico real: as lojas recusaram buscas automáticas (ADR-008)
- [ ] v1.1 (páginas vigiadas + alerta de volta ao estoque) em produção
- [ ] v2: Mercado Livre via OAuth com renovação automática do token
- [ ] Fixar Actions por commit SHA
- [ ] Histórico em SQLite e gráfico de preços

## O que aprendi

_(preencha ao final — é a seção que um recrutador mais lê)_
