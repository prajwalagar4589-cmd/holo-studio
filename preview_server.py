"""Small, dependency-free static host for the Holo Studio browser preview."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"


class PreviewHandler(SimpleHTTPRequestHandler):
    server_version = "HoloStudioPreview/1.0"

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(self), microphone=(self)")
        path = urlsplit(self.path).path
        if path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def respond_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/health":
            return self.respond_json(200, {"status": "ok", "service": "holo-studio-browser-preview"})
        if path.startswith("/api/"):
            return self.respond_json(404, {
                "error": "AI inference is provided by the local companion at http://127.0.0.1:8000."
            })
        if not (DIST / "index.html").is_file():
            return self.respond_json(503, {"error": "Frontend build is missing"})
        candidate = (DIST / path.lstrip("/")).resolve()
        try:
            candidate.relative_to(DIST.resolve())
        except ValueError:
            return self.respond_json(404, {"error": "Not found"})
        if path != "/" and not candidate.exists() and "text/html" in self.headers.get("Accept", ""):
            self.path = "/index.html"
        return super().do_GET()


def main():
    port = int(os.environ.get("PORT", "10000"))
    host = os.environ.get("HOST", "0.0.0.0")
    if not (DIST / "index.html").is_file():
        raise SystemExit("Frontend build is missing; build the Vite application first.")
    server = ThreadingHTTPServer((host, port), partial(PreviewHandler, directory=str(DIST)))
    print(f"Holo Studio browser preview listening on {host}:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
