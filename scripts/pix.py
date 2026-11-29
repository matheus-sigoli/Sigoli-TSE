#!/usr/bin/env python3
"""
Sigoli.TSE — doação por PIX (ADR 0022): monta o "PIX copia e cola" (BR Code estático do Banco Central, padrão EMV,
sem valor: quem doa escolhe) e o QR Code em SVG.
Saída: src/lib/pix.ts (chave, recebedor e o código) e public/pix-qr.svg.
O QR sai com o segno (biblioteca Python pura): python3 -m pip install segno, ou PYTHONPATH apontando para um clone dele.
Uso: python3 scripts/pix.py
"""
import json, segno

CHAVE = '9a83b61a-429e-48b2-bf26-35fc7cce0113'  # chave PIX (telefone), pública no site
NOME = 'MATHEUS SIGOLI'    # até 25 caracteres, sem acento
CIDADE = 'OSASCO'          # até 15 caracteres, sem acento


def campo(id_, valor):
    return f'{id_}{len(valor):02d}{valor}'


def crc16(s):  # CRC16-CCITT-FALSE (polinômio 0x1021, início 0xFFFF), como pede o manual do BR Code
    crc = 0xFFFF
    for b in s.encode():
        crc ^= b << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if crc & 0x8000 else crc << 1
            crc &= 0xFFFF
    return f'{crc:04X}'


corpo = (campo('00', '01')
         + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', CHAVE))
         + campo('52', '0000') + campo('53', '986') + campo('58', 'BR')
         + campo('59', NOME) + campo('60', CIDADE)
         + campo('62', campo('05', '***'))
         + '6304')
codigo = corpo + crc16(corpo)

qr = segno.make(codigo, error='m', micro=False)
qr.save('public/pix-qr.svg', scale=1, border=2, dark='#000', light='#fff', xmldecl=False, svgns=True, nl=False)
svg = open("public/pix-qr.svg", encoding="utf8").read().replace("width=\"", "viewBox=\"0 0 {0} {0}\" shape-rendering=\"crispEdges\" width=\"".format(qr.symbol_size(scale=1, border=2)[0]), 1)
open("public/pix-qr.svg", "w", encoding="utf8").write(svg)
open('src/lib/pix.ts', 'w', encoding='utf8').write(
    '// Gerado por scripts/pix.py (ADR 0022). Não editar à mão.\n'
    f'export const PIX = {json.dumps({"chave": CHAVE, "chaveExibida": "(chave aleatória)", "nome": "Matheus Sigoli", "cidade": "Osasco", "codigo": codigo, "qr": "/pix-qr.svg"}, ensure_ascii=False, indent=2)} as const;\n')
print(codigo)
