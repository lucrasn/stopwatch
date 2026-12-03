# Integração com o registro de tempo

Este fork mantém a versão atual de `extension.js` do projeto original para GNOME 49–51. A variante `gnome42/` adapta a interface histórica do projeto para o GNOME 42 do computador do Lucas. Ela usa outro UUID e não substitui a extensão original. O cabeçalho MIT original permanece no adaptador.

## Fluxo implementado na variante GNOME 42

- Clique esquerdo: iniciar, pausar ou continuar.
- Clique direito: finalizar e publicar a sessão completa na fila offline.
- Ctrl + clique direito: cancelar sem publicar.
- O indicador mostra `⚠` quando houve uma lacuna incerta; finalizar nesse estado publica apenas os intervalos confirmados. O restante pode ser corrigido na nota importada pelo Obsidian.
- A atividade e categoria padrão são `Cronômetro GNOME` e `Geral`; podem ser alteradas depois no Obsidian ou no arquivo de configuração.

O estado parcial é salvo em `${XDG_STATE_HOME:-~/.local/state}/obsidian-time-ledger/stopwatch-state.json`. Cada transição e cada checkpoint de 30 segundos gera gravação atômica e durável. A sessão concluída é publicada em `${XDG_DATA_HOME:-~/.local/share}/obsidian-time-ledger/queue-v1/ready/<session_id>.json`, também de forma atômica; o plugin do Obsidian confirma em `ack/` antes de retirar `ready/`. O fork não modifica notas do vault.

O formato completo da fila e a recuperação estão em `/home/lucas/SEGUNDO_CEREBRO/.obsidian/plugins/time-ledger/docs/contract.md`. Inclua **estado parcial e fila** no backup operacional do outro trabalho; ambos ficam fora do vault.

## Bloqueio de tela

Por padrão, `pause_on_lock` é `true`: quando o GNOME desativa a extensão, o cronômetro pausa. Ao desbloquear, clique para continuar. Para leitura física com tela bloqueada, crie `~/.config/obsidian-time-ledger/stopwatch.json`:

```json
{
  "pause_on_lock": false,
  "default_activity": "Leitura",
  "default_category": "Leitura"
}
```

Nesse modo, ao reabrir a extensão, o intervalo offline só é contado se relógio civil e monotônico forem coerentes; uma suspensão ou mudança de relógio leva a revisão. A configuração é lida ao habilitar a extensão.

## Instalação e verificação

No GNOME Shell 42, execute `bash install-gnome42.sh`. O script **só copia** os arquivos para um UUID diferente; não habilita a extensão nem remove a original. Depois de reiniciar a sessão GNOME, habilite com `gnome-extensions enable stopwatch-time@lucrasn.github.com`. O código de interface GNOME 42 ainda precisa de uma verificação visual no Shell real antes de considerarmos a substituição concluída.

Execute `node tests/session.test.cjs` para testar o motor. Também foi verificado em GJS que o estado e o item da fila são gravados com permissão 0600. Um item gerado pelo GJS passou pelo importador real do plugin do Obsidian, com `ack` criado e `ready` removido. A variante moderna 49–51 ainda não publica na fila; a integração nela ficará para quando houver um ambiente de teste dessa versão.
