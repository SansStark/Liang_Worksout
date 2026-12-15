import json
import sys
from collections import defaultdict
from math import hypot
from pathlib import Path

import osmium as osm

pbf = sys.argv[1]
# One direction per service. Include both segments of line 6.
selected = {
    2336456: "1号线",
    444083: "2号线",
    2341149: "3号线",
    9597502: "3号线空港支线",
    7677819: "4号线",
    7676337: "5号线",
    2768660: "6号线",
    19293566: "6号线",
    3474487: "6号线国博支线",
    7662492: "环线",
    14004562: "9号线",
    7913721: "10号线",
    17259487: "15号线",
    15749312: "18号线",
    10176833: "江跳线",
    17135614: "璧铜线",
}
routes = {}
for r in osm.FileProcessor(pbf, osm.osm.RELATION):
    if r.id in selected:
        routes[r.id] = (dict(r.tags), [(m.type, m.ref, m.role) for m in r.members])
nodes = {}
ways = {}
refs = {
    ref for tags, members in routes.values() for typ, ref, role in members if typ == "w"
}
stops = {
    ref for tags, members in routes.values() for typ, ref, role in members if typ == "n"
}
for obj in (
    osm.FileProcessor(pbf, osm.osm.NODE | osm.osm.WAY)
    .with_locations()
    .with_filter(
        osm.filter.TagFilter(
            ("railway", "station"),
            ("railway", "stop"),
            ("railway", "subway_entrance"),
            ("railway", "platform"),
            ("railway", "monorail"),
            ("railway", "subway"),
            ("railway", "light_rail"),
            ("public_transport", "stop_position"),
            ("public_transport", "platform"),
            ("building", "train_station"),
            ("tunnel", "yes"),
            ("tunnel", "building_passage"),
            ("indoor", "corridor"),
            ("railway", "rail"),
        )
    )
):
    if obj.is_node():
        nodes[obj.id] = (dict(obj.tags), [obj.location.lon, obj.location.lat])
    elif (
        obj.id in refs
        or obj.tags.get("railway") in ("platform", "station")
        or obj.tags.get("building") == "train_station"
        or obj.tags.get("public_transport") == "platform"
        or obj.tags.get("highway")
        in ("footway", "steps", "pedestrian", "corridor", "path")
    ):
        ways[obj.id] = (dict(obj.tags), [[n.lon, n.lat] for n in obj.nodes])


if stops - nodes.keys() or refs - ways.keys():
    raise ValueError("Incomplete route members in Chongqing extract")


def feature(geometry_type, coords, **properties):
    return dict(
        type="Feature",
        geometry=dict(type=geometry_type, coordinates=coords),
        properties=properties,
    )


def distance(a, b):
    return hypot((a[0] - b[0]) * 97000, (a[1] - b[1]) * 111000)


stations = defaultdict(dict)
lines = defaultdict(list)
colors = {}
for rid, name in selected.items():
    tags, members = routes[rid]
    colors[name] = tags.get("colour", "#007A87")
    parts = []
    for typ, ref, role in members:
        if typ == "n" and role == "stop":
            meta, point = nodes[ref]
            stations[meta["name"]][name] = point
        if typ == "w" and not role:
            coords = ways[ref][1]
            if parts and parts[-1][-1] == coords[-1]:
                coords = coords[::-1]
            if parts and parts[-1][-1] == coords[0]:
                parts[-1].extend(coords[1:])
            else:
                parts.append(coords[:])

    lines[name].extend(parts)

network, entrances, structures = [], [], []
for name, parts in lines.items():
    network.append(
        feature(
            "MultiLineString",
            parts,
            name=name,
            color=colors[name],
            osm_relation=[rid for rid, label in selected.items() if label == name],
        )
    )
points = []
for station, services in stations.items():
    coords = list(services.values())
    center = [round(sum(axis) / len(coords), 7) for axis in zip(*coords)]
    points.extend(coords)
    network.append(
        feature(
            "Point",
            center,
            name=station,
            color=colors[next(iter(services))],
            transfer=len({s.split("号线")[0] for s in services}) > 1,
        )
    )


def nearby(point, radius):
    return any(distance(point, p) < radius for p in points)


access = set()
for nid, (meta, point) in nodes.items():
    if meta.get("railway") == "subway_entrance" and nearby(point, 550):
        entrances.append(feature("Point", point, ref=meta.get("ref", ""), osm_node=nid))
        access.add(tuple(point))

passages = {}
for wid, (meta, coords) in ways.items():
    if len(coords) < 2 or not nearby(coords[0], 450):
        continue
    closed = coords[0] == coords[-1] and len(coords) >= 4
    if meta.get("railway") == "platform" or meta.get("public_transport") == "platform":
        if (
            not nearby(coords[0], 180)
            or meta.get("bus") == "yes"
            or meta.get("train") == "yes"
        ):
            continue
        kind = "platform"
    elif closed and (
        meta.get("building") == "train_station" or meta.get("railway") == "station"
    ):
        if not nearby(coords[0], 180) or meta.get("train") == "yes":
            continue
        kind = "station"
    elif meta.get("highway") and meta.get("tunnel") == "yes":
        passages[wid] = coords
        continue
    else:
        continue
    structures.append(
        feature(
            "Polygon" if closed else "LineString",
            [coords] if closed else coords,
            kind=kind,
            osm_way=wid,
        )
    )
    access.update(map(tuple, coords))

# Only keep tunnels connected to station features.
while passages:
    connected = [
        wid for wid, path in passages.items() if not access.isdisjoint(map(tuple, path))
    ]
    if not connected:
        break
    for wid in connected:
        coords = passages.pop(wid)
        access.update(map(tuple, coords))
        structures.append(feature("LineString", coords, kind="passage", osm_way=wid))

for filename, features in [
    ("chongqing-subway", network),
    ("entrances", entrances),
    ("structures", structures),
]:
    print(filename, len(features))
    Path(__file__).with_name(filename + ".geojson").write_text(
        json.dumps(
            dict(type="FeatureCollection", features=features),
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
