# F1 Analytics

Dashboard estático em português, HTML/CSS/JS e Apache ECharts.

## Publicação
Settings → Pages → Source: GitHub Actions. Em Actions, execute Sync F1 data para baixar as temporadas iniciais e Deploy F1 Analytics para publicar manualmente se necessário. URL: https://pagelkopf5.github.io/f1-analytics/.

## Dados
O navegador lê data/<ano>.json do próprio site, nunca consulta Jolpica diretamente. O workflow Sync F1 data executa às 08:15 e 20:15 UTC, e sob demanda. Atualiza o ano atual e até quatro temporadas históricas ainda ausentes por execução; opcionalmente informe anos separados por espaços. O script usa apenas a biblioteca padrão Python. Em falhas, preserva os arquivos existentes e registra o erro. O deploy é disparado após a sincronização, inclusive se houver resultados parciais de anos completos.

Para baixar localmente: python scripts/sync.py --years 2025 2024. Para servir: python -m http.server 8000. Se a API retornar 403 também no Actions, a sincronização não poderá preencher os dados ausentes até que a fonte esteja acessível. O cache local guarda a última versão carregada. Cores de equipes aproximadas. Histórico baseado em participações, não contratos.
