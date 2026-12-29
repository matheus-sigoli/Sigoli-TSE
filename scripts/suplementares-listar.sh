#!/bin/bash
# procura os arquivos por seção das suplementares de 2017 (AM) e 2018 (TO); só imprime
B=https://cdn.tse.jus.br/estatistica/sead/odsele
for f in votacao_secao/votacao_secao_2017_AM.zip votacao_secao/votacao_secao_2017.zip detalhe_votacao_secao/detalhe_votacao_secao_2017.zip votacao_secao/votacao_secao_2018_TO.zip detalhe_votacao_secao/detalhe_votacao_secao_2018.zip votacao_secao/votacao_secao_2014_AM.zip votacao_secao/votacao_secao_2014_TO.zip votacao_candidato_munzona/votacao_candidato_munzona_2017.zip eleitorado_locais_votacao/eleitorado_local_votacao_2017.zip; do
  echo "$f: $(curl -sI -o /dev/null -w '%{http_code} %{size_download}' $B/$f) $(curl -sI $B/$f | grep -i content-length)"
done
mkdir -p t && cd t
for f in votacao_secao_2014_AM votacao_secao_2018_TO; do
  d=$( [ ${f#*_secao_} ] && echo votacao_secao )
  curl -s -o $f.zip $B/votacao_secao/$f.zip && unzip -l $f.zip | tail -5
  unzip -p $f.zip '*.csv' | iconv -f latin1 -t utf8 | awk -F';' 'NR==1{for(i=1;i<=NF;i++)if($i=="\"DT_ELEICAO\"")c=i;print $0;next}{n[$c]++}END{for(k in n)print k, n[k]}'
  rm $f.zip
done
curl -s -o d.zip $B/detalhe_votacao_secao/detalhe_votacao_secao_2018.zip && unzip -l d.zip | grep -i to; unzip -p d.zip '*_TO.csv' | iconv -f latin1 -t utf8 | awk -F';' 'NR==1{for(i=1;i<=NF;i++)if($i=="\"DT_ELEICAO\"")c=i;print $0;next}{n[$c]++}END{for(k in n)print k, n[k]}'
