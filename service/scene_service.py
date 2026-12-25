"""Local Ollama-backed parametric part drafting service. No cloud model calls."""
import base64
import json
import math
import os
import re
from threading import BoundedSemaphore
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

OLLAMA_GENERATE_URL = "http://127.0.0.1:11434/api/generate"
DEFAULT_MODEL = os.environ.get("HOLO_OLLAMA_MODEL", "llama3.1:latest")
ALLOWED_MATERIALS = {"ABS", "Nylon", "Polycarbonate", "Aluminium", "Stainless steel", "Brass"}
LOCAL_ALLOWED_ORIGINS = {
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
}


def parse_allowed_origins(extra_origins=""):
    """Add explicitly configured HTTPS origins without permitting wildcards or paths."""
    allowed = set(LOCAL_ALLOWED_ORIGINS)
    for candidate in extra_origins.split(","):
        origin = candidate.strip()
        if not origin:
            continue
        parsed = urlsplit(origin)
        if (parsed.scheme in {"http", "https"} and parsed.netloc
                and parsed.path == "" and not parsed.query and not parsed.fragment
                and parsed.username is None and parsed.password is None):
            allowed.add(origin)
    return allowed


ALLOWED_ORIGINS = parse_allowed_origins(os.environ.get("HOLO_ALLOWED_ORIGINS", ""))
MAX_PROMPT_CHARS = 1000
MAX_CONVERSATION_TURNS = 12
MAX_CONVERSATION_CHARS = 1000
MAX_REQUEST_BYTES = 16 * 1024
MAX_PROPERTY_IMAGE_BYTES = 6 * 1024 * 1024
MAX_PROPERTY_REQUEST_BYTES = 8 * 1024 * 1024 + 64 * 1024
MAX_PARTS = 30
MAX_OLLAMA_RESPONSE_BYTES = 2 * 1024 * 1024
MODEL_INFERENCE_SEMAPHORE = BoundedSemaphore(1)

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



def validate_conversation_history(history):
    """Accept only a short, bounded sequence of plain user/assistant text turns."""
    if history is None:
        return []
    if not isinstance(history, list) or len(history) > MAX_CONVERSATION_TURNS:
        raise ValueError(f"Conversation history must contain at most {MAX_CONVERSATION_TURNS} messages")
    normalized = []
    for index, message in enumerate(history):
        if not isinstance(message, dict) or set(message) != {"role", "content"}:
            raise ValueError(f"Conversation message {index + 1} must contain only role and content")
        role = message.get("role")
        text = message.get("content")
        if role not in {"user", "assistant"}:
            raise ValueError(f"Conversation message {index + 1} has an unsupported role")
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_CONVERSATION_CHARS:
            raise ValueError(f"Conversation message {index + 1} must contain 1 to {MAX_CONVERSATION_CHARS} characters")
        normalized.append({"role": role, "content": text.strip()})
    return normalized

def call_ollama(prompt, model, base_parts=None, conversation_history=None):
    history = validate_conversation_history(conversation_history)
    history_context = ""
    if history:
        history_context = "Previously accepted conversation (oldest first):\n" + "\n".join(
            f"{item['role'].upper()}: {item['content']}" for item in history
        ) + "\n"
    if base_parts is None:
        user_prompt = (
            f"{history_context}Draft a parametric assembly for this request:\n{prompt}\n"
            "Return only the required JSON object."
        )
    else:
        current = json.dumps(base_parts, separators=(",", ":"))
        user_prompt = (
            f"{history_context}Revise the existing parametric assembly below according to the user's latest request. "
            "Treat the accepted conversation as context, but treat the supplied current assembly as the source of truth. "
            "Return the complete revised assembly, preserve IDs and geometry for unchanged parts, "
            "and change/add/remove only what is necessary. Existing parts JSON:\n"
            f"{current}\nLatest user revision request:\n{prompt}\n"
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


IMAGE_DRAFT_SYSTEM_PROMPT = """You are a mechanical concept-design assistant interpreting a 2D image, sketch or technical drawing.
Return only one JSON object with this exact shape:
{"parts":[{"id":"housing","shape":"box","size":[40,20,12],"position":[0,0,0],"color":"#336699","material":"ABS"}],"warnings":[]}
Rules:
- Create 1 to 30 visible, simple parametric components. Allowed shapes: frustum, cylinder, box and sphere only.
- Use unique snake_case IDs, finite positive dimensions, finite positions, six-digit hex colors and materials from ABS, Nylon, Polycarbonate, Aluminium, Stainless steel or Brass.
- If a user-supplied reference dimension is provided, use millimetres and scale the visible concept consistently around that reference. Otherwise use consistent relative source units and do not claim a real-world scale.
- Infer only geometry that is reasonably visible in the image. Do not invent hidden internals, holes, threads, joints, tolerances or exact manufacturing features.
- For a multi-view technical drawing, use the views together to estimate simple component proportions. Do not treat perspective distortion as a calibrated measurement.
- If the image is ambiguous, return a simpler draft and explain uncertainty in warnings. Do not fabricate certainty.
- Never claim dimensions are measured, verified, structurally safe or manufacturable.
- Do not include scripts, code, URLs, markdown fences or text outside the JSON object.
"""

PROPERTY_SYSTEM_PROMPT = """You are a floor-plan interpretation assistant. Inspect the supplied 2D floor-plan image.
Return only a JSON object with this exact structure:
{"rooms":[{"id":"living_room","name":"Living room","polygon":[[0.1,0.1],[0.5,0.1],[0.5,0.5],[0.1,0.5]]}],"warnings":[]}
Rules:
- Identify only room regions that are visibly enclosed or clearly labelled in the plan. Do not invent unseen rooms.
- Each polygon uses normalized image coordinates from 0.0 to 1.0; origin is the top-left, x increases right, y increases down.
- Trace the approximate inside boundary of each room in order. Use 3 to 16 points per polygon and avoid crossing edges.
- Return 1 to 20 rooms. IDs must be unique snake_case identifiers; names must be concise.
- Do not infer metric dimensions, wall heights, wall thickness, doors, windows, furniture, materials or unseen surfaces.
- If the plan is ambiguous, return fewer rooms and explain uncertainty in warnings.
- No markdown fences or prose outside JSON.
"""


def _validate_room_proposals(rooms):
    if not isinstance(rooms, list) or not 1 <= len(rooms) <= 20:
        raise ValueError("Local vision model must return between 1 and 20 room proposals")
    ids = set()
    normalized = []
    for room in rooms:
        if not isinstance(room, dict) or set(room) != {"id", "name", "polygon"}:
            raise ValueError("Each room proposal must contain only id, name and polygon")
        room_id = room.get("id")
        name = room.get("name")
        polygon = room.get("polygon")
        if not isinstance(room_id, str) or not re.fullmatch(r"[a-z][a-z0-9_-]{0,39}", room_id) or room_id in ids:
            raise ValueError("Room proposal IDs must be unique snake_case identifiers")
        if not isinstance(name, str) or not name.strip() or len(name) > 64:
            raise ValueError("Room proposal names must be 1–64 characters")
        if not isinstance(polygon, list) or not 3 <= len(polygon) <= 16:
            raise ValueError("Room polygons must contain 3–16 normalized points")
        points = []
        for point in polygon:
            if not isinstance(point, list) or len(point) != 2:
                raise ValueError("Room polygon points must be [x, y] pairs")
            x, y = point
            if any(isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0 or value > 1 for value in (x, y)):
                raise ValueError("Room polygon coordinates must be finite and between 0 and 1")
            points.append([float(x), float(y)])
        area = abs(sum(points[i][0] * points[(i + 1) % len(points)][1] - points[(i + 1) % len(points)][0] * points[i][1] for i in range(len(points))) / 2)
        if area < 0.0001:
            raise ValueError("Room polygon area is too small to be useful")
        ids.add(room_id)
        normalized.append({"id": room_id, "name": name.strip(), "polygon": points})
    return normalized


def call_ollama_vision(prompt, model, image_bytes, system_prompt=PROPERTY_SYSTEM_PROMPT):
    request_body = json.dumps({
        "model": model,
        "system": system_prompt,
        "prompt": prompt,
        "images": [base64.b64encode(image_bytes).decode("ascii")],
        "format": "json",
        "stream": False,
        "options": {"temperature": 0.1, "top_p": 0.9},
        "keep_alive": "5m",
    }).encode("utf-8")
    request = Request(OLLAMA_GENERATE_URL, data=request_body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urlopen(request, timeout=180) as response:
            raw = response.read(MAX_OLLAMA_RESPONSE_BYTES + 1)
    except (URLError, HTTPError, TimeoutError, OSError) as exc:
        raise RuntimeError("Could not reach local vision model in Ollama at 127.0.0.1:11434. Confirm gemma3:4b is installed and supports images.") from exc
    if len(raw) > MAX_OLLAMA_RESPONSE_BYTES:
        raise RuntimeError("Local vision model response exceeded the 2 MB safety limit")
    try:
        envelope = json.loads(raw.decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise RuntimeError("Local Ollama returned an invalid vision response envelope") from exc
    if not isinstance(envelope, dict) or envelope.get("error"):
        raise RuntimeError(f"Ollama vision error: {str(envelope.get('error', 'invalid response'))[:300] if isinstance(envelope, dict) else 'invalid response'}")
    output = envelope.get("response")
    if not isinstance(output, str) or not output.strip():
        raise RuntimeError("Local vision model returned an empty response")
    return output


def draft_property(image_base64, image_type, image_name="floor-plan", model="gemma3:4b"):
    if not isinstance(model, str) or model != "gemma3:4b":
        raise ValueError("Floor-plan image analysis currently requires the local vision model gemma3:4b")
    if not isinstance(image_type, str) or image_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise ValueError("Floor-plan analysis accepts PNG, JPEG or WebP images only")
    if not isinstance(image_name, str) or len(image_name) > 120 or "/" in image_name or "\\" in image_name:
        raise ValueError("Invalid floor-plan filename")
    if not isinstance(image_base64, str) or not image_base64 or len(image_base64) > (MAX_PROPERTY_IMAGE_BYTES * 4 // 3 + 16):
        raise ValueError("Floor-plan image is missing or exceeds the 6 MB limit")
    try:
        image_bytes = base64.b64decode(image_base64, validate=True)
    except (ValueError, base64.binascii.Error) as exc:
        raise ValueError("Floor-plan image encoding is invalid") from exc
    if not image_bytes or len(image_bytes) > MAX_PROPERTY_IMAGE_BYTES:
        raise ValueError("Floor-plan image must be between 1 byte and 6 MB")
    valid_signature = (
        image_type == "image/png" and image_bytes.startswith(b"\x89PNG\r\n\x1a\n")
        or image_type == "image/jpeg" and image_bytes.startswith(b"\xff\xd8\xff")
        or image_type == "image/webp" and image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP"
    )
    if not valid_signature:
        raise ValueError("Image bytes do not match the declared PNG/JPEG/WebP type")
    prompt = (
        f"Analyze the floor-plan image named {image_name!r}. "
        "Return normalized room polygons only. Coordinates must be relative to the complete image, "
        "with the top-left corner at (0,0) and bottom-right at (1,1). "
        "Do not infer scale or doors/windows."
    )
    raw_output = call_ollama_vision(prompt, model, image_bytes)
    try:
        payload = json.loads(raw_output)
    except json.JSONDecodeError as exc:
        raise RuntimeError("Local vision model output was not valid JSON") from exc
    if not isinstance(payload, dict) or set(payload) - {"rooms", "warnings"}:
        raise RuntimeError("Local vision model returned an unsupported proposal schema")
    rooms = _validate_room_proposals(payload.get("rooms"))
    model_warnings = payload.get("warnings", [])
    warnings = [str(item)[:200] for item in model_warnings[:5] if isinstance(item, str)] if isinstance(model_warnings, list) else []
    warnings.extend([
        "AI-suggested room outlines. Review every boundary against the source image before accepting.",
        "No metric scale, wall thickness, wall height, doors, windows, materials or unseen surfaces were inferred."
    ])
    return {"schemaVersion": 1, "source": "ollama-local-vision", "model": model, "rooms": rooms, "warnings": warnings}



def draft_from_image(image_base64, image_type, image_name="design-image", model="gemma3:4b", reference_dimension_mm=None):
    """Turn a user-selected design image into a reviewable primitive assembly draft."""
    if model != "gemma3:4b":
        raise ValueError("Image-to-3D drafting currently requires the local vision model gemma3:4b")
    if not isinstance(image_type, str) or image_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise ValueError("Image drafting accepts PNG, JPEG or WebP images only")
    if not isinstance(image_name, str) or not image_name.strip() or len(image_name) > 120 or "/" in image_name or "\\" in image_name:
        raise ValueError("Invalid design image filename")
    if reference_dimension_mm is not None:
        if isinstance(reference_dimension_mm, bool) or not isinstance(reference_dimension_mm, (int, float)) or not math.isfinite(reference_dimension_mm) or not 0.01 <= reference_dimension_mm <= 100000:
            raise ValueError("Reference dimension must be between 0.01 and 100000 millimetres")
        reference_dimension_mm = float(reference_dimension_mm)
    if not isinstance(image_base64, str) or not image_base64 or len(image_base64) > (MAX_PROPERTY_IMAGE_BYTES * 4 // 3 + 16):
        raise ValueError("Design image is missing or exceeds the 6 MB limit")
    try:
        image_bytes = base64.b64decode(image_base64, validate=True)
    except (ValueError, base64.binascii.Error) as exc:
        raise ValueError("Design image encoding is invalid") from exc
    if not image_bytes or len(image_bytes) > MAX_PROPERTY_IMAGE_BYTES:
        raise ValueError("Design image must be between 1 byte and 6 MB")
    valid_signature = (
        image_type == "image/png" and image_bytes.startswith(b"\x89PNG\r\n\x1a\n")
        or image_type == "image/jpeg" and image_bytes.startswith(b"\xff\xd8\xff")
        or image_type == "image/webp" and image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP"
    )
    if not valid_signature:
        raise ValueError("Image bytes do not match the declared PNG/JPEG/WebP type")
    scale_note = (
        f"The user supplied the longest overall bounding-box extent of {reference_dimension_mm:g} mm. "
        "Use it to scale the complete model extent and clearly warn that all individual dimensions remain approximate."
        if reference_dimension_mm is not None
        else "No known physical dimension was supplied. Keep consistent relative units and mark the scale as uncalibrated."
    )
    prompt = (
        f"Interpret the image named {image_name!r} as a preliminary mechanical design concept. "
        f"{scale_note} Return only the required parts JSON. "
        "Use only visible components and simple primitives. Add warnings for ambiguous or occluded geometry."
    )
    raw_output = call_ollama_vision(prompt, model, image_bytes, IMAGE_DRAFT_SYSTEM_PROMPT)
    try:
        payload = json.loads(raw_output)
    except json.JSONDecodeError as exc:
        raise RuntimeError("Local vision model output was not valid JSON") from exc
    if not isinstance(payload, dict) or set(payload) - {"parts", "warnings"}:
        raise RuntimeError("Local vision model returned an unsupported mechanical draft schema")
    parts = validate_parts(payload.get("parts"))
    model_warnings = payload.get("warnings", [])
    warnings = [str(item)[:200] for item in model_warnings[:5] if isinstance(item, str)] if isinstance(model_warnings, list) else []
    warnings.extend([
        "Image-derived concept geometry is approximate. Review every component and correct the model manually.",
        "No hidden geometry, holes, threads, joints, tolerances, strength or manufacturing feasibility were inferred.",
        "A supplied reference dimension calibrates only the model's estimated scale; it does not verify other dimensions."
        if reference_dimension_mm is not None
        else "Scale is uncalibrated because no known physical reference dimension was supplied."
    ])
    return {
        "schemaVersion": 1,
        "source": "ollama-local-vision",
        "model": model,
        "unitSystem": "mm" if reference_dimension_mm is not None else "unspecified",
        "referenceDimensionMm": reference_dimension_mm,
        "parts": parts,
        "warnings": warnings,
    }


def draft(prompt, model=None, base_parts=None, conversation_history=None):
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > MAX_PROMPT_CHARS:
        raise ValueError(f"Provide a prompt of 1–{MAX_PROMPT_CHARS} characters")
    normalized_base_parts = validate_parts(base_parts) if base_parts is not None else None
    normalized_history = validate_conversation_history(conversation_history)
    selected_model = model or DEFAULT_MODEL
    if not isinstance(selected_model, str) or not re.fullmatch(r"[a-zA-Z0-9._:-]{1,128}", selected_model):
        raise ValueError("Invalid local Ollama model name")
    if normalized_base_parts is None:
        raw_output = (
            call_ollama(prompt.strip(), selected_model, conversation_history=normalized_history)
            if normalized_history else call_ollama(prompt.strip(), selected_model)
        )
    else:
        raw_output = (
            call_ollama(prompt.strip(), selected_model, normalized_base_parts, normalized_history)
            if normalized_history else call_ollama(prompt.strip(), selected_model, normalized_base_parts)
        )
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


def is_allowed_request_origin(origin):
    """Allow non-browser local clients, but reject every untrusted browser origin."""
    return origin is None or origin in ALLOWED_ORIGINS


def is_json_content_type(content_type):
    """Accept JSON with optional parameters; reject form and text submissions."""
    return isinstance(content_type, str) and content_type.split(";", 1)[0].strip().lower() == "application/json"


class ModelBusyError(Exception):
    """Raised when another local inference is already consuming the model."""


def run_model_inference(operation, *args, **kwargs):
    """Permit one expensive local inference at a time; fail fast under contention."""
    if not MODEL_INFERENCE_SEMAPHORE.acquire(blocking=False):
        raise ModelBusyError("A local AI request is already running. Wait for it to finish and try again.")
    try:
        return operation(*args, **kwargs)
    finally:
        MODEL_INFERENCE_SEMAPHORE.release()


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        origin = self.headers.get("Origin")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "600")
            if self.headers.get("Access-Control-Request-Private-Network", "").lower() == "true":
                self.send_header("Access-Control-Allow-Private-Network", "true")

    def respond(self, status, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        origin = self.headers.get("Origin")
        if not is_allowed_request_origin(origin):
            return self.respond(403, {"error": "Untrusted request origin"})
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path == "/health":
            return self.respond(200, {"status": "ok", "adapter": "ollama-local", "defaultModel": DEFAULT_MODEL})
        self.respond(404, {"error": "Not found"})

    def do_POST(self):
        origin = self.headers.get("Origin")
        if not is_allowed_request_origin(origin):
            return self.respond(403, {"error": "Untrusted request origin"})
        if not is_json_content_type(self.headers.get("Content-Type", "")):
            return self.respond(415, {"error": "Content-Type must be application/json"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if self.path == "/draft":
                if not 0 < size <= MAX_REQUEST_BYTES:
                    raise ValueError("Invalid request size")
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict) or set(data) - {"prompt", "model", "base_parts", "conversation_history"}:
                    raise ValueError("Expected JSON object with prompt, model and optional base_parts and conversation_history")
                if "conversation_history" in data:
                    result = run_model_inference(draft, data.get("prompt"), data.get("model"), data.get("base_parts"), data.get("conversation_history"))
                else:
                    result = run_model_inference(draft, data.get("prompt"), data.get("model"), data.get("base_parts"))
                return self.respond(200, result)
            if self.path == "/image/draft":
                if not 0 < size <= MAX_PROPERTY_REQUEST_BYTES:
                    raise ValueError("Invalid design-image request size")
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict) or set(data) - {"image_base64", "image_type", "image_name", "model", "reference_dimension_mm"}:
                    raise ValueError("Expected image_base64, image_type, optional image_name, model and reference_dimension_mm")
                result = run_model_inference(
                    draft_from_image,
                    data.get("image_base64"),
                    data.get("image_type"),
                    data.get("image_name", "design-image"),
                    data.get("model", "gemma3:4b"),
                    data.get("reference_dimension_mm")
                )
                return self.respond(200, result)
            if self.path == "/property/draft":
                if not 0 < size <= MAX_PROPERTY_REQUEST_BYTES:
                    raise ValueError("Invalid property-analysis request size")
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict) or set(data) - {"image_base64", "image_type", "image_name", "model"}:
                    raise ValueError("Expected image_base64, image_type, optional image_name and model")
                result = run_model_inference(draft_property, data.get("image_base64"), data.get("image_type"), data.get("image_name", "floor-plan"), data.get("model", "gemma3:4b"))
                return self.respond(200, result)
            return self.respond(404, {"error": "Not found"})
        except ModelBusyError as exc:
            self.respond(429, {"error": str(exc)})
        except (ValueError, UnicodeError) as exc:
            self.respond(400, {"error": str(exc)})
        except RuntimeError as exc:
            self.respond(503, {"error": str(exc)})


if __name__ == "__main__":
    print(f"Holo Studio local draft service on http://127.0.0.1:8000 (Ollama model: {DEFAULT_MODEL})")
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
