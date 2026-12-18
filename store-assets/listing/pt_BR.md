# Página da loja: Português (Brasil)

## Descrição curta (máx. 132 caracteres)
Preços claros na Steam: histórico, regiões, lista de desejos, quanto sobra após as taxas do mercado e mudanças nas trocas.

## Descrição detalhada

O **Steam Enhancer** mostra os números por trás de um preço na Steam: se um desconto é mesmo o menor preço, o que vale a pena comprar da sua lista de desejos, quanto sobra depois da taxa do mercado e o que mudou em uma oferta de troca.

Ele mostra e calcula. Não compra, não vende, não anuncia itens e não aceita trocas por você. Grátis, código aberto, sem anúncios, sem conta e sem telemetria.

### Preços
• O menor preço agora e o menor preço histórico da Steam
• Gráfico de preços de até três anos: data e preço ao passar o mouse
• Preços regionais convertidos para a sua moeda, do mais barato ao mais caro (desligado até você ativar)
• Alertas de preço com moeda, definidos na página do jogo ou na lista de desejos e verificados enquanto o navegador está aberto
• Há quanto tempo o preço atual se mantém e quando caiu pela última vez

Preços de outras lojas, menores preços históricos, o gráfico completo, há quanto tempo um preço se mantém e os alertas de preço e de ofertas vêm do IsThereAnyDeal e precisam de uma chave de API gratuita sua: registre um app em isthereanydeal.com/apps/my/ e cole a chave nas Opções. As outras ferramentas funcionam sem ela.

### Lista de desejos
• Uma tabela para a lista inteira: preço, desconto, menor preço histórico, avaliações, Steam Deck, seu preço de alerta
• Totais: custo agora contra preço cheio, jogos em promoção, no menor preço ou no seu alvo
• Busca, ordenação, filtros e exportação em CSV ou JSON
• O que ficou mais barato desde a última vez que você abriu a lista neste navegador
• Várias ofertas de uma vez chegam em uma notificação com a lista; ordenar pelo menor preço já visto e pelo preço por hora

### Páginas da loja
• Compatibilidade com o Steam Deck e nota do ProtonDB
• Preço por hora: pelas suas horas quando o jogo é seu, senão pela mediana do tempo de jogo dos avaliadores. Diz de onde vem
• Análises recentes e de todos os tempos lado a lado
• Divisão das avaliações, sinal de possível review bombing, filtro sobre uma amostra de avaliações
• Estatísticas de conquistas, jogadores online, notas privadas por jogo
• Destaque de jogos que você tem, deseja ou ignora, e opção de ocultar o que não quer ver

### Mercado e inventário
• Quanto você receberia depois da taxa da Steam, pelas regras da carteira da página
• Mesa de venda: escolha itens, informe quantidade e preço e veja quanto o comprador paga, a taxa e o que sobra para você. Item sem preço de mercado aparece como "desconhecido", nunca com um valor inventado
• Veja quais dos seus anúncios ainda são os mais baratos. Remova um de cada vez, após uma pergunta com nome e preço
• Valor do inventário que diz quantos itens realmente têm preço
• Livro do mercado: as linhas do seu histórico do mercado que você abre, somadas por item e por mês com taxas, e exportação CSV. Fica só neste navegador
• Gráfico de preços, ajuda com o livro de ofertas, duplicatas, notas privadas por item

### Ofertas de troca
• Valores dos dois lados, multiplicados pela quantidade, com itens sem preço contados à parte
• O que mudou desde que você olhou, inclusive um item trocado por outra cópia com o mesmo nome
• Os dois lados lado a lado: itens, valor conhecido e por quantos dias a Steam reteria os itens, como a página da troca informa
• O botão de confirmar da Steam só libera ao segurar. Uma mudança na oferta o bloqueia de novo

### E também
• Visão da biblioteca com sua própria chave Steam Web API: um quadro de pendências para ordenar e marcar (terminado, deixado de lado), mais jogados, o que jogar a seguir, exportação CSV
• Depois de cada atualização, uma página com as novidades e um resumo curto no pop-up
• Histórico de alertas no pop-up da barra, com horário silencioso
• Configurações com busca, predefinições, backup e restauração, e atalhos de teclado
• Um relatório de problema para ler e copiar. Ele não é enviado a lugar nenhum
• Funciona com o teclado. Inglês, hebraico (da direita para a esquerda), russo, alemão e português (Brasil)

### O que é enviado, e para onde
Não temos servidor. O seu navegador consulta estes serviços diretamente, só sobre o que você está vendo ou tem alerta:
• Steam: as páginas e os preços que você vê, com a sua sessão normal da Steam
• IsThereAnyDeal: o jogo e o seu país, com a sua chave
• ProtonDB: o número do jogo
• open.er-api.com: o nome de uma moeda, para o câmbio
Chaves, notas, preços-alvo e histórico de trocas ficam neste navegador. Interruptores e configurações parecidas são sincronizados pelo perfil do navegador, se a sincronização estiver ligada.

### Bom saber
Preços podem atrasar ou faltar, então confira o valor na janela da própria Steam antes de confirmar algo. As regras da Steam valem para tudo o que você faz na Steam, com ou sem extensão. Não temos links de afiliado próprios; links do IsThereAnyDeal podem levar os deles.

Código aberto sob a licença MIT: https://github.com/DrummingBird1/steam-enhancer

---

**Não oficial.** Sem vínculo com a Valve Corporation, o IsThereAnyDeal, o Augmented Steam ou o Steam Inventory Helper, e sem endosso ou patrocínio deles. "Steam" é uma marca registrada da Valve Corporation.

O Steam Enhancer é criado com a ajuda de IA e revisado pelo desenvolvedor.

## Novidades da 2.0.0
• A venda rápida, a venda instantânea e a venda de muitos itens de uma vez saíram. A nova mesa de venda só calcula, e você vende na janela da própria Steam. Os botões antigos podiam anunciar por um preço errado quando o preço faltava, ou anunciar uma pilha inteira
• Ofertas de troca mostram o que mudou desde que você olhou, e itens sem preço não contam mais como zero
• Chaves de API ficam neste navegador e só entram no backup se você pedir. Preços-alvo lembram a própria moeda
