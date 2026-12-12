"""
Famílias de partidos da Espanha (para somar as candidaturas regionais e dar uma cor só): a chave vira a cor do mapa
(src/lib/paises/espanha.ts, ES_CORES). Quem não cai em nenhuma regra fica com a própria sigla.
As regras olham a sigla da candidatura (sem acento, maiúscula, sem pontos) e, em 2023/2026, também a "agrupação" do
catálogo oficial do Ministerio.
"""
import re, unicodedata

def norm(s):
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper()
    return re.sub(r'\s+', ' ', s.replace('.', '').replace("'", '').replace('’', '')).strip()

# (regex na sigla normalizada, chave, ano mínimo, ano máximo)
REGRAS = [
    (r'^PSOE-H', 'PSOEH', 0, 1979),  # PSOE (histórico), 1979: outro partido
    (r'^(PSOE|P S O E|PSC|PSC-PSOE|PSDEG|PSE|PSPV|PSIB|PSN|PSOE-PROGR|PSE-EE|PSOE-|.*\bPSOE\b)', 'PSOE', 0, 9999),
    (r'AP-PDP', 'PP', 0, 1989),
    (r'^(AP|CD|CP|AP-PDP|AP-PDP-PL|AP-PL|PP|P P|PPC|PP-|.*\bPP$|UPN-PP|PAR-PP|PP-PAR|UPN-PP)\b', 'PP', 0, 9999),
    (r'(^|-)UCD\b', 'UCD', 0, 1986),  # inclui Centristes de Catalunya-UCD (1979)
    (r'^CDS\b', 'CDS', 0, 2000),
    (r'^(PCE|PCA|PSUC|IU\b|I U\b|IU-|IULV|IC-V|IC-EV|ICV|EUIA|EUPV|EU-|EU\b|EB-|IZQUIERDA UNIDA|EZKER BATUA)', 'IU', 0, 2015),
    (r'^EB$', 'IU', 0, 2008),  # Ezker Batua (em 2011, EB é Escaños en Blanco)
    (r'(PODEMOS|EN COMU|ECP|EN MAREA|UNIDAS PODEMOS|UNIDOS PODEMOS|^UP$)', 'PODEMOS', 2015, 2019),
    (r'^PODEMOS\b', 'PODEMOS', 2026, 9999),
    (r'(SUMAR|^FA$|FRENTE AMPLIO|FRONT AMPLI|^COMUNS|^ARAMES)', 'SUMAR', 2023, 9999),
    (r'^(CS|C S|CIUDADANOS|CS-)$', 'CS', 2008, 9999),
    (r'^UPYD\b', 'UPYD', 0, 9999),
    (r'^VOX\b', 'VOX', 0, 9999),
    (r'^(PDPC|CIU|CIU-|DL|CDC|JXCAT|JUNTS|JXCAT-JUNTS|JXCAT - JUNTS)\b', 'JUNTS', 0, 9999),
    (r'^(ERC|ERFN|ESQUERRA|EC-FED|ERC-|ERC -|ERC-CATSI|ERC-SOBIRANISTES)', 'ERC', 0, 9999),
    (r'(PNV)', 'PNV', 0, 9999),
    (r'^(HB|EH|EUSKAL HERRITARROK|AMAIUR|EH BILDU|BILDU)\b', 'BILDU', 0, 9999),
    (r'^EE$', 'EE', 0, 1991),
    (r'^EA$', 'EA', 0, 2011),
    (r'^(BNG|B N G|BNPG|BNPG-PSG)\b', 'BNG', 0, 9999),
    (r'^(CC|CCA|CC-|CCA-|1CAN|1 CAN|COALICION CANARIA|AIC)', 'CC', 0, 9999),
    (r'^(PSA|PA|PSA-PA|PA-)$', 'PA', 0, 9999),
    (r'COMPROM', 'COMPROMIS', 0, 9999),
    (r'^(MAS PAIS|MAS PAIS-EQUO|MAS PAIS-EQ)', 'MASPAIS', 0, 9999),
    (r'^PRC\b', 'PRC', 0, 9999),
    (r'(TERUEL EXI|EXISTE)', 'EXISTE', 0, 9999),
    (r'^(UPN|U P N|NA\+|NAVARRA SUMA)$', 'UPN', 0, 9999),
    (r'^(NA-BAI|NABAI|GBAI|GEROA BAI)\b', 'GEROABAI', 0, 9999),
    (r'^CUP', 'CUP', 0, 9999),
    (r'^PACMA\b', 'PACMA', 0, 9999),
    (r'^SALF\b', 'SALF', 0, 9999),
    (r'^ADELANTE ANDALUCIA', 'ADELANTE', 0, 9999),
    (r'^(UV|U V)$', 'UV', 0, 9999),
    (r'^(PAR)$', 'PAR', 0, 9999),
    (r'^CHA\b', 'CHA', 0, 2019),
    (r'^PSP', 'PSP', 0, 1979),
]

def familia(siglas, ano, agrup_siglas=None):
    for s in (siglas, agrup_siglas):
        n = norm(s)
        if not n:
            continue
        for rx, k, a0, a1 in REGRAS:
            if a0 <= ano <= a1 and re.search(rx, n):
                return k
    return 'X:' + norm(siglas)


# rótulo curto de cada família, por época (o nome completo fica o da candidatura mais votada)
def rotulo(k, ano, padrao):
    R = {
        'PP': [(1977, 'AP'), (1979, 'CD'), (1982, 'AP-PDP'), (1986, 'CP'), (1989, 'PP')],
        'IU': [(1977, 'PCE'), (1986, 'IU')],
        'JUNTS': [(1977, 'PDPC'), (1979, 'CiU'), (2015, 'DL'), (2016, 'CDC'), (2019, 'Junts')],
        'BILDU': [(1979, 'HB'), (2000, 'EH'), (2011, 'Amaiur'), (2015, 'EH Bildu')],
        'PODEMOS': [(2015, 'Podemos'), (2016, 'Unidos Podemos'), (2019, 'Unidas Podemos'), (2026, 'Podemos')],
        'SUMAR': [(2023, 'Sumar'), (2026, 'Frente Amplio')],
        'UPN': [(1979, 'UPN'), (2019, 'NA+'), (2023, 'UPN')],
        'GEROABAI': [(2004, 'Na-Bai'), (2011, 'Geroa Bai')],
    }
    FIXO = {'PSOE': 'PSOE', 'UCD': 'UCD', 'CDS': 'CDS', 'CS': 'Cs', 'UPYD': 'UPyD', 'VOX': 'Vox', 'ERC': 'ERC', 'PNV': 'PNV',
            'EE': 'EE', 'EA': 'EA', 'BNG': 'BNG', 'CC': 'CC', 'PA': 'PA', 'COMPROMIS': 'Compromís', 'MASPAIS': 'Más País',
            'PRC': 'PRC', 'EXISTE': 'Teruel Existe', 'CUP': 'CUP', 'PACMA': 'PACMA', 'SALF': 'SALF',
            'ADELANTE': 'Adelante Andalucía', 'UV': 'UV', 'PAR': 'PAR', 'CHA': 'CHA', 'PSP': 'PSP'}
    if k in R:
        r = padrao
        for a, nome in R[k]:
            if ano >= a: r = nome
        return r
    return FIXO.get(k, padrao)
