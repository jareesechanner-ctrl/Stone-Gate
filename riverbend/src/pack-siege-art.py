"""Extract legacy inline atlas payloads without changing pixels or metadata."""
import base64
import json
import re
import sys
from pathlib import Path

source, dist = map(Path, sys.argv[1:])
for filename, key in (("longsword-atlas.js", "ShortKingsLongswordAtlas"), ("riverbend-stitch-atlas.js", "RiverStitchAtlas")):
    text = (source / filename).read_text()
    match = re.search(rf"window\.{key}\s*=\s*", text)
    atlas, _ = json.JSONDecoder().raw_decode(text, match.end())
    prop = "urls" if "urls" in atlas else "url"
    pages = atlas[prop] if prop == "urls" else [atlas[prop]]
    urls = []
    for i, page in enumerate(pages):
        header, payload = page.split(",", 1)
        suffix = {"data:image/png;base64": ".png", "data:image/webp;base64": ".webp"}[header]
        destination = filename.removesuffix(".js") + (f"-{i:02d}" if prop == "urls" else "") + suffix
        (dist / destination).write_bytes(base64.b64decode(payload, validate=True))
        urls.append("./" + destination)
    atlas[prop] = urls if prop == "urls" else urls[0]
    pointer = f"window.{key}.{prop}"
    resolve = f"{pointer}.map(u=>new URL(u,base).href)" if prop == "urls" else f"new URL({pointer},base).href"
    (dist / filename).write_text(f"window.{key}=" + json.dumps(atlas, separators=(",", ":"))
        + f";\n(()=>{{const base=typeof document!=='undefined'&&document.currentScript?.src;if(base){pointer}={resolve};}})();\n")
