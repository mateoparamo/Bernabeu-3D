"""Regenera la planta a partir del mismo XML de OSM que el barrio.

python3 herramientas/mapa/estadio.py madrid-vector-completo.osm
"""
import math
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

from proyeccion import S, project


def planta(xml):
    giro = math.asin(S)
    raiz = ET.parse(xml)
    via = raiz.find("way[@id='1507411898']")
    if via is None or via.find("tag[@k='leisure'][@v='stadium']") is None:
        raise ValueError("Falta el contorno del Bernabéu")
    refs = [nd.get("ref") for nd in via.findall("nd")]
    if len(refs) < 4 or refs[0] != refs[-1]:
        raise ValueError("Contorno abierto")
    ids = set(refs)
    puntos = {}
    for nodo in raiz.iter("node"):
        if nodo.get("id") in ids:
            x, z = project(float(nodo.get("lat")), float(nodo.get("lon")))
            puntos[nodo.get("id")] = f"[{x:.2f}, {z:.2f}]"
    coords = [puntos[n] for n in refs[:-1]]
    filas = [", ".join(coords[i:i + 5]) for i in range(0, len(coords), 5)]
    return ("// © Colaboradores de OpenStreetMap · ODbL 1.0 · https://www.openstreetmap.org/way/1507411898\n"
            "// Metros desde el centro del césped. Generado con herramientas/mapa/estadio.py.\n"
            f"export const giro = {giro:.12f};\n"
            "export const planta = [\n  " + ",\n  ".join(filas) + "\n];\n")


if __name__ == "__main__":
    (Path(__file__).resolve().parents[2] / "planta.js").write_text(planta(sys.argv[1]), encoding="utf-8")
