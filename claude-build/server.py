#!/usr/bin/env python3
"""Holo Studio local server (standard library only).

Serves the dashboard and turns a text description into a flat plan using
NVIDIA's free hosted Nemotron 3 Ultra endpoint. Your key stays on your machine.

  1. Get a key at build.nvidia.com (free, ~40 requests/min, for prototyping)
  2. export NVIDIA_API_KEY=nvapi-...        (Windows: set NVIDIA_API_KEY=nvapi-...)
  3. python server.py   then open http://localhost:8000

Training data, step one:
  - put good plans (same JSON shape) in ./examples/ ; up to 3 are shown to the model as examples
  - every plan you press "Save as good example" on is appended to ./data/liked.jsonl
"""
import json, os, pathlib, re, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, HTTPServer

ROOT = pathlib.Path(__file__).parent
MODEL = os.environ.get("NEMOTRON_MODEL", "nvidia/nemotron-3-ultra-550b-a55b")
URL = "https://integrate.api.nvidia.com/v1/chat/completions"

RULES = """You design residential floor plans. Reply with ONE JSON object and nothing else.
Shape: {"name": str, "rooms": [{"name": str, "x": num, "z": num, "w": num, "d": num,
 "openings": [{"side": "N|S|E|W", "at": num, "w": num, "type": "door|window|open"}]}]}
Rules:
- Metres. Each room is an axis-aligned rectangle. x,z is its top-left corner, w runs along x, d along z.
- Rooms must tile together and share walls. They must not overlap.
- Sides: N is the wall at the smallest z, S the largest z, W the smallest x, E the largest x.
- "at" is the distance in metres from the wall's start (N/S walls: from the left; W/E walls: from the top). at + w must fit inside the wall.
- type "open" is an open archway with no door and no wall (open-plan living and kitchen). Circulation space is a room called Hall.
- Every room has at least one door (w 0.8 to 1.0) to a neighbouring room. Outside-facing rooms get windows (w 1.0 to 2.0).
- Typical sizes: bedroom 9 to 16 sq m, living 14 to 25, kitchen 6 to 12, bathroom 3 to 6."""


def system_prompt(prompt=""):
    text = RULES
    files = sorted((ROOT / "examples").glob("*.json")) if (ROOT / "examples").is_dir() else []
    m = re.search(r"(\d)\s*(?:bhk|bed)", prompt.lower())
    if m:
        want = [f for f in files if f.name.startswith("b" + m.group(1) + "_")]
        files = want + [f for f in files if f not in want]
    for p in files[:3]:
        text += "\n\nExample plan:\n" + p.read_text()[:3000]
    return text


def check(plan):
    rooms = plan.get("rooms")
    if not isinstance(rooms, list) or not rooms:
        raise ValueError("no rooms")
    for r in rooms:
        for k in ("x", "z", "w", "d"):
            if not isinstance(r.get(k), (int, float)):
                raise ValueError(f"room {r.get('name', '?')} missing {k}")
        if r["w"] <= 0 or r["d"] <= 0:
            raise ValueError("room size must be positive")
    return plan


def ask(messages, model=None):
    key = os.environ.get("NVIDIA_API_KEY")
    if not key:
        raise RuntimeError("Set NVIDIA_API_KEY before starting server.py")
    body = json.dumps({"model": model or MODEL, "messages": messages, "temperature": 0.2, "max_tokens": 3500}).encode()
    req = urllib.request.Request(URL, body, {"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=150) as r:
            return json.load(r)["choices"][0]["message"]["content"]
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"NVIDIA API error {e.code}" + (" (rate limited, wait a minute)" if e.code == 429 else ""))


def make_plan(prompt):
    msgs = [{"role": "system", "content": system_prompt(prompt)}, {"role": "user", "content": prompt}]
    for attempt in range(2):
        text = ask(msgs)
        try:
            return check(json.loads(text[text.find("{"): text.rfind("}") + 1]))
        except Exception as e:
            msgs += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"That was invalid ({e}). Reply with only the corrected JSON."}]
    raise RuntimeError("Model did not return a valid plan, try rephrasing")


PART_RULES = """You add one part to a 3D model. Reply with ONE JSON object and nothing else.
Shape: {"name": str, "shape": "cylinder|box|sphere|cone|torus|helix", "size": [..], "pos": [x,y,z], "explode": [dx,dy,dz]}
size by shape: cylinder [radiusTop, radiusBottom, height]; box [width, height, depth]; sphere [radius]; cone [baseRadius, height]; torus [ringRadius, tubeRadius]; helix [radius, height, turns, wireRadius].
You are given the model's bounding box (y is up) and its parts with their centres. Use the same units.
Put the new part where it belongs on the real object (a spring inside the barrel, a clip on the side, a button on top).
"explode" is how far it moves when the model is pulled apart: clear of its neighbours along the long axis, inner parts sideways."""


def check_part(s):
    need = {"cylinder": 3, "box": 3, "sphere": 1, "cone": 2, "torus": 2, "helix": 3}.get(s.get("shape"))
    if not need:
        raise ValueError("unknown shape")
    z = s.get("size")
    if not isinstance(z, list) or len(z) < need or not all(isinstance(v, (int, float)) and 0 < v < 50 for v in z):
        raise ValueError("bad size")
    for k in ("pos", "explode"):
        v = s.setdefault(k, [0, 0, 0])
        if not (isinstance(v, list) and len(v) == 3 and all(isinstance(x, (int, float)) and abs(x) < 100 for x in v)):
            raise ValueError("bad " + k)
    s["name"] = str(s.get("name", "New part"))[:40]
    return s


def make_part(data):
    msg = ("Request: " + str(data.get("prompt", ""))[:200] + "\nBounding box: " + json.dumps(data.get("box"))
           + "\nParts: " + json.dumps(data.get("parts"))[:1500])
    msgs = [{"role": "system", "content": PART_RULES}, {"role": "user", "content": msg}]
    for _ in range(2):
        text = ask(msgs)
        try:
            return check_part(json.loads(text[text.find("{"): text.rfind("}") + 1]))
        except Exception as e:
            msgs += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"That was invalid ({e}). Reply with only the corrected JSON."}]
    raise RuntimeError("Model did not return a valid part, try rephrasing")


def make_blueprint_local(image_url, area):
    """Read the plan with the small model trained on this computer (no API key, no internet)."""
    try:
        import base64, io
        import joblib
        import numpy as np
        from PIL import Image
        import scan_model
    except ImportError as e:
        raise RuntimeError("The local reader needs: pip install scikit-learn scipy shapely pillow joblib numpy (" + str(e) + ")")
    model_path = ROOT / "scan_model.joblib"
    if not model_path.exists():
        raise RuntimeError("scan_model.joblib not found. Run python run_local.py first, or set NEMOTRON_VISION_MODEL")
    im = Image.open(io.BytesIO(base64.b64decode(image_url.split(",", 1)[1]))).convert("RGB")
    side = max(im.size)
    sq = Image.new("RGB", (side, side), "white")
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    seg = scan_model.segment(joblib.load(model_path), np.asarray(sq.resize((scan_model.SIZE, scan_model.SIZE))))
    plan = scan_model.read_plan(seg, float(area))
    if not plan:
        raise RuntimeError("No plan found in the image. The local reader only understands plans drawn in the ResPlan colour style.")
    return plan


def make_blueprint(image_url, area=80):
    vm = os.environ.get("NEMOTRON_VISION_MODEL")
    if not vm:
        return make_blueprint_local(image_url, area)
    ask_text = ("Trace this floor plan into the JSON plan format. If no scale is printed, "
                "assume the whole flat is about 8 to 12 metres wide. Reply with JSON only.")
    msgs = [{"role": "system", "content": system_prompt()},
            {"role": "user", "content": [{"type": "text", "text": ask_text},
                                         {"type": "image_url", "image_url": {"url": image_url}}]}]
    text = ask(msgs, vm)
    return check(json.loads(text[text.find("{"): text.rfind("}") + 1]))


class H(BaseHTTPRequestHandler):
    def send(self, code, data, ctype="application/json"):
        raw = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        page = ROOT / "holo-studio-dashboard.html"
        if self.path in ("/", "/index.html") and page.exists():
            self.send(200, page.read_bytes(), "text/html; charset=utf-8")
        else:
            self.send(404, {"error": "not found"})

    def do_POST(self):
        try:
            data = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            if self.path == "/api/plan":
                self.send(200, make_plan(str(data.get("prompt", ""))[:1000]))
            elif self.path == "/api/part":
                self.send(200, make_part(data))
            elif self.path == "/api/blueprint":
                self.send(200, make_blueprint(str(data.get("image", "")), data.get("area") or 80))
            elif self.path == "/api/save":
                (ROOT / "data").mkdir(exist_ok=True)
                with open(ROOT / "data" / "liked.jsonl", "a") as f:
                    f.write(json.dumps({"prompt": data.get("prompt"), "plan": check(data.get("plan", {}))}) + "\n")
                self.send(200, {"ok": True})
            else:
                self.send(404, {"error": "not found"})
        except Exception as e:
            self.send(500, {"error": str(e)})


if __name__ == "__main__":
    print("Holo Studio on http://localhost:8000  (model: " + MODEL + ")")
    HTTPServer(("127.0.0.1", 8000), H).serve_forever()
