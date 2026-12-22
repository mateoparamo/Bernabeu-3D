"""Mobiliario y transporte en superficie desde el recorte de edificios.py."""
import json
from math import hypot, atan2
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

from proyeccion import project


def importar(archivo):
    raiz = ET.parse(archivo)
    xy = {n.get('id'): project(float(n.get('lat')), float(n.get('lon'))) for n in raiz.findall('node')}
    puntos = {'arboles': [], 'bancos': [], 'farolas': [], 'paradas': [], 'metro': []}
    hileras, calles = [], []
    for via in raiz.findall('way'):
        t = {q.get('k'): q.get('v') for q in via.findall('tag')}
        linea = [xy.get(n.get('ref')) for n in via.findall('nd')]
        if t.get('natural') == 'tree_row' and all(linea):
            hileras.append([[round(x, 2), round(z, 2)] for x, z in linea])
        if t.get('highway') in ('trunk', 'primary', 'secondary', 'tertiary', 'residential'):
            calles.extend((a, b) for a, b in zip(linea, linea[1:]) if a and b and a != b)

    def frente(x, z):
        # Orientación aproximada mirando al eje de la calzada más cercana.
        def segmento(a, b):
            dx, dz = b[0] - a[0], b[1] - a[1]
            f = min(1., max(0., ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
            return a[0] + f * dx - x, a[1] + f * dz - z
        return round(atan2(*min((segmento(a, b) for a, b in calles), key=lambda p: hypot(*p))), 4)

    for n in raiz.findall('node'):
        x, z = xy[n.get('id')]
        if max(abs(x), abs(z)) > 600:
            continue
        p = [round(x, 2), round(z, 2)]
        t = {q.get('k'): q.get('v') for q in n.findall('tag')}
        if t.get('natural') == 'tree':
            puntos['arboles'].append(p)
        elif t.get('highway') == 'street_lamp':
            puntos['farolas'].append(p)
        elif t.get('amenity') == 'bench' and t.get('indoor') != 'yes':
            puntos['bancos'].append(p + [frente(x, z)])
        elif hypot(x, z) <= 250:
            if t.get('highway') == 'bus_stop':
                puntos['paradas'].append(p + [frente(x, z), t.get('ref', ''), t.get('name', ''),
                    t.get('shelter') == 'yes', t.get('bench') == 'yes', t.get('tactile_paving') == 'yes'])
            if t.get('railway') == 'subway_entrance':
                puntos['metro'].append(p + [frente(x, z), t.get('name', '')])
    return dict(**puntos, hileras=hileras)


if __name__ == '__main__':
    datos = importar(sys.argv[1])
    ruta = Path(__file__).resolve().parents[2] / 'calle-osm.js'
    texto = '// © Colaboradores de OpenStreetMap · ODbL 1.0 · Generado con herramientas/mapa/calle.py\n'
    for k, valores in datos.items():
        lineas = [json.dumps(v, ensure_ascii=False) for v in valores]
        texto += 'export const ' + k + ' = [\n  ' + ',\n  '.join(lineas) + '\n];\n'
        print(k, len(valores))
    ruta.write_text(texto, encoding='utf-8')
