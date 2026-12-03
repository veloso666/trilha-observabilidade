# Trilha de observabilidade

Roteiro de estudos da AGERI para quem já coletou métrica no Zabbix, tem um laboratório de configuração em andamento e já publicou um gráfico no Grafana. A trilha cobre Zabbix, regex aplicado, Grafana, Prometheus e a stack LGTM (Loki, Grafana, Tempo e Mimir).

O progresso dos checklists fica no navegador. O arquivo `public/roadmap-observabilidade.docx` é o mesmo roteiro em papel timbrado, para imprimir ou enviar.

## Rodar

```bash
npm install
npm run dev
```

Abre em [http://localhost:3847](http://localhost:3847).

## Gerar o documento de novo

O Word é montado a partir de `content/roadmap.json`.

```bash
pip install python-docx
npm run docx
```

O logo do timbrado é o wordmark público do site da AGERI. O endereço do rodapé é o da sede publicada: Av. Dr. Luís Rocha Miranda, 108, Jabaquara, São Paulo.
