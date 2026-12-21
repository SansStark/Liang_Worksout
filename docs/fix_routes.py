"""按本地开始时间复核轨迹长直线，仅更新网页展示断点。"""

import argparse
import json
import math
import sys
import webbrowser
from datetime import datetime
from pathlib import Path
from statistics import median
from tempfile import NamedTemporaryFile

import polyline

ROOT = Path(__file__).resolve().parents[1]


def parse_start(value):
    """按用户输入的精度匹配本地日期、分钟或秒。"""
    value = (
        value.strip()
        .replace(".", "-")
        .replace("/", "-")
        .replace("：", ":")
        .replace("T", " ")
    )
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(value, fmt).strftime(fmt)
        except ValueError:
            continue
    raise ValueError("请输入有效的本地开始时间，如 2023.12.20 15:38。")


def lengths(points):
    return [
        111195 * math.hypot(x - u, (y - v) * math.cos(math.radians((x + u) / 2)))
        for (x, y), (u, v) in zip(points, points[1:])
    ]


def proposed_edges(distances):
    """只提示与下一档长度差异明显的一条长边或一对折返边。"""
    order = sorted(range(len(distances)), key=distances.__getitem__, reverse=True)
    if len(order) < 3:
        return set()
    a, b, c = order[:3]
    threshold = max(100, 10 * median(distances))
    if (
        abs(a - b) <= 2
        and distances[b] >= threshold
        and distances[b] >= 3 * distances[c]
    ):
        return {a, b}
    if distances[a] >= threshold and distances[a] >= 1.25 * distances[b]:
        return {a}
    return set()


def encode_cuts(points, indices):
    return [[i, polyline.encode(points[i : i + 2])] for i in sorted(indices)]


def validate(points, cuts):
    if len(points) < 2:
        raise ValueError("这条活动没有可用轨迹。")
    indices = {i for i, _ in cuts}
    if (
        any(type(i) is not int or not 0 <= i < len(points) - 1 for i in indices)
        or encode_cuts(points, indices) != cuts
    ):
        raise ValueError("已有断点与当前轨迹不匹配，请先复核同步变化。")
    return indices


def select_activity(rows, start, run_id, interactive):
    day = start[:10]
    daily = [
        a
        for a in rows
        if a["start_date_local"][:10] == day
        and (run_id is None or a["run_id"] == run_id)
    ]
    if not daily:
        raise ValueError("这一天没有符合条件的活动。")
    while True:
        matches = [
            a
            for a in daily
            if a["start_date_local"].replace("T", " ").startswith(start)
        ]
        for number, a in enumerate(matches or daily, 1):
            print(
                f"{number}. {a['start_date_local'][:19]}  {a['type']}  {a['distance']/1000:.2f} km  {a['name']}"
            )
        if len(matches) == 1:
            return matches[0]
        if not matches:
            message = "时间未匹配，请核对上面的本地开始时间。"
        elif len(start) == 19:
            if not interactive:
                raise ValueError("同一秒有多条活动，未自动选择，请用 --id 指定。")
            choice = input("同一秒有多条活动，输入列表序号选择，回车取消：").strip()
            if not choice.isdecimal() or not 1 <= int(choice) <= len(matches):
                raise ValueError("未选择有效序号，未修改。")
            return matches[int(choice) - 1]
        else:
            message = "有多条活动，请补充开始时间，必要时精确到秒。"
        if not interactive:
            raise ValueError(message)
        print(message)
        clock = input("输入当天开始时间（如 15:38 或 15:38:39），n 跳过本条：").strip()
        if clock.lower() in {"n", "q"}:
            raise ValueError("已取消，未修改。")
        start = parse_start(f"{day} {clock}")


def preview(path, points, marked, existing, chosen):
    """本地矢量图只用相对位置，不加载在线地图。"""
    lat, lon = points[0]
    xy = [((y - lon) * math.cos(math.radians(lat)), lat - x) for x, y in points]
    xs, ys = zip(*xy)
    width, height = max(xs) - min(xs), max(ys) - min(ys)
    scale = 410 / max(width, height, 1e-10)
    coords = [
        (
            250 + (x - min(xs) - width / 2) * scale,
            250 + (y - min(ys) - height / 2) * scale,
        )
        for x, y in xy
    ]

    def draw(hidden, labels):
        parts = ['<svg viewBox="0 0 500 500">']
        for i, ((x, y), (u, v)) in enumerate(zip(coords, coords[1:])):
            if i in hidden:
                continue
            color = (
                ("#d64b26" if i in chosen else "#b99342") if i in labels else "#117d84"
            )
            parts.append(
                f'<path d="M{x:.1f} {y:.1f}L{u:.1f} {v:.1f}" stroke="{color}" stroke-width="2.5"/>'
            )
        placed = []
        for i in sorted(labels):
            (x, y), (u, v) = coords[i : i + 2]
            cx, cy = (x + u) / 2, (y + v) / 2
            dy = 18 if cy < 250 else -18
            while any(abs(cx - a) < 40 and abs(cy - b) < 17 for a, b in placed):
                cy += dy
            placed.append((cx, cy))
            parts.append(f'<text x="{cx:.1f}" y="{cy:.1f}">{i+1}</text>')
        return "".join(parts) + "</svg>"

    numbers = "、".join(str(i + 1) for i in sorted(chosen)) or "无"
    path.write_text(
        '<!doctype html><meta charset="utf-8"><title>轨迹断线预览</title>'
        "<style>body{max-width:1100px;margin:3% auto;font:16px system-ui;color:#18374a;background:#f3f6f8}"
        "main{display:flex;gap:16px;flex-wrap:wrap}section{background:white;border-radius:15px;padding:16px;flex:1 1 340px}"
        "svg{width:100%}text{font:bold 14px system-ui;fill:#a32d0e;stroke:white;stroke-width:4;paint-order:stroke;text-anchor:middle}</style>"
        f"<h2>{path.stem} · 轨迹断线预览</h2><p>橙色表示拟断开的连线，金色表示其他长线，数字是起点序号。右图拟断开序号：{numbers}。仅供复核，长直路也可能正常。</p>"
        f"<main><section>当前显示{draw(existing,marked)}</section><section>修改预览{draw(existing|chosen,set())}</section></main>",
        encoding="utf-8",
    )


def save(path, original, data, cache):
    # 与仓库的单断点紧凑格式一致，避免重排其他活动。
    rows = []
    for key, cuts in data.items():
        value = json.dumps(cuts)
        if len(cuts) > 1:
            value = "[\n    " + ",\n    ".join(map(json.dumps, cuts)) + "\n  ]"
        rows.append(f"  {json.dumps(key)}: {value}")
    content = "{\n" + ",\n".join(rows) + "\n}\n"
    backup = cache / datetime.now().strftime("routeBreaks-%Y%m%d-%H%M%S-%f.json")
    with backup.open("xb") as out:
        out.write(original)
    with NamedTemporaryFile(dir=path.parent, delete=False) as out:
        temp = Path(out.name)
        out.write(content.encode())
    try:
        if path.read_bytes() != original:
            raise ValueError("复核期间断点文件有变化，请重新运行。")
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
    return backup


def main(argv=None, root=ROOT):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("date", nargs="?", help="例如 2023.12.20")
    parser.add_argument("time", nargs="?", help="本地开始时间，如 15:38")
    parser.add_argument("--id", type=int, help="当天的活动 ID")
    parser.add_argument("--after", help="要断开的起点序号，从 1 开始，多个用逗号分隔")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--preview", action="store_true", help="只预览")
    mode.add_argument(
        "--apply", action="store_true", help="仅写入 --after 明确指定的断点"
    )
    args = parser.parse_args(argv)
    if args.apply and not args.after:
        parser.error("--apply 必须与 --after 一起使用")
    interactive = not (args.preview or args.apply) and sys.stdin.isatty()
    if not args.date and not interactive:
        parser.error("请输入日期")
    if args.date or args.id is not None or args.after is not None:
        value = args.date or input("运动开始时间（如 2023.12.20 15:38）：")
        return review_one(value, args, root, interactive)

    print("连续复核模式：每次处理一条活动，输入日期时按 q 退出。")
    while True:
        value = input("\n运动开始时间（如 2023.12.20 15:38，q 退出）：").strip()
        if value.lower() == "q":
            return
        if not value:
            continue
        try:
            review_one(value, args, root, interactive)
        except ValueError as error:
            print(error)


def review_one(value, args, root, interactive):
    start = parse_start(f"{value} {args.time}" if args.time else value)
    day = start[:10]
    static = root / "src/static"
    rows = json.loads((static / "activities.json").read_bytes())
    activity = select_activity(rows, start, args.id, interactive)
    key = str(activity["run_id"])
    if key == "21022648957" or key in json.loads(
        (static / "hikeRouteSegments.json").read_bytes()
    ):
        raise ValueError("这条活动已有专用展示修正，未改动。")
    path = static / "routeBreaks.json"
    original = path.read_bytes()
    data = json.loads(original)
    points = polyline.decode(activity.get("summary_polyline") or "")
    existing = validate(points, data.get(key, []))
    distances = lengths(points)
    proposed = proposed_edges(distances) - existing
    longest = sorted(range(len(distances)), key=distances.__getitem__, reverse=True)[:6]
    for i in longest:
        status = "已断开" if i in existing else "建议复核" if i in proposed else ""
        print(f"{i+1} → {i+2}   {distances[i]:.0f} 米  {status}")
    cache = root / ".cache/route-review"
    cache.mkdir(parents=True, exist_ok=True)
    chart = cache / f"{day}-{key}.html"

    def show(chosen):
        preview(chart, points, (set(longest) - existing) | chosen, existing, chosen)
        print("本地预览：", chart.as_uri())
        if interactive:
            webbrowser.open(chart.as_uri())

    raw = args.after
    confirmed = False
    if not raw:
        show(proposed)
        if not interactive:
            return
        while True:
            prompt = "输入起点序号（多个用逗号分隔），n 跳过本条："
            if proposed:
                numbers = ", ".join(str(i + 1) for i in sorted(proposed))
                prompt = f"输入 y 保存建议断点（{numbers}），或{prompt}"
            raw = input(prompt).strip().lower()
            if raw in {"q", "n"}:
                print("已取消，未修改。")
                return
            if proposed and raw in {"y", ""}:
                confirmed = raw == "y"
                raw = ""
                break
            parts = raw.replace("，", ",").split(",")
            if all(
                n.strip().isdecimal() and 1 <= int(n) <= len(distances) for n in parts
            ):
                break
            print("请输入图上的数字序号。没有建议时不能直接用 y 保存。")
    chosen = (
        {int(n) - 1 for n in raw.replace("，", ",").split(",")} if raw else proposed
    ) - existing
    if not chosen:
        print("没有新增断点。")
        return
    if not chosen.issubset(range(len(distances))) or len(existing | chosen) >= len(
        distances
    ):
        raise ValueError("序号越界或断开后没有可显示的线段。")
    if raw:
        show(chosen)
    for i in sorted(chosen):
        print(f"拟断开第 {i+1} → {i+2} 点，约 {distances[i]:.0f} 米")
    if not (args.apply or confirmed) and (
        not interactive or input("确认写入？[y/N] ").strip().lower() != "y"
    ):
        print("仅预览，未修改。")
        return
    data[key] = encode_cuts(points, existing | chosen)
    backup = save(path, original, data, cache)
    print(f"已保存 {day} 活动 {key} 的 {len(chosen)} 个断点：{path}")
    print("原始记录不变。备份：", backup)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, EOFError, IndexError, KeyboardInterrupt) as error:
        sys.exit(f"操作停止：{error}")
