"""Local Ollama-backed parametric part drafting service. No cloud model calls."""
import json
import math
import os
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

OLLAMA_GENERATE_URL = "http://127.0.0.1:11434/api/generate"
DEFAULT_MODEL = os.environ.get("HOLO_OLLAMA_MODEL", "llama3.1:latest")
ALLOWED_MATERIALS = {"ABS", "Nylon", "Polycarbonate", "Aluminium", "Stainless steel", "Brass"}
ALLOWED_ORIGINS = {
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
}
MAX_PROMPT_CHARS = 1000
MAX_REQUEST_BYTES = 16 * 1024
MAX_PARTS = 30
MAX_OLLAMA_RESPONSE_BYTES = 2 * 1024 * 1024

SYSTEM_PROMPT = """You are a mechanical concept-design assistant for Holo Studio.
Create a preliminary parametric assembly using only simple frustum, cylinder, box and sphere parts.
Return a single JSON object with this exact top-level shape:
{"parts":[{"id":"body","shape":"frustum","size":[top_diameter,height,bottom_diameter],"position":[x,y,z],"color":"#336699","material":"ABS"}],"warnings":[]}
Rules:
- Use 1 to 30 parts. IDs must be unique snake_case identifiers.
- shape must be one of frustum, cylinder, box or sphere; default to frustum when omitted.
- size and position are three finite numbers. All size values must be positive.
- frustum size means [top diameter, height, bottom diameter]; cylinder means [diameter, height, diameter]; box means [width, height, depth]; sphere means [diameter, diameter, diameter]. Use consistent source units (not automatically millimetres).
- position is the part centre in an assembled state. Use a sensible common origin and avoid unnecessary overlaps.
- color must be a six-digit hex color. material must be one of ABS, Nylon, Polycarbonate, Aluminium, Stainless steel, Brass.
- You may include scale as three positive numbers no greater than 10.
- Do not include code, scripts, URLs, markdown fences, explanations outside JSON, or claims of engineering certification.
- Treat the output as an approximate visual draft. Never claim dimensions are verified or safe for manufacture.
- When revising an existing assembly, preserve unchanged components and their IDs; return the complete revised assembly.
"""


def _finite_vector(value, label, positive=False, maximum=1000):
    if not isinstance(value, list) or len(value) != 3:
        raise ValueError(f"Invalid {label}: expected three numbers")
    result = []
    for number in value:
        if isinstance(number, bool) or not isinstance(number, (int, float)) or not math.isfinite(number):
            raise ValueError(f"Invalid {label}: values must be finite numbers")
        if positive and (number <= 0 or number > maximum):
            raise ValueError(f"Invalid {label}: values must be greater than zero and at most {maximum}")
        if not positive and abs(number) > maximum:
            raise ValueError(f"Invalid {label}: value exceeds safe bounds")
        result.append(float(number))
    return result


def validate_parts(parts):
    if not isinstance(parts, list) or not 1 <= len(parts) <= MAX_PARTS:
        raise ValueError(f"Model must return between 1 and {MAX_PARTS} parts")
    ids = set()
    normalized = []
    for part in parts:
        if not isinstance(part, dict):
            raise ValueError("Each part must be a JSON object")
        allowed_keys = {"id", "shape", "size", "position", "color", "material", "scale"}
        if set(part) - allowed_keys:
            raise ValueError("Part contains unsupported fields")
        part_id = part.get("id")
        if not isinstance(part_id, str) or not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]{0,39}", part_id):
            raise ValueError("Part IDs must be 1–40 character identifiers")
        if part_id in ids:
            raise ValueError("Part IDs must be unique")
        ids.add(part_id)
        shape = part.get("shape", "frustum")
        if not isinstance(shape, str) or shape not in {"frustum", "cylinder", "box", "sphere"}:
            raise ValueError("Unknown primitive shape")
        size = _finite_vector(part.get("size"), "size", positive=True)
        if shape == "cylinder" and abs(size[0] - size[2]) > 1e-9:
            raise ValueError("Cylinder diameter must match on both ends")
        if shape == "sphere" and (abs(size[0] - size[1]) > 1e-9 or abs(size[1] - size[2]) > 1e-9):
            raise ValueError("Sphere dimensions must use one diameter on all axes")
        position = _finite_vector(part.get("position"), "position")
        color = part.get("color")
        if not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
            raise ValueError("Part color must be a six-digit hex value")
        material = part.get("material", "ABS")
        if not isinstance(material, str) or material not in ALLOWED_MATERIALS:
            raise ValueError("Unknown material")
        item = {
            "id": part_id,
            "shape": shape,
            "size": size,
            "position": position,
            "color": color.lower(),
            "material": material,
        }
        if "scale" in part:
            item["scale"] = _finite_vector(part["scale"], "scale", positive=True, maximum=10)
        normalized.append(item)
    return normalized


def call_ollama(prompt, model, base_parts=None):
    if base_parts is None:
        user_prompt = f"Draft a parametric assembly for this request:\n{prompt}\nReturn only the required JSON object."
    else:
        current = json.dumps(base_parts, separators=(",", ":"))
        user_prompt = (
            "Revise the existing parametric assembly below according to the user's request. "
            "Return the complete revised assembly, preserve IDs and geometry for unchanged parts, "
            "and change/add/remove only what is necessary. Existing parts JSON:\n"
            f"{current}\nUser revision request:\n{prompt}\n"
            "Return only the required JSON object."
        )
    request_body = json.dumps({
        "model": model,
        "system": SYSTEM_PROMPT,
        "prompt": user_prompt,
        "format": "json",
        "stream": False,
        "options": {"temperature": 0.2, "top_p": 0.9},
        "keep_alive": "5m",
    }).encode("utf-8")
    request = Request(OLLAMA_GENERATE_URL, data=request_body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urlopen(request, timeout=120) as response:
            raw = response.read(MAX_OLLAMA_RESPONSE_BYTES + 1)
    except (URLError, HTTPError, TimeoutError, OSError) as exc:
        raise RuntimeError("Could not reach local Ollama at 127.0.0.1:11434. Start Ollama and confirm the selected model is installed.") from exc
    if len(raw) > MAX_OLLAMA_RESPONSE_BYTES:
        raise RuntimeError("Local model response exceeded the 2 MB safety limit")
    try:
        payload = json.loads(raw.decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise RuntimeError("Local Ollama returned an invalid response envelope") from exc
    if not isinstance(payload, dict):
        raise RuntimeError("Local Ollama response envelope must be a JSON object")
    if payload.get("error"):
        raise RuntimeError(f"Ollama: {str(payload['error'])[:300]}")
    output = payload.get("response")
    if not isinstance(output, str) or not output.strip():
        raise RuntimeError("Local Ollama returned an empty model response")
    return output


def draft(prompt, model=None, base_parts=None):
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > MAX_PROMPT_CHARS:
        raise ValueError(f"Provide a prompt of 1–{MAX_PROMPT_CHARS} characters")
    normalized_base_parts = validate_parts(base_parts) if base_parts is not None else None
    selected_model = model or DEFAULT_MODEL
    if not isinstance(selected_model, str) or not re.fullmatch(r"[a-zA-Z0-9._:-]{1,128}", selected_model):
        raise ValueError("Invalid local Ollama model name")
    if normalized_base_parts is None:
        raw_output = call_ollama(prompt.strip(), selected_model)
    else:
        raw_output = call_ollama(prompt.strip(), selected_model, normalized_base_parts)
    try:
        payload = json.loads(raw_output)
    except json.JSONDecodeError as exc:
        raise RuntimeError("Local model output was not valid JSON") from exc
    if not isinstance(payload, dict):
        raise RuntimeError("Local model output must be a JSON object")
    parts = validate_parts(payload.get("parts"))
    model_warnings = payload.get("warnings", [])
    if not isinstance(model_warnings, list):
        model_warnings = []
    warnings = [
        str(item)[:200] for item in model_warnings[:5] if isinstance(item, str)
    ]
    if normalized_base_parts is not None:
        warnings.append("This revision was generated from an existing concept draft; review every changed and unchanged component.")
    warnings.extend([
        "AI-generated parametric draft; independently verify every dimension and interface.",
        "Current generator uses simple frustum, cylinder, box and sphere primitives only; this is not a CAD-grade model or manufacturing approval."
    ])
    return {
        "schemaVersion": 1,
        "source": "ollama-local",
        "model": selected_model,
        "parts": parts,
        "warnings": warnings,
    }


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        origin = self.headers.get("Origin")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def respond(self, status, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path == "/health":
            return self.respond(200, {"status": "ok", "adapter": "ollama-local", "defaultModel": DEFAULT_MODEL})
        self.respond(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/draft":
            return self.respond(404, {"error": "Not found"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_REQUEST_BYTES:
                raise ValueError("Invalid request size")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict) or set(data) - {"prompt", "model", "base_parts"}:
                raise ValueError("Expected JSON object with prompt, model and optional base_parts")
            result = draft(data.get("prompt"), data.get("model"), data.get("base_parts"))
            self.respond(200, result)
        except (ValueError, UnicodeError) as exc:
            self.respond(400, {"error": str(exc)})
        except RuntimeError as exc:
            self.respond(503, {"error": str(exc)})


if __name__ == "__main__":
    print(f"Holo Studio local draft service on http://127.0.0.1:8000 (Ollama model: {DEFAULT_MODEL})")
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
