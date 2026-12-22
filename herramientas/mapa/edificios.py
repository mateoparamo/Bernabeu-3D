"""Importa edificios del recorte de OpenStreetMap a zona.json (ODbL).

Requiere Python 3 con GDAL/OGR y GEOS. Ejemplo desde la raíz del proyecto:
  /usr/bin/python3 herramientas/mapa/edificios.py madrid.osm
Fuente XML del 22-12-2026 (sin peticiones de red en el visor):
https://www.openstreetmap.org/api/0.6/map?bbox=-3.69785,40.44584,-3.67885,40.46028

Se conserva la lista de árboles simulados de zona.json, salvo los situados
en las nuevas huellas. No se exportan datos personales ni metadatos de edición.
Formato de cada entrada de «e»: anillo, patios, niveles, iglesia, superficie,
centro y metadatos. «source» indica si el XML proporciona la altura (height),
las plantas (levels), ambas (both), si se aplicó una proporción entre las
partes (scaled) o si se obtuvo una estimación de la manzana (estimated).
"""
import argparse
from collections import Counter, defaultdict
import json
from math import hypot, log
from pathlib import Path
from statistics import median
import xml.etree.ElementTree as ET

from osgeo import ogr
from proyeccion import project

ogr.UseExceptions()
LIMIT = 750


def polygon(loops):
    return ogr.CreateGeometryFromJson(json.dumps(dict(type='Polygon', coordinates=loops)))


def polygons(g):
    if g.IsEmpty() or g.GetDimension() < 2:
        return
    if g.GetGeometryName() == 'POLYGON':
        if g.GetArea() >= 1:
            yield g
    else:
        for i in range(g.GetGeometryCount()):
            yield from polygons(g.GetGeometryRef(i).Clone())


def ring(members):
    """Un anillo exterior puede estar dividido en varias vías OSM."""
    result = list(members[0])
    rest = members[1:]
    while rest:
        for i, line in enumerate(rest):
            if line[-1] == result[-1]:
                line = line[::-1]
            if line[0] == result[-1]:
                result.extend(line[1:])
                rest.pop(i)
                break
        else:
            raise ValueError('Anillo no conectado')
    if result[0] != result[-1]:
        raise ValueError('Contorno abierto')
    return result


def read(root, ways):
    a = LIMIT
    box = polygon([[(-a, -a), (a, -a), (a, a), (-a, a), (-a, -a)]])
    for item in root:
        if item.tag not in ('way', 'relation'):
            continue
        tags = {t.get('k'): t.get('v') for t in item.findall('tag')}
        use = tags.get('building:part') or tags.get('building')
        if use in (None, 'roof', 'stadium', 'no') or int(tags.get('layer', 0)) < 0:
            continue
        key = item.get('id')
        if item.tag == 'relation':
            members = item.findall('member')
            if not all(m.get('ref') in ways for m in members):
                # Tres relaciones fuera de la zona de 1.500 m están incompletas.
                continue
            outer = ring([ways[m.get('ref')] for m in members if m.get('role') == 'outer'])
            holes = [ways[m.get('ref')] for m in members if m.get('role') == 'inner']
            shape = polygon([outer, *holes])
        else:
            shape = polygon([ring([ways[key]])])
        if not shape.IsValid():
            shape = shape.MakeValid()
        if shape.Intersects(box):
            yield item.tag[0] + key, tags, shape.Intersection(box)


def cells(shape):
    x, X, z, Z = shape.GetEnvelope()
    for a in range(int(x // 40), int(X // 40) + 1):
        for b in range(int(z // 40), int(Z // 40) + 1):
            yield a, b


def classify(use):
    if use in ('apartments', 'residential', 'terrace', 'house', 'semidetached_house'):
        return 'vivienda'
    if use in ('office', 'commercial', 'hotel'):
        return 'oficina'
    return use


def outlines(root, ways):
    """Las partes con niveles sustituyen a la envolvente 2D donde se solapan."""
    data = list(read(root, ways))
    parents = defaultdict(list)
    for key, tags, g in data:
        if 'building' in tags:
            for cell in cells(g):
                parents[cell].append((key, tags, g))
    owners, top = {}, defaultdict(int)
    for key, tags, g in data:
        if 'building:part' not in tags:
            continue
        seen = set()
        for cell in cells(g):
            for parent, attrs, body in parents[cell]:
                if parent in seen:
                    continue
                seen.add(parent)
                if body.Intersects(g) and not body.Touches(g) and body.Intersection(g).GetArea() > .5 * g.GetArea():
                    owners[key] = (parent, attrs)
                    top[parent] = max(top[parent], int(tags.get('building:levels', 0)))
                    break
            if key in owners:
                break

    def priority(item):
        _, tags, g = item
        # Primero las partes más altas. En huellas solapadas se conserva el
        # volumen pequeño para no taparlo con el bloque que lo rodea.
        return ('building:part' not in tags, -float(tags.get('height', 0)),
                -int(tags.get('building:levels', 0)), g.GetArea())

    occupied = defaultdict(list)
    for key, tags, shape in sorted(data, key=priority):
        seen = set()
        for cell in cells(shape):
            for other in occupied[cell]:
                if id(other) in seen:
                    continue
                seen.add(id(other))
                if shape.Intersects(other) and not shape.Touches(other):
                    shape = shape.Difference(other)
        if shape.IsEmpty():
            continue
        parent, attrs = owners.get(key, (None, {}))
        info = {'osm': key}
        if parent:
            info['parent'] = parent
        for tag, field in [('building', 'use'), ('building:material', 'material'),
                           ('building:colour', 'colour'), ('roof:colour', 'roof')]:
            value = tags.get(tag, attrs.get(tag))
            if value and value != 'yes':
                info[field] = value
        if tags.get('man_made') == 'tower':
            info['use'] = 'tower'
        levels = int(tags.get('building:levels', 0))
        if 'height' in tags:
            info['height'] = float(tags['height'])
            info['source'] = 'both' if levels else 'height'
            levels = levels or max(1, round(1 + (info['height'] - 4.2) / 3.05))
        elif levels:
            info['source'] = 'levels'
            # Ejemplo: BBVA. La cota está en el edificio y los pisos en cada
            # parte. Las partes bajas se interpolan respecto a la más alta.
            if 'height' in attrs:
                info['height'] = round(float(attrs['height']) * levels / top[parent], 2)
                info['source'] = 'scaled'
        else:
            info['source'] = 'estimated'
        for part in polygons(shape):
            for cell in cells(part):
                occupied[cell].append(part)
            yield part, levels, info


def export_loop(line, outer):
    points = []
    for x, z in line.GetPoints()[:-1]:
        p = [round(x, 2), round(z, 2)]
        if not points or p != points[-1]:
            points.append(p)
    if points[0] == points[-1]:
        points.pop()
    area = sum(x * b - z * a for (x, z), (a, b) in zip(points, points[1:] + points[:1]))
    return points if (area < 0) == outer else list(reversed(points))


def habana(ways):
    """Sentidos del paseo de La Habana y glorieta de los Sagrados Corazones."""
    def path(ids):
        points = []
        for key in ids:
            line = ways[str(abs(key))]
            if key < 0:
                line = line[::-1]
            if points and points[-1] != line[0]:
                raise ValueError(f'Tramo desconectado: {key}')
            points.extend(line[1:] if points else line)
        return [[round(x, 2), round(z, 2)] for x, z in points]

    north = [11105757, 1330232690, 1330232689, 423507432]
    south = [1032962169, 1032962168]
    return [
        path([-k for k in north[::-1]] + [11105762, 261560484, 1052240657, 311203091,
                                           44335671, 11340552] + [-k for k in south[::-1]]),
        path(south + [11340533, 131504893, 1052240656, 1052240655, 58692956, 1052240658,
                      11105765] + north)
    ]


def build(source, trees):
    root = ET.parse(source).getroot()
    points = {p.get('id'): project(float(p.get('lat')), float(p.get('lon')))
              for p in root.findall('node')}
    ways = {w.get('id'): [points[n.get('ref')] for n in w.findall('nd')]
            for w in root.findall('way')}
    entries = []
    blocks = defaultdict(list)
    for g, floors, info in outlines(root, ways):
        # Conservar también los nodos de medianeras para compartir aristas.
        loops = [export_loop(g.GetGeometryRef(i), i == 0) for i in range(g.GetGeometryCount())]
        p, *holes = [q for q in loops if len(q) >= 3]
        center = g.Centroid()
        pos = [round(center.GetX(), 1), round(center.GetY(), 1)]
        entries.append([p, holes, floors, int(info.get('use') == 'church'), round(g.GetArea()), pos, info])
        for cell in cells(g):
            blocks[cell].append(g)
    # Solo se usan vecinos con datos, nunca otras estimaciones. Se favorecen
    # huellas de uso y tamaño similares. La fuente queda indicada por edificio.
    known = [(x, z, area, floors, classify(meta.get('use'))) for _, _, floors, _, area, (x, z), meta
             in entries if floors and 'parent' not in meta and area >= 25]
    for e in entries:
        if e[2]:
            continue
        x, z = e[5]
        use = classify(e[6].get('use'))
        if use == 'train_station':
            # Los dos accesos de Cercanías carecen de cota en este recorte.
            # Un nivel a pie de calle evita heredar las torres de oficinas.
            e[2] = 1
            continue

        def distance(neighbor):
            a, b, area, _, kind = neighbor
            return hypot(a - x, b - z) + abs(log(e[4] / area)) * 105 + (150 if use and kind != use else 0)

        nearby = sorted(known, key=distance)[:5]
        e[2] = median([f for _, _, _, f, _ in nearby])

    def free(point):
        x, z = point
        tree = ogr.CreateGeometryFromWkt(f'POINT({x} {z})')
        return all(g.Distance(tree) > .5 for g in blocks[x // 40, z // 40])

    entries.sort(key=lambda e: e[5])
    return {'e': entries, 't': list(filter(free, trees)), 'habana': habana(ways)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, default=Path('zona.json'))
    parser.add_argument('--trees', type=Path, help='Lista arboles.json generada por osm2.py')
    args = parser.parse_args()
    trees = json.loads(args.trees.read_text()) if args.trees else json.loads(Path('zona.json').read_text())['t']
    zone = build(args.source, trees)
    args.output.write_text(json.dumps(zone, separators=(',', ':')) + '\n')
    print(len(zone['e']), 'volúmenes,', len(zone['t']), 'árboles')
    print(Counter(e[6]['source'] for e in zone['e']))
