# F1 Analytics

Dashboard estático de pilotos, HTML/CSS/JS e Apache ECharts.

## Dados
Fonte: [F1DB](https://github.com/f1db/f1db), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dados adaptados ao formato do dashboard. O script baixa a distribuição JSON dividida da última release e converte todas as temporadas com classificação em arquivos `data/<ano>.json`, com manifesto `data/index.json`. O workflow roda duas vezes por dia, ignora versões já importadas e publica somente após conversão bem-sucedida. O navegador não consulta APIs externas de dados. Pontos são os da classificação da fonte; pontos por etapa representam a diferença entre classificações consecutivas. Equipes representam participações, não contratos; cores aproximadas.

## Publicação
Settings → Pages → GitHub Actions. Execute Sync F1 data manualmente se necessário; Deploy F1 Analytics publica após a sincronização. URL: https://pagelkopf5.github.io/f1-analytics/.

## Local
`python scripts/sync.py` (ou `--zip arquivo.zip` para testar uma distribuição local), depois `python -m http.server 8000`.
