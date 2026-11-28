/**
 * Disparador.gs — "despertador" do monitor de preços.
 *
 * POR QUE EXISTE: o agendamento do próprio GitHub (cron) é "melhor esforço": em horário de
 * pico ele atrasa horas ou pula execuções (medido em 26-28/11/2026: 4 de 6 execuções, com
 * 3h40 a 6h20 de atraso). Execuções disparadas pela API começam na hora.
 * Este script roda num gatilho de tempo do Google, a cada 1 hora, e pede ao GitHub uma
 * execução do workflow monitor.yml no modo "normal" (docs/DECISOES.md, ADR-011).
 *
 * É um projeto Apps Script SEPARADO do Codigo.gs (o da agenda): cada um só tem a permissão
 * de que precisa. Este não acessa a sua agenda; o da agenda não guarda o token do GitHub.
 *
 * SEGREDO: Configurações do projeto -> Propriedades do script -> GITHUB_TOKEN
 * (token "fine-grained" com acesso SÓ a este repositório e SÓ "Actions: Read and write").
 */

var REPOSITORIO = 'julianocasemiro/monitor-ar-condicionado';
var WORKFLOW = 'monitor.yml';
var RAMO = 'main';

/** Pede ao GitHub uma execução do monitor. É esta função que o gatilho chama. */
function disparar() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    throw new Error('Falta a propriedade GITHUB_TOKEN nas Propriedades do script.');
  }
  var url = 'https://api.github.com/repos/' + REPOSITORIO +
            '/actions/workflows/' + WORKFLOW + '/dispatches';
  var resposta = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({ ref: RAMO, inputs: { modo: 'normal' } }),
    muteHttpExceptions: true   // devolve o erro em vez de estourar, para a mensagem ficar clara
  });
  var codigo = resposta.getResponseCode();
  // A documentação do GitHub indica 204 (sem conteúdo); versões novas da API podem devolver 200.
  if (codigo !== 204 && codigo !== 200) {
    // Lançar o erro faz a execução aparecer como FALHA em "Execuções" do Apps Script.
    // NUNCA incluímos o token na mensagem.
    throw new Error('GitHub recusou o disparo: HTTP ' + codigo + ' ' +
                    resposta.getContentText().slice(0, 300));
  }
  console.log('Disparo aceito pelo GitHub (HTTP ' + codigo + ').');
}

/** Rode UMA vez, pelo botão Executar: cria o gatilho de 1 em 1 hora (sem duplicar). */
function instalarGatilho() {
  removerGatilhos();
  ScriptApp.newTrigger('disparar').timeBased().everyHours(1).create();
  console.log('Gatilho criado: disparar() a cada 1 hora.');
}

/** Desliga o despertador (ex.: depois de comprar o ar-condicionado). */
function removerGatilhos() {
  ScriptApp.getProjectTriggers().forEach(function (gatilho) {
    if (gatilho.getHandlerFunction() === 'disparar') {
      ScriptApp.deleteTrigger(gatilho);
    }
  });
}
