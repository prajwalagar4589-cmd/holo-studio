import json
import tempfile
import unittest
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.request import urlopen
from urllib.error import HTTPError
from unittest.mock import patch

import preview_server


class PreviewServerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "index.html").write_text("<!doctype html><title>Holo preview</title>", encoding="utf-8")
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(preview_server.PreviewHandler, directory=str(self.root)))
        self.thread = Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_address[1]}"
        self.dist_patch = patch.object(preview_server, "DIST", self.root)
        self.dist_patch.start()

    def tearDown(self):
        self.dist_patch.stop()
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temp.cleanup()

    def test_health_endpoint_is_available(self):
        with urlopen(self.base + "/health", timeout=3) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.loads(response.read()), {
                "status": "ok",
                "service": "holo-studio-browser-preview"
            })

    def test_serves_index_and_camera_permissions_over_secure_host(self):
        with urlopen(self.base + "/", timeout=3) as response:
            self.assertIn(b"Holo preview", response.read())
            self.assertEqual(response.headers.get("X-Frame-Options"), "DENY")
            self.assertEqual(response.headers.get("Permissions-Policy"), "camera=(self), microphone=(self)")

    def test_does_not_expose_cloud_api_routes(self):
        with self.assertRaises(HTTPError) as error:
            urlopen(self.base + "/api/draft", timeout=3)
        self.assertEqual(error.exception.code, 404)
        payload = json.loads(error.exception.read())
        self.assertIn("local companion", payload["error"])

    def test_rejects_path_traversal(self):
        with self.assertRaises(HTTPError) as error:
            urlopen(self.base + "/%2e%2e/secret.txt", timeout=3)
        self.assertEqual(error.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
