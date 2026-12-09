"""Importa a frame data de Tekken 8 da Wavu Wiki (texto em CC0) para a app.

Uso:  python tools/importar.py   (depois compila a app)
"""
import hashlib
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://wavu.wiki/w/api.php"
FIELDS = ["id", "name", "input", "parent", "target", "damage", "startup", "recv",
          "tot", "crush", "block", "hit", "ch", "tracksLeft", "tracksRight", "video", "notes"]
OUT = Path(__file__).resolve().parent.parent / "android/app/src/main/assets/data.js"


def fetch():
    rows, offset = [], 0
    while True:
        query = urllib.parse.urlencode({
            "action": "cargoquery", "tables": "Move", "format": "json",
            "fields": "_pageName=page," + ",".join(FIELDS),
            "order_by": "_pageName,_ID", "limit": 500, "offset": offset})
        request = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": "frame-data-importer/0.1"})
        with urllib.request.urlopen(request, timeout=60) as response:
            data = json.load(response)
        if "cargoquery" not in data:
            sys.exit(f"Resposta inesperada: {str(data)[:300]}")
        batch = [item["title"] for item in data["cargoquery"]]
        if not batch:
            return rows
        rows += batch
        offset += len(batch)  # o servidor pode devolver menos do que o pedido
        print(f"{offset} golpes...", flush=True)
        time.sleep(1)


def clean(text):
    """Tira HTML e marcação da wiki, deixando uma linha por nota."""
    text = html.unescape(html.unescape(text or ""))
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"<[^>]*>", "", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", text)
    text = re.sub(r"\{\{[^{}]*\}\}|'{2,}", "", text)
    lines = (re.sub(r"^[*#:;\s]+", "", line).strip() for line in text.splitlines())
    return [line for line in lines if line]


def unlink(text):
    """Tira ligações [[página|texto]] e etiquetas HTML dos campos curtos (Hit, Crush...)."""
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", text)
    if re.search(r"</?(?:div|span|br|small|sup|ul|li)\b", text):
        text = re.sub(r"</?(?:div|span|br|small|sup|ul|li)\b[^>]*>", "", text)
        text = "; ".join(x.strip(" *") for x in text.splitlines() if x.strip(" *"))
    return text


def clip_url(video):
    """Link directo do clip: o MediaWiki guarda-o numa pasta tirada do MD5 do nome."""
    name = re.sub(r"[​-‏﻿]", "", video or "").strip()
    name = re.sub(r"^(?:\s*file:)+", "", name, flags=re.I).strip()
    name = re.sub(r"[ _]+", "_", name)
    if not name.lower().endswith(".mp4"):
        return None
    name = name[0].upper() + name[1:]
    folder = hashlib.md5(name.encode("utf-8")).hexdigest()
    return f"https://wavu.wiki/w/images/{folder[0]}/{folder[:2]}/{urllib.parse.quote(name)}"


def convert(rows):
    by_page = {}
    for row in rows:
        page = row.get("page") or ""
        if page.endswith(" movelist") and row.get("id"):
            by_page.setdefault(page[:-len(" movelist")], {})[row["id"]] = row

    result = {}
    for name, moves in by_page.items():
        def joined(move, field):
            # Nas strings, cada linha só tem o seu golpe: junta-se a cadeia de "parent".
            parts, seen = [], set()
            while move and move["id"] not in seen:
                seen.add(move["id"])
                parts.append(html.unescape(move.get(field) or ""))
                move = moves.get(move.get("parent") or "")
            return "".join(reversed(parts))

        result[name] = []
        for move in moves.values():
            entry = {
                "c": joined(move, "input"), "n": move.get("name"), "t": joined(move, "target"),
                "d": joined(move, "damage"), "s": joined(move, "startup").split(",")[0],
                "r": move.get("recv"), "b": move.get("block"), "h": move.get("hit"),
                "ch": move.get("ch"), "tl": move.get("tracksLeft"), "tr": move.get("tracksRight"),
                "cr": move.get("crush"), "v": move.get("video"), "no": clean(move.get("notes")),
                # Startup de cada hit da string ("i13,i23"): o 2.º conta desde que o 1.º toca.
                "sa": joined(move, "startup") if "," in joined(move, "startup") else None,
            }
            entry = {k: (unlink(html.unescape(v)) if isinstance(v, str) else v)
                     for k, v in entry.items() if v}
            url = clip_url(entry.get("v"))
            if url:
                entry["vu"] = url
            result[name].append(entry)
    return result


def main():
    data = convert(fetch())
    total = sum(map(len, data.values()))
    if len(data) < 30 or total < 3000:
        sys.exit(f"Importação incompleta ({len(data)} personagens, {total} golpes): nada foi alterado.")
    meta = {"date": time.strftime("%Y-%m-%d"), "source": "wavu.wiki"}
    OUT.write_text(f"const DATA_META={json.dumps(meta)};\n"
                   f"const MOVES={json.dumps(data, ensure_ascii=False, separators=(',', ':'))};\n",
                   encoding="utf-8")
    print(f"{len(data)} personagens, {total} golpes -> {OUT} ({OUT.stat().st_size // 1024} KB)")
    for name in sorted(data):
        moves = data[name]
        print(f"  {name}: {len(moves)} golpes, {sum('b' in m for m in moves)} com block, "
              f"{sum('tl' in m or 'tr' in m for m in moves)} com tracking")


if __name__ == "__main__":
    main()
