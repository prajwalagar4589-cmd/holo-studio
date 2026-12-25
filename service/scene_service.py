"""Local draft API and production static-file server for the Holo Studio preview."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
MAX_REQUEST_BYTES = 4096

PEN = [
    dict(id="body", size=[.28, 2.8, .28], position=[0, 0, 0], color="#246b9c"),
    dict(id="refill", size=[.09, 2.5, .09], position=[0, 0, 0], color="#dce8ee"),
    dict(id="spring", size=[.16, .35, .16], position=[0, -1.2, 0], color="#e4b85a"),
    dict(id="tip", size=[.18, .4, .18], position=[0, -1.6, 0], color="#aab9c4"),
]


def draft(prompt):
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 1000:
        raise ValueError("Provide a prompt of 1–1000 characters")
    if "pen" not in prompt.lower():
        raise ValueError("Local adapter currently supports pen drafts only")
    return {
        "schemaVersion": 1,
        "source": "local-template",
        "parts": PEN,
        "warnings": ["Illustrative dimensions; verify independently."],
    }


class Handler(SimpleHTTPRequestHandler):
    """Serve the built Vite app and the local draft API from one origin."""

    server_version = "HoloStudioPreview/0.1"

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Frame-Options", "DENY")
        super().end_headers()

    def respond(self, status, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/health":
            return self.respond(200, {"status": "ok"})
        if path.startswith("/api/"):
            return self.respond(404, {"error": "Not found"})
        if not (Path(self.directory) / "index.html").is_file():
            return self.respond(503, {"error": "Frontend build is missing; run npm run build"})
        return super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in ("/api/draft", "/draft"):
            return self.respond(404, {"error": "Not found"})
        try:
            raw_length = self.headers.get("Content-Length", "")
            if not raw_length.isdigit():
                raise ValueError("A valid Content-Length is required")
            size = int(raw_length)
            if not 0 < size <= MAX_REQUEST_BYTES:
                raise ValueError("Request must be between 1 and 4096 bytes")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("Expected a JSON object")
            return self.respond(200, draft(data.get("prompt")))
        except (ValueError, UnicodeError) as exc:
            return self.respond(400, {"error": str(exc)})


def main():
    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "0.0.0.0" if "PORT" in os.environ else "127.0.0.1")
    handler = partial(Handler, directory=str(DIST))
    server = ThreadingHTTPServer((host, port), handler)
    print(f"Holo Studio listening on http://{host}:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
