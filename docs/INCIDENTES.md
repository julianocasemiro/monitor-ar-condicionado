# Registro de incidentes

Post-mortems sem culpados (*blameless*): a pergunta é "o que no processo permitiu
isso?", e não "quem errou?". Cada incidente termina com uma mudança de processo.

> **English summary.** INC-001: during setup, a Telegram bot token was typed into the
> *prompt text* of PowerShell's `Read-Host` instead of its input, so it was printed in the
> terminal, saved in the shell history and shared in a support conversation. The token was
> revoked in the same session, replaced, stored only in GitHub Secrets, and the shell
> history was cleaned. The procedure now reads secrets with `-AsSecureString`.

---

## INC-001 — Token do Telegram exposto durante a configuração

| Campo | Registro |
|---|---|
| Data | 24/11/2026 |
| Severidade | Média: credencial válida exposta fora do cofre de segredos |
| Ativo | Token do bot do Telegram (permite ler e enviar mensagens como o bot) |
| Estado | Encerrado |

### O que aconteceu
No passo de descobrir o `chat_id`, o comando usava `Read-Host "texto"`. O token foi colado
**dentro das aspas** (o texto da pergunta), e não como resposta. Resultado:

1. o token apareceu na saída do terminal;
2. ficou gravado no histórico do PowerShell (arquivo do PSReadLine, em disco);
3. a saída do terminal foi colada numa conversa com o assistente de IA que apoiava o projeto.

O token **não** chegou ao repositório: nenhum commit o contém.

### Detecção
Na revisão da saída do comando, na mesma sessão.

### Resposta
1. **Contenção:** token revogado no BotFather (`/revoke`). O valor exposto deixou de funcionar.
2. **Recuperação:** novo token gerado e guardado **só** em GitHub Secrets (`TELEGRAM_TOKEN`).
3. **Limpeza:** linhas com formato de token removidas do histórico do PSReadLine.

### Causa raiz
O procedimento pedia um segredo com `Read-Host` comum, que mostra o que é digitado e não
deixa clara a diferença entre o texto da pergunta e a resposta. Um passo manual sujeito a erro,
sem proteção contra ele.

### Mudanças de processo
- Segredos são lidos com `Read-Host -AsSecureString` (não aparecem na tela).
- Antes de compartilhar uma saída de terminal, conferir se ela contém credenciais.
- O código nunca registra a URL do Telegram, que contém o token (`bot/notificadores.py`),
  e o log da biblioteca de rede fica em nível WARNING.

### Referência
ISO/IEC 27001:2022, Anexo A: 5.26 (resposta a incidentes) e 5.27 (aprendizado com incidentes).
