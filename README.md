# F1 Analytics

Dashboard estático em português para explorar pilotos de Fórmula 1. HTML, CSS, JavaScript e Apache ECharts, sem build, backend ou chaves de API.

## Publicar
Em Settings → Pages, selecione Deploy from a branch, main, /(root), e Save. URL esperada: https://pagelkopf5.github.io/f1-analytics/.

## Executar localmente
`python -m http.server 8000` na raiz e acesse http://localhost:8000.

## Recursos
Classificação por temporada e etapa, seleção de pilotos, gráficos de pontos acumulados, pontos por etapa, posição e diferença para o líder; matriz histórica de equipes com trocas durante o ano e Sankey entre temporadas. Os gráficos e a tabela compartilham filtros.

## Dados
Jolpica F1 (https://api.jolpi.ca/ergast/f1/), classificações por etapa e resultados paginados. Cache local de temporadas encerradas por 30 dias e atuais por 15 minutos. Atualizar dados ignora cache da classificação. Histórico carregado sob demanda, até 16 temporadas por consulta. Cores aproximadas, sem paleta histórica por ano. O histórico representa participações em corridas, não contratos. O Sankey usa a última equipe em cada ano. A disponibilidade depende da API e do CDN; a primeira carga pode ser lenta ou sofrer limitação de requisições. Não afiliado à Fórmula 1.
