"""Local, dependency-free draft service. No external model calls are made."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PEN = [
    dict(id="body", size=[.28,2.8,.28], position=[0,0,0], color="#246b9c"),
    dict(id="refill", size=[.09,2.5,.09], position=[0,0,0], color="#dce8ee"),
    dict(id="spring", size=[.16,.35,.16], position=[0,-1.2,0], color="#e4b85a"),
    dict(id="tip", size=[.18,.4,.18], position=[0,-1.6,0], color="#aab9c4"),
]

def draft(prompt):
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 1000:
        raise ValueError("Provide a prompt of 1–1000 characters")
    if "pen" not in prompt.lower():
        raise ValueError("Local adapter currently supports pen drafts only")
    return {"schemaVersion": 1, "source": "local-template", "parts": PEN,
            "warnings": ["Illustrative dimensions; verify independently."]}

class Handler(BaseHTTPRequestHandler):
    def respond(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.respond(200, {"status": "ok"}) if self.path == "/health" else self.respond(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/draft":
            return self.respond(404, {"error": "Not found"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 4096:
                raise ValueError("Invalid request size")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("Expected JSON object")
            self.respond(200, draft(data.get("prompt")))
        except (ValueError, UnicodeError) as exc:
            self.respond(400, {"error": str(exc)})

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
