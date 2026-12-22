"""Sistema de referencia común al estadio y a los edificios de su entorno."""
from math import cos, radians

# Centro de los 12 nodos del césped w1446479375. Dirección media de sus
# bandas largas, en los mismos metros locales de Web Mercator que osm.py.
LAT, LON = 40.453056275, -3.688350408333
S, C = .07343881391468504, .9972997245616807


def project(lat, lon):
    north = radians(lat - LAT) * 6378137
    east = radians(lon - LON) * 6378137 * cos(radians(LAT))
    return (-east * S - north * C, -east * C + north * S)
