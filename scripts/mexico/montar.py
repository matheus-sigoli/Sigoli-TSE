#!/usr/bin/env python3
"""
México: eleição presidencial 1994–2024 por estado, município e seção eleitoral (ADR 0035).

Fonte: as bases de cómputos distritales do INE por casilla (resultados oficiais), na cópia de
github.com/emagar/elecRetrns (datosBrutos/result-casillas-fed: 1994, 2000, 2006, 2012, 2018 e 2024).
Os votos de coligação (PAN_PRI_PRD, PVEM_PT_MORENA…) vão para o candidato da coligação.
O município de cada seção vem da cartografia de 2006 (SECCION.shp, emagar/mxDistritos) e, para as seções que não
estão nela, das bases que trazem o município (1994–2012).

Uso: python3 scripts/mexico/montar.py ELECRETRNS_DIR PRES_2024.csv MXDISTRITOS_DIR
Saídas: public/data/mx/presidente/{ano}.json (país, estados e municípios) e public/data/mx/secoes/{EE}.json
        (seções de cada estado, todos os anos).
"""
import collections, csv, io, json, os, struct, sys

ANOS = [1994, 2000, 2006, 2012, 2018, 2024]
ESTADOS = {1: 'Aguascalientes', 2: 'Baja California', 3: 'Baja California Sur', 4: 'Campeche', 5: 'Coahuila', 6: 'Colima',
           7: 'Chiapas', 8: 'Chihuahua', 9: 'Cidade do México', 10: 'Durango', 11: 'Guanajuato', 12: 'Guerrero', 13: 'Hidalgo',
           14: 'Jalisco', 15: 'Estado de México', 16: 'Michoacán', 17: 'Morelos', 18: 'Nayarit', 19: 'Nuevo León', 20: 'Oaxaca',
           21: 'Puebla', 22: 'Querétaro', 23: 'Quintana Roo', 24: 'San Luis Potosí', 25: 'Sinaloa', 26: 'Sonora', 27: 'Tabasco',
           28: 'Tamaulipas', 29: 'Tlaxcala', 30: 'Veracruz', 31: 'Yucatán', 32: 'Zacatecas'}
PASTA = {1: 'ags', 2: 'bc', 3: 'bcs', 4: 'cam', 5: 'coa', 6: 'col', 7: 'cps', 8: 'cua', 9: 'df', 10: 'dgo', 11: 'gua', 12: 'gue',
         13: 'hgo', 14: 'jal', 15: 'mex', 16: 'mic', 17: 'mor', 18: 'nay', 19: 'nl', 20: 'oax', 21: 'pue', 22: 'que', 23: 'qui',
         24: 'san', 25: 'sin', 26: 'son', 27: 'tab', 28: 'tam', 29: 'tla', 30: 'ver', 31: 'yuc', 32: 'zac'}

# candidato: (chave, nome, partido/coligação, cor, colunas)
CANDS = {
    1994: [('PRI', 'Ernesto Zedillo', 'PRI', '#009150', ['PRI']),
           ('PAN', 'Diego Fernández de Cevallos', 'PAN', '#05338D', ['PAN']),
           ('PRD', 'Cuauhtémoc Cárdenas', 'PRD', '#FFD700', ['PRD']),
           ('PT', 'Cecilia Soto', 'PT', '#DA251D', ['PT']),
           ('PVEM', 'Jorge González Torres', 'PVEM', '#4caf50', ['PVEM']),
           ('PFCRN', 'Rafael Aguilar Talamantes', 'PFCRN', None, ['PFCRN']),
           ('PARM', 'Álvaro Pérez Treviño', 'PARM', None, ['PARM']),
           ('PPS', 'Marcela Lombardo', 'PPS', None, ['PPS']),
           ('PDM', 'Pablo Emilio Madero', 'UNO-PDM', None, ['UNO_PDM'])],
    2000: [('AC', 'Vicente Fox', 'Alianza por el Cambio (PAN-PVEM)', '#05338D', ['AC']),
           ('PRI', 'Francisco Labastida', 'PRI', '#009150', ['PRI']),
           ('AM', 'Cuauhtémoc Cárdenas', 'Alianza por México (PRD-PT e aliados)', '#FFD700', ['AM']),
           ('PCD', 'Manuel Camacho', 'PCD', None, ['PCD']),
           ('DSPPN', 'Gilberto Rincón Gallardo', 'Democracia Social', None, ['DSPPN']),
           ('PARM', 'Porfirio Muñoz Ledo', 'PARM', None, ['PARM'])],
    2006: [('PAN', 'Felipe Calderón', 'PAN', '#05338D', ['PAN']),
           ('PBT', 'Andrés Manuel López Obrador', 'Coalición por el Bien de Todos (PRD-PT-Convergencia)', '#FFD700', ['PBT']),
           ('APM', 'Roberto Madrazo', 'Alianza por México (PRI-PVEM)', '#009150', ['APM']),
           ('NA', 'Roberto Campa', 'Nueva Alianza', '#00a3ad', ['NVA_ALIANZA']),
           ('ASDC', 'Patricia Mercado', 'Alternativa Socialdemócrata y Campesina', None, ['ASDC'])],
    2012: [('PRI', 'Enrique Peña Nieto', 'Compromiso por México (PRI-PVEM)', '#009150', ['PRI', 'PVEM', 'PRI_PVEM']),
           ('PRD', 'Andrés Manuel López Obrador', 'Movimiento Progresista (PRD-PT-MC)', '#FFD700', ['PRD', 'PT', 'MC', 'PRD_PT_MC', 'PRD_PT', 'PRD_MC', 'PT_MC']),
           ('PAN', 'Josefina Vázquez Mota', 'PAN', '#05338D', ['PAN']),
           ('NA', 'Gabriel Quadri', 'Nueva Alianza', '#00a3ad', ['NVA_ALIANZA'])],
    2018: [('MORENA', 'Andrés Manuel López Obrador', 'Juntos Haremos Historia (MORENA-PT-PES)', '#B5261E', ['MORENA', 'PT', 'ENCUENTRO SOCIAL', 'PT_MORENA_PES', 'PT_MORENA', 'PT_PES', 'MORENA_PES']),
           ('PAN', 'Ricardo Anaya', 'Por México al Frente (PAN-PRD-MC)', '#05338D', ['PAN', 'PRD', 'MOVIMIENTO CIUDADANO', 'PAN_PRD_MC', 'PAN_PRD', 'PAN_MC', 'PRD_MC']),
           ('PRI', 'José Antonio Meade', 'Todos por México (PRI-PVEM-NA)', '#009150', ['PRI', 'PVEM', 'NUEVA ALIANZA', 'PRI_PVEM_NA', 'PRI_PVEM', 'PRI_NA', 'PVEM_NA']),
           ('IND2', 'Jaime Rodríguez Calderón', 'Independente', '#6a3d9a', ['CAND_IND_02']),
           ('IND1', 'Margarita Zavala', 'Independente (renunciou à candidatura)', None, ['CAND_IND_01'])],
    2024: [('MORENA', 'Claudia Sheinbaum', 'Sigamos Haciendo Historia (MORENA-PT-PVEM)', '#B5261E', ['MORENA', 'PT', 'PVEM', 'PVEM_PT_MORENA', 'PVEM_PT', 'PVEM_MORENA', 'PT_MORENA']),
           ('PAN', 'Xóchitl Gálvez', 'Fuerza y Corazón por México (PAN-PRI-PRD)', '#05338D', ['PAN', 'PRI', 'PRD', 'PAN_PRI_PRD', 'PAN_PRI', 'PAN_PRD', 'PRI_PRD']),
           ('MC', 'Jorge Álvarez Máynez', 'Movimiento Ciudadano', '#f58025', ['MC'])],
}
NULOS = {'NUM_VOTOS_NULOS', 'VN', 'VOTOS NULOS'}
NREG = {'NUM_VOTOS_CAN_NREG', 'CNR', 'CANDIDATO/A NO REGISTRADO/A'}
LISTA = {'LISTA_NOMINAL', 'LISTA_NOMINAL_CASILLA'}
DATAS = {1994: '21/08/1994', 2000: '02/07/2000', 2006: '02/07/2006', 2012: '01/07/2012', 2018: '01/07/2018', 2024: '02/06/2024'}


def dbf(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[4:8])[0]
    hl, rl = struct.unpack('<HH', b[8:12])
    fl, o = [], 32
    while b[o] != 0x0d:
        fl.append((b[o:o + 11].split(b'\0')[0].decode(), b[o + 16])); o += 32
    out = []
    for i in range(n):
        r = b[hl + i * rl + 1:hl + (i + 1) * rl]; p = 0; d = {}
        for nm, ln in fl:
            d[nm] = r[p:p + ln].decode('latin1').strip(); p += ln
        out.append(d)
    return out


MINUSC = {'De', 'Del', 'La', 'Las', 'Los', 'Y', 'El'}


def nome_mun(s):
    p = s.strip().title().split()
    return ' '.join(x.lower() if i and x in MINUSC else x for i, x in enumerate(p))


def ler(path):
    t = open(path, encoding='latin1').read().split('\n')
    i = next(k for k, l in enumerate(t) if 'SECCION' in l and ('ESTADO' in l or 'ENTIDAD' in l))
    sep = '|' if '|' in t[i] else ','
    for r in csv.DictReader(io.StringIO('\n'.join(t[i:])), delimiter=sep):
        yield {k.strip(): (v or '').strip().lstrip('=').strip('"\'') for k, v in r.items() if k}


def inteiro(s):
    s = (s or '').replace(',', '')
    try:
        return int(float(s)) if s.replace('.', '', 1).isdigit() else 0
    except (ValueError, OverflowError):
        return 0


def principal(elec, pres2024, mxd):
    base = os.path.join(mxd, 'mapasComparados/fed/shp/disfed2006')
    mun_de = {}  # (estado, seção) -> município (cartografia de 2006)
    nomes_mun = {}
    for e, pasta in PASTA.items():
        for r in dbf(os.path.join(base, pasta, 'SECCION.dbf')):
            mun_de[(e, int(r['SECCION']))] = int(r['MUNICIPIO'])
    na_malha = set(mun_de)
    arquivos = {a: os.path.join(elec, f'datosBrutos/result-casillas-fed/fed{a}all/Presidente{a}.csv') for a in ANOS if a != 2024}
    arquivos[2024] = pres2024
    secoes = collections.defaultdict(lambda: collections.defaultdict(dict))  # estado -> ano -> seção -> vetor
    resumo = {}
    for a in ANOS:
        cands = CANDS[a]
        col_c = {c: i for i, cand in enumerate(cands) for c in cand[4]}
        n = len(cands)
        por_secao = collections.defaultdict(lambda: [0] * (4 + n))  # [lista, total, nulos, não registrados, v...]
        sem_secao = collections.defaultdict(lambda: [0] * (4 + n))
        desconhecidas = set()
        for r in ler(arquivos[a]):
            e = inteiro(r.get('ID_ESTADO') or r.get('ID_ENTIDAD'))
            if not 1 <= e <= 32: continue
            s = inteiro(r.get('SECCION'))
            m = inteiro(r.get('ID_MUNICIPIO'))
            if s and m and (e, s) not in mun_de: mun_de[(e, s)] = m
            if m and r.get('MUNICIPIO'): nomes_mun[f'{e:02d}{m:03d}'] = nome_mun(r['MUNICIPIO'])  # o nome mais recente vale
            v = por_secao[(e, s)] if s else sem_secao[e]
            for k, x in r.items():
                if k in col_c: v[4 + col_c[k]] += inteiro(x)
                elif k in NULOS: v[2] += inteiro(x)
                elif k in NREG: v[3] += inteiro(x)
                elif k in LISTA: v[0] += inteiro(x)
                elif k not in ('TOTAL_VOTOS', 'TOTAL_VOTOS_CALCULADOS') and a != 2024 and k.isupper() and k not in desconhecidas and any(ch.isalpha() for ch in k) and inteiro(x) and k not in {
                    'CIRCUNSCRIPCION', 'ID_ESTADO', 'ID_DISTRITO', 'ID_MUNICIPIO', 'SECCION', 'ID_CASILLA', 'TIPO_CASILLA', 'EXT_CONTIGUA', 'NUM_ACTA_IMPRESO', 'TIPO_ACTA'}:
                    desconhecidas.add(k)
            tot = inteiro(r.get('TOTAL_VOTOS') or r.get('TOTAL_VOTOS_CALCULADOS'))
            v[1] += tot or (sum(v[4:]) and 0)
        # total: o da ata; se a base não trouxer, soma
        for d in (por_secao, sem_secao):
            for v in d.values():
                if not v[1]: v[1] = sum(v[2:])
        if desconhecidas: print(f'  {a}: colunas não atribuídas {sorted(desconhecidas)}')
        estados = collections.defaultdict(lambda: [0] * (4 + n))
        municipios = collections.defaultdict(lambda: [0] * (4 + n))
        fora = 0
        for (e, s), v in por_secao.items():
            for i, x in enumerate(v): estados[e][i] += x
            m = mun_de.get((e, s))
            if m:
                for i, x in enumerate(v): municipios[f'{e:02d}{m:03d}'][i] += x
            if (e, s) not in na_malha: fora += v[1]
            secoes[e][a][s] = v
        for e, v in sem_secao.items():
            for i, x in enumerate(v): estados[e][i] += x
        nac = [sum(v[i] for v in estados.values()) for i in range(4 + n)]
        resumo[a] = nac
        out = {
            'ano': a, 'data': DATAS[a],
            'cands': [{'k': k, 'n': nm, 's': s, **({'cor': c} if c else {})} for k, nm, s, c, _ in cands],
            'nac': nac, 'estados': {f'{e:02d}': v for e, v in sorted(estados.items())},
            'mun': dict(sorted(municipios.items())),
            'nomes': {k: nomes_mun.get(k, k) for k in sorted(municipios)},
        }
        os.makedirs('public/data/mx/presidente', exist_ok=True)
        json.dump(out, open(f'public/data/mx/presidente/{a}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        val = sum(nac[4:])
        print(a, ' | '.join(f'{c[1].split()[-1]} {nac[4 + i]:,} ({100 * nac[4 + i] / val:.2f}%)' for i, c in enumerate(cands[:4])),
              f'| total {nac[1]:,} | fora da malha {100 * fora / nac[1]:.2f}% | {len(municipios)} municípios')
    os.makedirs('public/data/mx/secoes', exist_ok=True)
    for e, anos in secoes.items():
        ids = sorted({s for d in anos.values() for s in d})
        json.dump({'anos': sorted(anos), 'ids': ids, 'v': {str(a): [d.get(s) for s in ids] for a, d in sorted(anos.items())}},
                  open(f'public/data/mx/secoes/{e:02d}.json', 'w'), separators=(',', ':'))


if __name__ == '__main__':
    principal(*sys.argv[1:])
