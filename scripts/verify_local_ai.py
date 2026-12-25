#!/usr/bin/env python3
"""Verify real local Ollama text, conversational and image-to-3D workflows."""
import argparse
import base64
import json
import mimetypes
import math
import re
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ALLOWED_SHAPES = {"frustum", "cylinder", "box", "sphere"}
MAX_IMAGE_BYTES = 6 * 1024 * 1024


def request_json(url, payload=None, timeout=180):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    request = Request(url, data=data, headers={"Content-Type": "application/json"} if data else {}, method="POST" if data else "GET")
    try:
        with urlopen(request, timeout=timeout) as response:
            raw = response.read(2 * 1024 * 1024 + 1)
    except (HTTPError, URLError, TimeoutError, OSError) as exc:
        raise RuntimeError(f"Request failed for {url}: {exc}") from exc
    if len(raw) > 2 * 1024 * 1024:
        raise RuntimeError("Local service response exceeded 2 MB")
    try:
        return json.loads(raw.decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"Local service returned invalid JSON from {url}") from exc


def validate_draft(result, label):
    if not isinstance(result, dict) or result.get("schemaVersion") != 1:
        raise RuntimeError(f"{label}: response schemaVersion must be 1")
    parts = result.get("parts")
    if not isinstance(parts, list) or not 1 <= len(parts) <= 1000:
        raise RuntimeError(f"{label}: expected 1 to 1000 parts")
    ids = set()
    for part in parts:
        if not isinstance(part, dict):
            raise RuntimeError(f"{label}: each part must be an object")
        part_id = part.get("id")
        if not isinstance(part_id, str) or not part_id or part_id in ids:
            raise RuntimeError(f"{label}: part IDs must be unique non-empty strings")
        ids.add(part_id)
        if part.get("shape", "frustum") not in ALLOWED_SHAPES:
            raise RuntimeError(f"{label}: unsupported shape in {part_id}")
        for key in ("size", "position"):
            vector = part.get(key)
            if not isinstance(vector, list) or len(vector) != 3:
                raise RuntimeError(f"{label}: {part_id}.{key} must contain three values")
            if any(not isinstance(value, (int, float)) or isinstance(value, bool) or not math.isfinite(value) for value in vector):
                raise RuntimeError(f"{label}: {part_id}.{key} contains a non-finite numeric value")
        if any(value <= 0 for value in part["size"]):
            raise RuntimeError(f"{label}: {part_id} has a non-positive dimension")
        if not isinstance(part.get("color"), str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", part["color"]):
            raise RuntimeError(f"{label}: {part_id} has an invalid color")
        if part.get("shape") == "cylinder" and abs(part["size"][0] - part["size"][2]) > 1e-9:
            raise RuntimeError(f"{label}: {part_id} has inconsistent cylinder diameters")
        if part.get("shape") == "sphere" and (abs(part["size"][0] - part["size"][1]) > 1e-9 or abs(part["size"][1] - part["size"][2]) > 1e-9):
            raise RuntimeError(f"{label}: {part_id} has inconsistent sphere dimensions")
    return parts


def verify(args):
    base = args.service_url.rstrip("/")
    health = request_json(base + "/health")
    if health.get("status") != "ok":
        raise RuntimeError("Local Holo Studio companion health check failed")
    print("PASS local companion health")

    tags = request_json(args.ollama_url.rstrip("/") + "/api/tags")
    installed = {item.get("name") for item in tags.get("models", []) if isinstance(item, dict)}
    for model in (args.text_model, args.vision_model):
        if model not in installed:
            raise RuntimeError(f"Required local Ollama model is not installed: {model}")
    print(f"PASS local Ollama models: {args.text_model}, {args.vision_model}")

    initial_prompt = "Create a simple two-part shaft coupling with a housing and shaft."
    initial = request_json(base + "/draft", {
        "prompt": initial_prompt,
        "model": args.text_model,
        "conversation_history": []
    })
    initial_parts = validate_draft(initial, "text-to-3D")
    print(f"PASS text-to-3D: {len(initial_parts)} validated components")

    summary = "The accepted draft contains " + ", ".join(part["id"] for part in initial_parts[:12]) + "."
    revision = request_json(base + "/draft", {
        "prompt": "Add a spring between the housing and shaft while preserving the existing assembly.",
        "model": args.text_model,
        "base_parts": initial_parts,
        "conversation_history": [
            {"role": "user", "content": initial_prompt},
            {"role": "assistant", "content": summary}
        ]
    })
    revised_parts = validate_draft(revision, "conversational refinement")
    print(f"PASS conversational refinement: {len(revised_parts)} validated components")

    image_path = Path(args.image).expanduser().resolve()
    if not image_path.is_file():
        raise RuntimeError(f"Image file does not exist: {image_path}")
    image_bytes = image_path.read_bytes()
    if not 0 < len(image_bytes) <= MAX_IMAGE_BYTES:
        raise RuntimeError("Image must be between 1 byte and 6 MB")
    media_type, _ = mimetypes.guess_type(image_path.name)
    if media_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise RuntimeError("Image must be PNG, JPEG or WebP")
    image_payload = {
        "image_base64": base64.b64encode(image_bytes).decode("ascii"),
        "image_type": media_type,
        "image_name": image_path.name,
        "model": args.vision_model
    }
    if args.reference_dimension_mm is not None:
        image_payload["reference_dimension_mm"] = args.reference_dimension_mm
    image_result = request_json(base + "/image/draft", image_payload)
    image_parts = validate_draft(image_result, "image-to-3D")
    expected_units = "mm" if args.reference_dimension_mm is not None else "unspecified"
    if image_result.get("unitSystem") != expected_units:
        raise RuntimeError(f"Image-to-3D scale mode mismatch: expected {expected_units}")
    print(f"PASS image-to-3D: {len(image_parts)} validated components; units={expected_units}")
    print("All local AI smoke checks passed. Geometry is approximate and requires human review.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--service-url", default="http://127.0.0.1:8000")
    parser.add_argument("--ollama-url", default="http://127.0.0.1:11434")
    parser.add_argument("--text-model", default="llama3.1:latest")
    parser.add_argument("--vision-model", default="gemma3:4b")
    parser.add_argument("--image", required=True, help="A representative PNG, JPEG or WebP mechanical sketch/drawing")
    parser.add_argument("--reference-dimension-mm", type=float, help="Known longest overall bounding-box extent in millimetres")
    args = parser.parse_args()
    try:
        verify(args)
    except (RuntimeError, ValueError, OSError) as exc:
        print(f"FAIL {exc}", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
