"""Colômbia: nomes com acento (copiado de montar.py, para os outros scripts)."""
# acentos que a fonte (em maiúsculas sem acento) perde, nos nomes e sobrenomes que aparecem
ACENTO = {w.lower().translate(str.maketrans('áéíóúñ', 'aeioun')): w for w in '''Iván Óscar Andrés César Germán Martín Jesús José María Lucía Martha
 López Gómez Pérez Rodríguez Sanín Márquez Peñalosa Martínez Hernández Gutiérrez Vélez Calderón Ramírez Sánchez Díaz Juliao Pernía
 Belisario Echeverri Mejía Córdoba Ángel Álvaro Noemí Espíritu Obregón Peña Rincón Gonzalez Garzón Maza Márquez Muñoz Núñez Ordóñez
 Pinilla Rojas Valderrama Durán Bermúdez Zuluaga Rubén Ramón Héctor Víctor Nicolás Tomás Joaquín Agustín Sebastián Ingrid Uribe
 Cuéllar Ríos Galán Pardo Avendaño Ibáñez Ñustes Simón Darío Efraín Fabián Julián'''.split()}
ACENTO['gonzalez'] = 'González'
ACENTO['leon'] = 'León'
def bonito(s):
    out = []
    for w in s.split():
        lw = w.lower()
        if lw in ('de', 'del', 'la', 'las', 'los', 'y'):
            out.append(lw); continue
        out.append(ACENTO.get(lw, lw.capitalize()))
    r = ' '.join(out)
    return r[0].upper() + r[1:] if r else r


# palavras dos nomes de partido (ADR 0078)
for _w in '''Democrático Democrática Unión Político Política Cívica Cívico Indígena Indígenas Opción Integración Salvación Patriótica
 Común Bogotá Ética Alternativo Alianza Inclusión Renovación Participación Acción Cristiana Fundación Asociación Educación
 Nación Región Afrocolombianos Autónomo Autónoma Ecológico Ecológica Público Pública Económico Social Liberación Reconstrucción
 Concentración Popular Comunitario Unidad Coalición Revolución Constitución Organización Tradición Generación Integración'''.split():
    ACENTO[_w.lower().translate(str.maketrans('áéíóúñ', 'aeioun'))] = _w
