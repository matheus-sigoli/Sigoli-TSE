#!/usr/bin/env python3
"""
Israel: data/israel/listas.json revisado a partir de data/israel/listas-auto.json (OCR dos anexos dos memorandos) +
correções lidas nas páginas digitalizadas + nomes usuais das listas maiores (chave k = mesma cor entre eleições).
Uso: python3 scripts/israel/listas-revisar.py
"""
import json, re
auto = json.load(open('data/israel/listas-auto.json', encoding='utf8'))
# nome oficial (hebraico) lido nas páginas quando o OCR falhou
FIX = {
 '16': {'קך': 'אזרח ומדינה', 'קץ': 'ל.ה.ב.ה', 'ל': 'האיחוד הלאומי ישראל ביתנו-מולדת-תקומה', 'עם': 'הרשימה הערבית המאוחדת',
        'ו': 'חד"ש-תע"ל', 'מרצ': 'מרצ - הבחירה הדמוקרטית - שחר', 'ד': 'בל"ד (ברית לאומית דמוקרטית)'},
 '17': {'זך': 'גיל - גימלאי ישראל לכנסת', 'ו': 'חד"ש - החזית הדמוקרטית לשלום ולשוויון', 'ק': 'דע"ם - מפלגת פועלים', 'פז': 'לב', 'ף': 'לידר',
        'מרצ': 'מרצ - ישראל חברתית דמוקרטית', 'ד': 'בל"ד', 'עם': 'הרשימה הערבית המאוחדת - התנועה הערבית להתחדשות'},
 '18': {'כן': 'קדימה - עם ציפי לבני לראשות הממשלה', 'עם': 'הרשימה הערבית המאוחדת - התנועה הערבית להתחדשות', 'רק': 'הירוקים - למען ישראל ירוקה',
        'אר': 'מפלגת "אור" בראשות ירון ידען', 'ו': 'חד"ש', 'ד': 'בל"ד', 'מרצ': 'התנועה החדשה מרצ'},
 '19': {'מרץ': 'מרצ - השמאל של ישראל', 'ו': 'חד"ש', 'כן': 'קדימה בראשות שאול מופז', 'ד': 'בל"ד'},
 '22': {'מחל': 'הליכוד בהנהגת בנימין נתניהו לראשות הממשלה', 'ודעם': 'הרשימה המשותפת חד"ש, רע"ם, תע"ל, בל"ד', 'יק': 'מפלגת הגוש התנ"כי', 'ל': 'ישראל ביתנו בראשות אביגדור ליברמן'},
 '23': {'נץ': 'עוצמה יהודית בראשות איתמר בן גביר', 'נ': 'קול הנשים', 'כן': 'אני ואתה - מפלגת העם הישראלית', 'ינ': 'איחוד הברית והשותפות',
        'נז': 'הכח להשפיע למען הציבור לחיות בכבוד', 'נק': 'מתקדמת (בשיתוף עם תנועת הדרור העברי)', 'ני': 'קמ"ה - קידום מעמד הפרט'},
 '24': {'כך': 'אני ואתה - מפלגת העם הישראלית', 'י': 'המפץ החברתי - גימלאים', 'רף': 'מפלגת עם שלם - בראשות הרב חיים אמסלם', 'קך': 'סדר חדש לשינוי שיטת הבחירות והממשל בישראל', 'צף': 'חץ'},
 '25': {'ג': 'יהדות התורה והשבת אגודת ישראל - דגל התורה', 'ד': 'בל"ד', 'ט': 'הציונות הדתית בראשות בצלאל סמוטריץ\' ועוצמה יהודית בראשות איתמר בן גביר'},
 '20': {'כ': 'כולנו בראשות משה כחלון', 'נץ': 'פרח - שפע ברכה, חיים ושלום - נץ המהפך בחינוך, דיור ושלום אמת', 'ל': 'ישראל ביתנו בראשות אביגדור ליברמן'},
 '21': {'ל': 'ישראל ביתנו', 'קן': 'מהתחלה', 'ןנ': 'מנהיגות חברתית'},
}
# nome usual e chave (cor) das listas maiores, por eleição
C = {'likud': ('Likud', '#1d4f9c'), 'avoda': ('Trabalhista', '#d62a32'), 'kadima': ('Kadima', '#2c8ac9'), 'shas': ('Shas', '#151515'),
     'utj': ('Judaísmo Unido da Torá', '#555555'), 'ybeit': ('Yisrael Beiteinu', '#2b3990'), 'meretz': ('Meretz', '#2e9b48'),
     'hadash': ('Hadash', '#c4161c'), 'hadashtaal': ('Hadash–Ta\'al', '#c4161c'), 'balad': ('Balad', '#7b1a4a'), 'raam': ('Ra\'am (Lista Árabe Unida)', '#0f7f6f'),
     'joint': ('Lista Conjunta', '#1a9e78'), 'yeshatid': ('Yesh Atid', '#4bb5e8'), 'bluewhite': ('Azul e Branco', '#69a7d6'),
     'jhome': ('Lar Judaico', '#8db600'), 'natunion': ('União Nacional', '#556b2f'), 'mafdal': ('Mafdal (NRP)', '#7da832'),
     'shinui': ('Shinui', '#f6a01a'), 'kulanu': ('Kulanu', '#00a3e0'), 'gil': ('Gil (aposentados)', '#a5682a'),
     'yamina': ('Yamina', '#5e8c31'), 'rzion': ('Sionismo Religioso', '#9a7b1a'), 'newhope': ('Nova Esperança', '#1b6fa8'),
     'statecamp': ('Unidade Nacional', '#2f6db5'), 'hatnua': ('Hatnua', '#5a2d82'), 'otzma': ('Otzma Yehudit', '#e0a100'),
     'zehut': ('Zehut', '#f7d000'), 'newright': ('Nova Direita', '#7ac143'), 'gesher': ('Gesher', '#8a5bab'), 'yachad': ('Yachad', '#6b4226'),
     'aleyarok': ('Ale Yarok', '#3fae49'), 'amehad': ('Am Ehad', '#e07b39'), 'ybaaliyah': ('Yisrael BaAliyah', '#5d8bd1'),
     'herut': ('Herut', '#3f3f8f'), 'greens': ('Os Verdes', '#5db75d'), 'greenmov': ('Movimento Verde–Meimad', '#80bf40'),
     'otzmal': ('Otzma LeYisrael', '#c98b00'), 'amshalem': ('Am Shalem', '#8b6d5c'), 'tafnit': ('Tafnit', '#999966'),
     'herutmarzel': ('Frente Nacional Judaica', '#7a5c00'), 'zionunion': ('União Sionista', '#d62a32'), 'labormeretz': ('Trabalhista–Gesher–Meretz', '#d62a32'),
     'demcamp': ('Campo Democrático', '#2e9b48'), 'laborgesher': ('Trabalhista–Gesher', '#d62a32'), 'uralb': ('Ra\'am–Balad', '#0f7f6f'),
     'neweconomic': ('Nova Econômica', '#6f6f6f'), 'aretzhadasha': ('Eretz Hadasha', '#999999'), 'koachlehashpia': ('Koach Lehashpia', '#999999'),
     'zomet': ('Tzomet', '#996633'), 'rapha': ('Rapha', '#999999'), 'jewheart': ('Lev Yehudi', '#999999'), 'freeecon': ('Liberdade Econômica', '#999999'),
     'burningyouth': ('Jovens em Chamas', '#999999'), 'progalliance': ('Aliança Nacional Progressista', '#999999')}
M = {
 '16': {'מחל': 'likud', 'אמת': 'avoda', 'יש': 'shinui', 'שס': 'shas', 'ל': 'natunion', 'מרצ': 'meretz', 'ג': 'utj', 'ב': 'mafdal', 'ו': 'hadashtaal',
        'ם': 'amehad', 'ד': 'balad', 'כן': 'ybaaliyah', 'עם': 'raam', 'קנ': 'aleyarok', 'נץ': 'herut', 'צף': 'progalliance', 'רק': 'greens'},
 '17': {'כן': 'kadima', 'אמת': 'avoda', 'שס': 'shas', 'מחל': 'likud', 'ל': 'ybeit', 'טב': 'natunion', 'זך': 'gil', 'ג': 'utj', 'מרצ': 'meretz',
        'עם': 'raam', 'ו': 'hadash', 'ד': 'balad', 'רק': 'greens', 'קנ': 'aleyarok', 'כ': 'herutmarzel', 'פ': 'tafnit'},
 '18': {'כן': 'kadima', 'מחל': 'likud', 'ל': 'ybeit', 'אמת': 'avoda', 'שס': 'shas', 'ג': 'utj', 'עם': 'raam', 'ט': 'natunion', 'ו': 'hadash',
        'מרצ': 'meretz', 'ב': 'jhome', 'ד': 'balad', 'ה': 'greenmov', 'זך': 'gil', 'קנ': 'aleyarok', 'רק': 'greens'},
 '19': {'מחל': 'likud', 'פה': 'yeshatid', 'אמת': 'avoda', 'שס': 'shas', 'טב': 'jhome', 'ג': 'utj', 'צפ': 'hatnua', 'מרץ': 'meretz', 'עם': 'raam',
        'ו': 'hadash', 'ד': 'balad', 'כן': 'kadima', 'נץ': 'otzmal', 'ץ': 'amshalem', 'קנ': 'aleyarok', 'פז': 'koachlehashpia', 'ז': 'aretzhadasha'},
 '20': {'מחל': 'likud', 'אמת': 'zionunion', 'ודעם': 'joint', 'פה': 'yeshatid', 'כ': 'kulanu', 'טב': 'jhome', 'שס': 'shas', 'ל': 'ybeit', 'ג': 'utj',
        'מרצ': 'meretz', 'קץ': 'yachad', 'קנ': 'aleyarok'},
 '21': {'מחל': 'likud', 'פה': 'bluewhite', 'שס': 'shas', 'ג': 'utj', 'ום': 'hadashtaal', 'אמת': 'avoda', 'ל': 'ybeit', 'טב': 'jhome', 'מרצ': 'meretz',
        'כ': 'kulanu', 'דעם': 'uralb', 'נ': 'newright', 'ז': 'zehut', 'נר': 'gesher'},
 '22': {'פה': 'bluewhite', 'מחל': 'likud', 'ודעם': 'joint', 'שס': 'shas', 'ל': 'ybeit', 'ג': 'utj', 'טב': 'yamina', 'אמת': 'laborgesher', 'מרצ': 'demcamp',
        'כף': 'otzma', 'זץ': 'zomet'},
 '23': {'מחל': 'likud', 'פה': 'bluewhite', 'ודעם': 'joint', 'שס': 'shas', 'ג': 'utj', 'אמת': 'labormeretz', 'ל': 'ybeit', 'טב': 'yamina', 'נץ': 'otzma'},
 '24': {'מחל': 'likud', 'פה': 'yeshatid', 'שס': 'shas', 'כן': 'bluewhite', 'ב': 'yamina', 'אמת': 'avoda', 'ג': 'utj', 'ל': 'ybeit', 'ט': 'rzion',
        'ודעם': 'joint', 'ת': 'newhope', 'מרצ': 'meretz', 'עם': 'raam', 'יז': 'neweconomic', 'ר': 'rapha'},
 '25': {'מחל': 'likud', 'פה': 'yeshatid', 'ט': 'rzion', 'כן': 'statecamp', 'שס': 'shas', 'ג': 'utj', 'ל': 'ybeit', 'עם': 'raam', 'ום': 'hadashtaal',
        'אמת': 'avoda', 'מרצ': 'meretz', 'ד': 'balad', 'ב': 'jhome', 'אצ': 'freeecon', 'יז': 'neweconomic', 'צ': 'burningyouth'},
}
NOME = {('19', 'מחל'): 'Likud–Yisrael Beiteinu', ('17', 'טב'): 'União Nacional–Mafdal', ('16', 'אמת'): 'Trabalhista–Meimad',
        ('17', 'אמת'): 'Trabalhista–Meimad', ('21', 'טב'): 'União dos Partidos de Direita', ('18', 'עם'): "Ra'am–Ta'al", ('17', 'עם'): "Ra'am–Ta'al"}
out = {}
for k, r in auto.items():
    o = {}
    for L, x in r.items():
        heb = FIX.get(k, {}).get(L) or x['n']
        if not heb: raise SystemExit(f'{k} {L}: sem nome')
        heb = re.sub(r'\s+', ' ', heb).strip()
        if L in M.get(k, {}):
            key = M[k][L]; nome, cor = C[key]; nome = NOME.get((k, L), nome)
            o[L] = {'k': key, 'n': nome, 'heb': heb, 'cor': cor}
        else:
            o[L] = {'k': 'l-' + L, 'n': heb, 'heb': heb}
    out[k] = o
json.dump(out, open('data/israel/listas.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in out.items()})
