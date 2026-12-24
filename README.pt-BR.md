# violent-userscripts

[English](README.md) | [Português (BR)](README.pt-BR.md)

[![Star](https://img.shields.io/github/stars/fel-cesar/violent-userscripts?style=social&label=Star)](https://github.com/fel-cesar/violent-userscripts) [![Follow @fel-cesar](https://img.shields.io/github/followers/fel-cesar?style=social&label=Follow%20%40fel-cesar)](https://github.com/fel-cesar)

Userscripts pessoais do [Violentmonkey](https://violentmonkey.github.io/) para o WhatsApp Web e o Instagram.

> [!IMPORTANT]
> **Você precisa ter o [Violentmonkey](https://violentmonkey.github.io/) instalado primeiro.** Estes scripts não fazem nada sozinhos: eles rodam por meio dessa extensão gratuita do navegador.
> Recomendamos o Violentmonkey em vez do Tampermonkey por ser gratuito e de código aberto (FOSS), então qualquer pessoa pode inspecionar exatamente o que a extensão faz.
> Instale no [Chrome / navegadores Chromium](https://chrome.google.com/webstore/detail/violent-monkey/jinjaccalgkegednnccohejagnlnfdag) · [Firefox](https://addons.mozilla.org/firefox/addon/violentmonkey/) · [Edge](https://microsoftedge.microsoft.com/addons/detail/eeagobfjdenkkddmbclomhiblgggliao).
> No Chrome 138 ou mais novo, se os scripts não rodarem, abra `chrome://extensions`, abra os **Detalhes** do Violentmonkey e ative **Permitir scripts de usuário** (em versões antigas: ative o **Modo do desenvolvedor**).

## Início rápido

1. Instale o **Violentmonkey** (veja acima).
2. Clique em um botão **Install with Violentmonkey** abaixo. Uma aba do Violentmonkey abre com o script.
3. Clique em **Confirm installation** (confirmar instalação) nessa aba.
4. Abra ou recarregue o [WhatsApp Web](https://web.whatsapp.com/). Depois da tela de carregamento, os novos botões aparecem na barra lateral esquerda. (Para o baixador do Instagram, recarregue o instagram.com e abra um post.)
5. Instale o **Unread DMs** primeiro: o **Mark read** depende dele. Eles aparecem abaixo do Meta AI (Unread DMs, depois Mark read); o **Quality of Life** é o ícone de controles deslizantes no fim da barra, acima de Media.

O GitHub abre os links na mesma aba; para botões de instalação que abrem em nova aba, com um passo a passo, use a [página de instalação](https://fel-cesar.github.io/violent-userscripts/).

## Scripts

### WhatsApp Web - Unread DMs (mensagens diretas não lidas)

[![Install with Violentmonkey](https://img.shields.io/badge/Unread%20DMs-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-unread-dms.user.js)

Adiciona uma lista "Unread (non-group)" (não lidas, sem grupos) abaixo do Meta AI na barra lateral do WhatsApp Web.

- Busca, ordenação (mais recentes, mais antigas, mais não lidas, nome), prévia das mensagens e contagem no título da aba.
- Filtros em um menu de opções recolhível: silenciadas, arquivadas, só contatos salvos, só marcadas, marcadas primeiro.
- Conversas que você marcou como "Marcar como não lida" têm um selo azul, e contatos não salvos mostram o `~nome` abaixo do número.
- Teclado: `Alt+Shift+U` abre, as setas navegam, `Enter` abre a conversa e `Esc` fecha.

### WhatsApp Web - Mark groups & channels read (marcar grupos e canais como lidos)

[![Install with Violentmonkey](https://img.shields.io/badge/Mark%20read-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-mark-read.user.js)

Adiciona um botão na barra lateral, abaixo do Unread DMs.

- Um clique abre um painel, e um segundo clique em "Mark N as read" marca como lidos todos os grupos e canais não lidos.
- Exceções: conversas que você quer manter não lidas (lista recolhível, com o estado lembrado).
- Opções (menu recolhível): incluir grupos, canais, silenciados e arquivados.
- Leitura automática opcional: ao receber mensagens (com um pequeno atraso para agrupar) e/ou a cada 5 min até 1 hora. Desligada por padrão. Pequenos selos no ícone da barra mostram o modo ativo: um raio para ao receber e um relógio para o intervalo.
- **Requer o script Unread DMs instalado**, pois é ele que carrega o WA-JS.

### WhatsApp Web - Quality of Life (pequenos ajustes de layout)

[![Install with Violentmonkey](https://img.shields.io/badge/Quality%20of%20Life-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-qol.user.js)

Pequenos ajustes de layout, cada um com seu interruptor em um menu de opções (o ícone de controles deslizantes no fim da barra lateral, acima de Media; os botões se movem ao passar o mouse). Funciona sozinho: não precisa do WA-JS nem dos outros scripts.

- Recolhe a lista de conversas para a conversa aberta ocupar a largura toda: uma alça na divisória ou `Alt+Shift+L`. O WhatsApp sempre começa com a lista visível.
- Espiar ao passar o mouse: com a lista escondida, aponte para a borda e ela desliza sobre a conversa; escolher uma conversa a fecha de novo.
- O ícone Chats (canto superior esquerdo) também recolhe/mostra a lista; vindo de outra aba, ele apenas volta para Chats.
- Largura fixa da lista (padrão 380px, ajustável no menu) em vez de 40% da janela, já que uma lista mais larga não serve para nada.
- Janela estreita: remove a largura mínima do WhatsApp (cerca de 750px), para que um painel lateral ou janela pequena não corte a conversa.

### WhatsApp Web - Broadcast (envio para vários contatos)

[![Install with Violentmonkey](https://img.shields.io/badge/Broadcast-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/whatsapp-broadcast.user.js)

Envia uma mensagem (com ou sem foto, vídeo, áudio ou arquivo) para vários contatos salvos, um por vez e com pausa aleatória. O botão de megafone fica abaixo do botão do Mark read.

- Escolha até 30 contatos (os salvos primeiro, depois números não salvos das suas conversas, marcados "unsaved"), escreva a mensagem e confirme uma vez. Nada é enviado sem essa confirmação.
- `{name}` vira o primeiro nome de cada pessoa; `{Hi|Hello|Hey}` escolhe uma opção ao acaso, para os textos não ficarem idênticos.
- O painel fala português ou inglês: segue o idioma do navegador no primeiro uso, e o botão PT/EN no cabeçalho alterna (e lembra).
- Mais variáveis: `{full name}`/`{nome completo}`, `{number}`/`{numero}`, `{date}`/`{data}`, `{weekday}`/`{dia}`.
- Histórico de lotes (quem recebeu o quê e quando). Quem já recebeu um lote nos últimos N dias (padrão 7, ajustável em Limits) é sinalizado e pulado por padrão, para ninguém receber a mesma mensagem duas vezes.
- Agende um lote para até 7 dias à frente. Ele nunca começa sozinho: na hora marcada o painel abre e pede sua confirmação. A aba precisa continuar aberta.
- Arraste o painel pelo cabeçalho; ele volta ao lugar original ao reabrir.
- O painel pode ser redimensionado (o tamanho fica salvo) e as seções Destinatários e Mensagem podem ser recolhidas.
- Salve listas de destinatários e modelos de mensagem para reutilizar.
- Mídia opcional (anexe ou cole uma imagem); o texto vira a legenda.
- "Test to myself" envia a mensagem exata para o seu próprio chat antes.
- Pausa entre mensagens (padrão 10-30 s), limite diário (padrão 60), Pausar/Parar, um registro e parada automática após 3 falhas seguidas.
- **Precisa do script Unread DMs instalado**, pois é ele que carrega o WA-JS.
- Os termos do WhatsApp proíbem envio em massa e automatizado, e contas podem ser banidas. Use com pessoas que esperam receber mensagem sua, em lotes pequenos, por sua conta e risco.

### Instagram - Media Downloader (baixar mídia)

[![Install with Violentmonkey](https://img.shields.io/badge/Instagram%20Downloader-Install%20with%20Violentmonkey-00a884?style=for-the-badge)](https://raw.githubusercontent.com/fel-cesar/violent-userscripts/main/instagram-downloader.user.js)

Um ícone ⬇ em cada post abre um pequeno menu de download: ele fica na barra de ações do post, ou ao lado do botão **⋯** quando a barra está cheia. Onde nenhum dos dois existe (nos reels, por exemplo), aparece um botão redondo no canto inferior direito. Funciona sozinho.

- **Download current** salva a foto ou o vídeo que você está vendo (em um carrossel, o slide na tela).
- **All (N)** salva todos os slides, fotos e vídeos, em um único ZIP, para o navegador não bloquear vários downloads. O botão mostra o progresso, e dá para cancelar.
- Maior tamanho que o Instagram oferece. Os vídeos maiores geralmente vêm com vídeo VP9 e áudio AAC separados; o script os junta em um MP4 sem recodificar. Isso demora mais e usa bastante memória em vídeos longos.
- VP9 toca no Chrome, Firefox e VLC, mas alguns players e editores (o QuickTime, por exemplo) podem não abrir. Escolha o formato do vídeo no menu (a escolha é lembrada): **Best** (maior tamanho, qualquer codec), **VP9** ou **H.264** (mais compatível, às vezes com resolução menor). Fotos sempre vêm no maior tamanho.
- Usa a sua sessão logada e apenas os servidores do próprio Instagram. Stories não são suportados.
- Baixe só o que você tem direito de guardar e não republique o trabalho de outras pessoas sem permissão.

## Atualização

Cada script tem `@updateURL` / `@downloadURL` apontando para este repositório, então o Violentmonkey o atualiza sozinho (por padrão, cerca de uma vez por dia),
ou use "Check for updates" (verificar atualizações) no painel dele e depois recarregue o WhatsApp Web. Cada painel mostra a versão em execução no canto superior direito (o Quality of Life mostra na dica do botão; o baixador do Instagram, no rodapé do menu).

## Observações

- O Unread DMs usa o [WA-JS](https://github.com/wppconnect-team/wa-js), fixado em `@require`. O Mark read reaproveita essa biblioteca em vez de carregá-la de novo.
- Todos os scripts rodam apenas dentro da sua própria aba logada do WhatsApp Web ou do Instagram; nada é enviado para outro lugar.
- Marcar um grupo como lido envia confirmação de leitura, exatamente como abrir o grupo. A leitura automática faz isso sozinha.
- Aumente o `@version` no cabeçalho do script (e a constante `VERSION`) a cada mudança para que a atualização seja detectada.

## Licença

Uso, cópia e modificação livres sob a [Licença MIT](LICENSE): mantenha o aviso de copyright e dê o crédito ao autor (Felipe Cesar). **Use por sua conta e risco**: os scripts são fornecidos como estão, sem garantia. Eles automatizam partes das suas próprias abas do WhatsApp Web e do Instagram, então você é responsável pelo uso (por exemplo, marcar grupos como lidos envia confirmação de leitura).
