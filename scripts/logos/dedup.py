"""Logos iguais (ADR 0081): quando dois arquivos de public/logos/<código>/ têm a mesma imagem (a coligação Brasil Pronto Pra
Mais usa a logo do PT, por exemplo), fica um só e o manifesto aponta as duas chaves para ele. Fica o nome sem «auto-» e,
entre esses, o mais curto (normalmente o do partido). Usado pelo importador da pasta e pelas logos automáticas."""
import hashlib, os


def deduplicar(dest, man, origem=None):
    """dest: public/logos; man: {código: {chave: [[de, até, arquivo, ...], ...]}}, alterado no lugar"""
    total = 0
    for cod in sorted(man):
        pasta = os.path.join(dest, cod)
        if not os.path.isdir(pasta):
            continue
        grupos = {}
        for arq in sorted(os.listdir(pasta)):
            if arq.endswith('.webp'):
                grupos.setdefault(hashlib.sha1(open(os.path.join(pasta, arq), 'rb').read()).hexdigest(), []).append(arq)
        troca = {}
        for arqs in grupos.values():
            if len(arqs) < 2:
                continue
            fica = min(arqs, key=lambda x: (x.startswith('auto-'), len(x), x))
            for x in arqs:
                if x != fica:
                    troca[x] = fica
                    os.remove(os.path.join(pasta, x))
                    if origem is not None:
                        origem.pop(f'{cod}/{x}', None)
        for k, ls in man[cod].items():
            vistos, novas = set(), []
            for e in ls:
                e[2] = troca.get(e[2], e[2])
                if tuple(e[:3]) not in vistos:
                    vistos.add(tuple(e[:3]))
                    novas.append(e)
            man[cod][k] = novas
        if troca:
            print(cod, len(troca), 'cópias trocadas pelo arquivo igual')
        total += len(troca)
    return total
