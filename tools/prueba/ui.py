"""Lee la pantalla del teléfono (uiautomator dump) y encuentra un texto: dónde tocarlo o si está.

Uso: python3 ui.py donde "Texto" ui.xml   → imprime «x y» del centro (sale con 1 si no está)
     python3 ui.py hay "Texto" ui.xml     → sale con 0 si está, 1 si no
     python3 ui.py empieza "Tu monito" ui.xml → imprime la etiqueta visible que empieza así (la del monito en pantalla)
     python3 ui.py campo 1 ui.xml        → imprime «x y» del primer campo de texto (2, el segundo…)
     python3 ui.py sinnombre - ui.xml     → imprime lo que se toca y el lector de pantalla no sabría decir qué es
     python3 ui.py contiene "Llevas" ui.xml → sale con 0 si algún texto lo contiene
Compara sin mayúsculas ni acentos y con el texto completo, o con la etiqueta de accesibilidad (content-desc). Solo
cuenta lo que se ve: lo que quedó fuera de la pantalla (otra página de un carrusel) mide cero.
"""
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET


def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode()
    return ' '.join(s.lower().split())


def find(text: str, path: str):
    """El centro del texto. Si hay varios, el que se puede tocar (un botón y no el título que dice lo mismo)."""
    want = norm(text)
    root = ET.parse(path).getroot()
    parent = {child: node for node in root.iter() for child in node}

    def tappable(node):
        while node is not None:
            if node.get('clickable') == 'true':
                return True
            node = parent.get(node)
        return False

    spots = []
    for node in root.iter('node'):
        if want in (norm(node.get('text')), norm(node.get('content-desc'))):
            x1, y1, x2, y2 = map(int, re.findall(r'\d+', node.get('bounds')))
            if x2 > x1 and y2 > y1:
                spots.append((not tappable(node), ((x1 + x2) // 2, (y1 + y2) // 2)))
    return min(spots, key=lambda s: s[0])[1] if spots else None


def starting(prefix: str, path: str):
    want = norm(prefix)
    for node in ET.parse(path).iter('node'):
        label = node.get('content-desc') or ''
        x1, y1, x2, y2 = map(int, re.findall(r'\d+', node.get('bounds')))
        if norm(label).startswith(want) and x2 > x1 and y2 > y1:
            return label
    return None


def field(n: int, path: str):
    fields = [node for node in ET.parse(path).iter('node') if node.get('class') == 'android.widget.EditText']
    if len(fields) < n:
        return None
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', fields[n - 1].get('bounds')))
    return (x1 + x2) // 2, (y1 + y2) // 2


def nameless(path: str):
    """Lo que se puede tocar y no tiene texto ni etiqueta, ni adentro."""
    out = []
    for node in ET.parse(path).iter('node'):
        x1, y1, x2, y2 = map(int, re.findall(r'\d+', node.get('bounds')))
        if node.get('clickable') == 'true' and x2 > x1 and y2 > y1 and not any(n.get('text') or n.get('content-desc') for n in node.iter('node')):
            out.append(f"{node.get('class')} {node.get('bounds')}")
    return out


if __name__ == '__main__':
    mode, text, path = sys.argv[1:4]
    if mode == 'sinnombre':
        print('\n'.join(nameless(path)))
        sys.exit(0)
    if mode == 'campo':
        spot = field(int(text), path)
        if spot:
            print(*spot)
        sys.exit(0 if spot else 1)
    if mode == 'contiene':
        # Si algún texto visible contiene esto (para revisar que algo NO salga).
        want = norm(text)
        found = any(want in norm(n.get('text')) for n in ET.parse(path).iter('node'))
        sys.exit(0 if found else 1)
    if mode == 'empieza':
        label = starting(text, path)
        print(label or '')
        sys.exit(0 if label else 1)
    spot = find(text, path)
    if mode == 'donde' and spot:
        print(*spot)
    sys.exit(0 if spot else 1)
