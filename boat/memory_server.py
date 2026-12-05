#!/usr/bin/env python3
"""Scout's memory. Runs on a Boat computer (boat.dev) and keeps running after the app is closed.

The phone tells it what it saw (POST /seen); later anyone can ask where a thing was last seen (GET /where).
Python standard library only, so it runs on a fresh Boat sandbox with nothing to install.
The log is one JSON file on the sandbox disk, which Boat keeps across stops.
"""
import json, os, re, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PATH = os.environ.get("SCOUT_MEMORY_FILE", os.path.expanduser("~/scout-memory.json"))
KEEP = 500  # sightings kept per device
# When set, every call except /health must carry ?k=<this>. Our server adds it (it's part of BOAT_MEMORY_URL), so the
# sandbox can have a public address without being open to anyone who finds it.
KEY = os.environ.get("SCOUT_MEMORY_KEY", "")
LOCK = threading.Lock()
WORD = re.compile(r"[a-z0-9]+")
SKIP = {"the", "a", "an", "my", "of", "on", "in", "at", "to", "and", "is", "it"}

try:
    with open(PATH) as f:
        DB = json.load(f)
except Exception:
    DB = {}


def words(text):
    return {w.rstrip("s") for w in WORD.findall(str(text).lower()) if w not in SKIP}


def save():
    tmp = PATH + ".tmp"
    with open(tmp, "w") as f:
        json.dump(DB, f)
    os.replace(tmp, PATH)


def where(device, query):
    """Newest sighting whose target or label shares a word with the query."""
    q = words(query)
    hits = [s for s in DB.get(device, []) if q & (words(s["target"]) | words(s["label"]))]
    if not hits:
        return {"found": False, "count": 0}
    exact = [s for s in hits if q <= words(s["target"])] or hits
    last = max(exact, key=lambda s: s["at"])
    return {"found": True, "count": len(hits), "ageSeconds": max(0, int(time.time() - last["at"])), **last}


class Handler(BaseHTTPRequestHandler):
    def send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        device = (q.get("device") or ["demo"])[0]
        if url.path == "/health":
            return self.send(200, {"ok": True, "devices": len(DB), "sightings": sum(len(v) for v in DB.values())})
        if KEY and (q.get("k") or [""])[0] != KEY:
            return self.send(403, {"error": "wrong key"})
        if url.path == "/where":
            return self.send(200, where(device, (q.get("q") or [""])[0]))
        if url.path == "/recent":
            seen, out = set(), []
            for s in reversed(DB.get(device, [])):
                if s["target"] not in seen:
                    seen.add(s["target"])
                    out.append({**s, "ageSeconds": max(0, int(time.time() - s["at"]))})
            return self.send(200, {"things": out[: int((q.get("n") or ["10"])[0])]})
        self.send(404, {"error": "not found"})

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/seen":
            return self.send(404, {"error": "not found"})
        if KEY and (parse_qs(url.query).get("k") or [""])[0] != KEY:
            return self.send(403, {"error": "wrong key"})
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            target = str(body["target"]).strip()[:80]
            if not target:
                raise ValueError("empty target")
        except Exception as e:
            return self.send(400, {"error": f"body needs target: {e}"})
        sighting = {
            "target": target,
            "label": str(body.get("label") or "")[:160],
            "near": body.get("near") if body.get("near") in ("far", "mid", "near", "reach") else None,
            "meters": body.get("meters") if isinstance(body.get("meters"), (int, float)) else None,
            "at": time.time(),
        }
        with LOCK:
            log = DB.setdefault(str(body.get("device") or "demo")[:64], [])
            log.append(sighting)
            del log[:-KEEP]
            save()
        self.send(200, {"ok": True, "sightings": len(log)})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"scout memory on :{port}, file {PATH}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
