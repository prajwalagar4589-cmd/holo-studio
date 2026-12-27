import base64
import json
import unittest
from unittest.mock import patch

import scene_service
from scene_service import OLLAMA_GENERATE_URL, call_ollama, draft, validate_parts


VALID_MODEL_JSON = json.dumps({
    "parts": [
        {"id": "housing", "size": [2.0, 20.0, 2.0], "position": [0, 0, 0], "color": "#246b9c", "material": "ABS"},
        {"id": "shaft", "size": [0.8, 15.0, 0.8], "position": [0, -17.5, 0], "color": "#b8c1c8", "material": "Stainless steel"}
    ],
    "warnings": ["Illustrative clearances only."]
})


class OllamaTransportTests(unittest.TestCase):
    @patch("scene_service.urlopen")
    def test_calls_only_local_ollama_json_endpoint(self, urlopen):
        class Response:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def read(self, _limit):
                return json.dumps({"response": VALID_MODEL_JSON}).encode("utf-8")

        urlopen.return_value = Response()
        output = call_ollama("Create a spacer", "gemma3:4b")
        self.assertEqual(output, VALID_MODEL_JSON)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, OLLAMA_GENERATE_URL)
        self.assertEqual(OLLAMA_GENERATE_URL, "http://127.0.0.1:11434/api/generate")
        body = json.loads(request.data)
        self.assertEqual(body["model"], "gemma3:4b")
        self.assertEqual(body["format"], "json")
        self.assertFalse(body["stream"])
        self.assertIn("box", body["system"])
        self.assertEqual(urlopen.call_args.kwargs["timeout"], 120)


class DraftTests(unittest.TestCase):
    @patch("scene_service.call_ollama", return_value=VALID_MODEL_JSON)
    def test_generic_mechanical_draft_uses_local_ollama(self, ollama):
        result = draft("Design a small two-part shaft coupling", "gemma3:4b")
        self.assertEqual(result["schemaVersion"], 1)
        self.assertEqual(result["source"], "ollama-local")
        self.assertEqual(result["model"], "gemma3:4b")
        self.assertEqual([part["id"] for part in result["parts"]], ["housing", "shaft"])
        self.assertTrue(any("independently verify" in warning for warning in result["warnings"]))
        ollama.assert_called_once_with("Design a small two-part shaft coupling", "gemma3:4b")

    @patch("scene_service.call_ollama", return_value=VALID_MODEL_JSON)
    def test_default_model_is_used_when_unspecified(self, ollama):
        result = draft("Create a bearing spacer")
        self.assertEqual(result["model"], "llama3.1:latest")
        ollama.assert_called_once()

    def test_rejects_invalid_prompts_and_model_names(self):
        for prompt in [None, "", "  ", "x" * 1001]:
            with self.assertRaises(ValueError):
                draft(prompt)
        with self.assertRaises(ValueError):
            draft("Create a bracket", "../remote")


    def test_accepts_supported_basic_primitives(self):
        parts = [
            {"id": "frustum", "shape": "frustum", "size": [2, 4, 1], "position": [0, 0, 0], "color": "#ffffff"},
            {"id": "cylinder", "shape": "cylinder", "size": [2, 4, 2], "position": [0, 0, 0], "color": "#ffffff"},
            {"id": "box", "shape": "box", "size": [2, 4, 6], "position": [0, 0, 0], "color": "#ffffff"},
            {"id": "sphere", "shape": "sphere", "size": [3, 3, 3], "position": [0, 0, 0], "color": "#ffffff"}
        ]
        normalized = validate_parts(parts)
        self.assertEqual([part["shape"] for part in normalized], ["frustum", "cylinder", "box", "sphere"])

    def test_rejects_inconsistent_cylinder_and_sphere_dimensions(self):
        invalid = [
            {"id": "bad-cylinder", "shape": "cylinder", "size": [2, 4, 3], "position": [0, 0, 0], "color": "#ffffff"},
            {"id": "bad-sphere", "shape": "sphere", "size": [2, 3, 2], "position": [0, 0, 0], "color": "#ffffff"},
            {"id": "bad-shape", "shape": "torus", "size": [2, 4, 2], "position": [0, 0, 0], "color": "#ffffff"}
        ]
        for part in invalid:
            with self.assertRaises(ValueError):
                validate_parts([part])

    def test_rejects_invalid_model_geometry(self):
        invalid = [
            [{"id": "bad id", "size": [1, 2, 3], "position": [0, 0, 0], "color": "#ffffff"}],
            [{"id": "duplicate", "size": [1, 2, 3], "position": [0, 0, 0], "color": "#ffffff"},
             {"id": "duplicate", "size": [1, 2, 3], "position": [0, 0, 0], "color": "#ffffff"}],
            [{"id": "bad-size", "size": [1, 0, 3], "position": [0, 0, 0], "color": "#ffffff"}],
            [{"id": "bad-color", "size": [1, 2, 3], "position": [0, 0, 0], "color": "blue"}],
            [{"id": "bad-material", "size": [1, 2, 3], "position": [0, 0, 0], "color": "#ffffff", "material": "Unobtainium"}],
            [{"id": "bad-field", "size": [1, 2, 3], "position": [0, 0, 0], "color": "#ffffff", "script": "run me"}],
        ]
        for parts in invalid:
            with self.assertRaises(ValueError):
                validate_parts(parts)

    @patch("scene_service.call_ollama", return_value="not json")
    def test_rejects_non_json_model_output(self, _ollama):
        with self.assertRaises(RuntimeError):
            draft("Create a mounting bracket")

    @patch("scene_service.call_ollama", side_effect=RuntimeError("Ollama unavailable"))
    def test_surfaces_local_model_unavailable(self, _ollama):
        with self.assertRaisesRegex(RuntimeError, "Ollama unavailable"):
            draft("Create a mounting bracket")


if __name__ == "__main__":
    unittest.main()

class RevisionDraftTests(unittest.TestCase):
    @patch("scene_service.call_ollama", return_value=VALID_MODEL_JSON)
    def test_revision_passes_validated_existing_parts_to_local_model(self, ollama):
        base_parts = [
            {"id": "old_housing", "size": [2, 20, 2], "position": [0, 0, 0], "color": "#246b9c", "material": "ABS"}
        ]
        result = draft("Add a spring and a clicker", "gemma3:4b", base_parts)
        self.assertEqual(result["schemaVersion"], 1)
        self.assertEqual(result["model"], "gemma3:4b")
        self.assertTrue(any("existing concept" in warning for warning in result["warnings"]))
        ollama.assert_called_once()
        call_args = ollama.call_args.args
        self.assertEqual(call_args[0:2], ("Add a spring and a clicker", "gemma3:4b"))
        self.assertEqual(call_args[2][0]["size"], [2.0, 20.0, 2.0])

    @patch("scene_service.call_ollama", return_value=VALID_MODEL_JSON)
    def test_revision_rejects_unsafe_base_parts_before_model_call(self, ollama):
        invalid = [{"id": "../unsafe", "size": [1, 2, 3], "position": [0, 0, 0], "color": "#ffffff"}]
        with self.assertRaises(ValueError):
            draft("Refine the housing", "gemma3:4b", invalid)
        ollama.assert_not_called()

    @patch("scene_service.urlopen")
    def test_revision_prompt_contains_existing_assembly_context(self, urlopen):
        class Response:
            def __enter__(self):
                return self
            def __exit__(self, *_args):
                return False
            def read(self, _limit):
                return json.dumps({"response": VALID_MODEL_JSON}).encode("utf-8")

        urlopen.return_value = Response()
        base_parts = [
            {"id": "housing", "size": [2, 20, 2], "position": [0, 0, 0], "color": "#246b9c", "material": "ABS"}
        ]
        call_ollama("Add a spring", "gemma3:4b", base_parts)
        body = json.loads(urlopen.call_args.args[0].data)
        self.assertIn("Existing parts JSON", body["prompt"])
        self.assertIn('"id":"housing"', body["prompt"])
        self.assertIn("Add a spring", body["prompt"])

class LocalVisionPropertyTests(unittest.TestCase):
    PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"mock-image-payload"
    VALID_ROOMS = {
        "rooms": [
            {"id": "living_room", "name": "Living room", "polygon": [[0.1, 0.1], [0.8, 0.1], [0.8, 0.7], [0.1, 0.7]]}
        ],
        "warnings": ["Some wall edges are unclear."]
    }

    @patch("scene_service.call_ollama_vision", return_value=json.dumps(VALID_ROOMS))
    def test_local_vision_returns_normalized_room_proposals(self, vision):
        encoded = base64.b64encode(self.PNG_BYTES).decode("ascii")
        result = scene_service.draft_property(encoded, "image/png", "flat-plan.png")
        self.assertEqual(result["source"], "ollama-local-vision")
        self.assertEqual(result["model"], "gemma3:4b")
        self.assertEqual(result["rooms"][0]["id"], "living_room")
        self.assertTrue(any("Review every boundary" in warning for warning in result["warnings"]))
        vision.assert_called_once()

    @patch("scene_service.call_ollama_vision")
    def test_local_vision_rejects_wrong_signature_before_model_call(self, vision):
        encoded = base64.b64encode(b"not-a-png").decode("ascii")
        with self.assertRaises(ValueError):
            scene_service.draft_property(encoded, "image/png", "plan.png")
        vision.assert_not_called()

    @patch("scene_service.call_ollama_vision")
    def test_local_vision_rejects_invalid_polygon_coordinates(self, vision):
        invalid = {"rooms": [{"id": "room", "name": "Room", "polygon": [[0, 0], [1.2, 0], [0, 1]]}]}
        vision.return_value = json.dumps(invalid)
        encoded = base64.b64encode(self.PNG_BYTES).decode("ascii")
        with self.assertRaises(ValueError):
            scene_service.draft_property(encoded, "image/png", "plan.png")

    @patch("scene_service.urlopen")
    def test_vision_request_sends_image_to_loopback_ollama(self, urlopen):
        class Response:
            def __enter__(self):
                return self
            def __exit__(self, *_args):
                return False
            def read(self, _limit):
                return json.dumps({"response": json.dumps(LocalVisionPropertyTests.VALID_ROOMS)}).encode("utf-8")

        urlopen.return_value = Response()
        scene_service.call_ollama_vision("Read this plan", "gemma3:4b", self.PNG_BYTES)
        body = json.loads(urlopen.call_args.args[0].data)
        self.assertEqual(body["model"], "gemma3:4b")
        self.assertEqual(base64.b64decode(body["images"][0]), self.PNG_BYTES)
        self.assertIn("normalized image coordinates", body["system"].lower())

class PrimitiveShapesTest(unittest.TestCase):
    def test_plate_shaft_hole(self):
        parts=[
            {"id":"plate","shape":"plate","size":[4,0.5,3],"position":[0,0,0],"color":"#ffffff"},
            {"id":"shaft","shape":"shaft","size":[1,3,1],"position":[0,2,0],"color":"#ffffff"},
            {"id":"hole1","shape":"hole","size":[0.5,0.5,0.5],"position":[0,0,0],"color":"#ff0000","host":"plate"},
        ]
        n=validate_parts(parts)
        self.assertEqual([p["shape"] for p in n],["plate","shaft","hole"])
    def test_bad_plate_and_outside_hole_rejected(self):
        with self.assertRaises(ValueError):
            validate_parts([{"id":"plate","shape":"plate","size":[1,1,1],"position":[0,0,0],"color":"#ffffff"}])
        with self.assertRaises(ValueError):
            validate_parts([
                {"id":"plate","shape":"plate","size":[4,0.5,3],"position":[0,0,0],"color":"#ffffff"},
                {"id":"hole1","shape":"hole","size":[0.5,0.5,0.5],"position":[9,0,0],"color":"#ff0000","host":"plate"},
            ])

class SlotPrimitiveTest(unittest.TestCase):
    def test_slot_valid_and_bad_rejected(self):
        parts=[
            {"id":"plate","shape":"plate","size":[4,0.5,3],"position":[0,0,0],"color":"#ffffff"},
            {"id":"slot1","shape":"slot","size":[0.5,2,0.5],"position":[0,0,0],"color":"#ff0000","host":"plate"},
        ]
        n=validate_parts(parts)
        self.assertEqual(n[1]["shape"],"slot")
        with self.assertRaises(ValueError):
            validate_parts([{"id":"s","shape":"slot","size":[1,0.5,1],"position":[0,0,0],"color":"#ff0000","host":"plate"}])



class RequestBoundaryTests(unittest.TestCase):
    def test_allows_only_explicit_browser_origins_and_local_cli(self):
        for origin in scene_service.ALLOWED_ORIGINS:
            with self.subTest(origin=origin):
                self.assertTrue(scene_service.is_allowed_request_origin(origin))
        for origin in ("https://attacker.example", "null", "http://localhost:9999"):
            with self.subTest(origin=origin):
                self.assertFalse(scene_service.is_allowed_request_origin(origin))
        self.assertTrue(scene_service.is_allowed_request_origin(None))

    def test_json_content_type_parser(self):
        self.assertTrue(scene_service.is_json_content_type("application/json"))
        self.assertTrue(scene_service.is_json_content_type("Application/JSON; charset=utf-8"))
        for value in ("", "text/plain", "application/x-www-form-urlencoded", "multipart/form-data", None):
            with self.subTest(value=value):
                self.assertFalse(scene_service.is_json_content_type(value))


class LocalApiHttpBoundaryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from threading import Thread
        from http.server import ThreadingHTTPServer
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), scene_service.Handler)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.port = cls.server.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def post(self, body, headers):
        from http.client import HTTPConnection
        connection = HTTPConnection("127.0.0.1", self.port, timeout=3)
        try:
            connection.request("POST", "/draft", body=body, headers=headers)
            response = connection.getresponse()
            payload = json.loads(response.read().decode("utf-8"))
            return response.status, payload, response.headers
        finally:
            connection.close()

    def test_rejects_untrusted_origin_before_model_invocation(self):
        with patch("scene_service.draft") as model:
            status, payload, _headers = self.post(
                json.dumps({"prompt": "Create a spacer"}),
                {"Content-Type": "application/json", "Origin": "https://attacker.example"}
            )
        self.assertEqual(status, 403)
        self.assertEqual(payload["error"], "Untrusted request origin")
        model.assert_not_called()

    def test_rejects_form_encoded_request_before_model_invocation(self):
        with patch("scene_service.draft") as model:
            status, payload, _headers = self.post(
                "prompt=Create+a+spacer",
                {"Content-Type": "application/x-www-form-urlencoded", "Origin": "http://127.0.0.1:5173"}
            )
        self.assertEqual(status, 415)
        self.assertEqual(payload["error"], "Content-Type must be application/json")
        model.assert_not_called()

    def test_accepts_trusted_json_browser_request_and_security_headers(self):
        with patch("scene_service.draft", return_value={"parts": [], "warnings": []}) as model:
            status, payload, headers = self.post(
                json.dumps({"prompt": "Create a spacer"}),
                {"Content-Type": "application/json; charset=utf-8", "Origin": "http://127.0.0.1:5173"}
            )
        self.assertEqual(status, 200)
        self.assertEqual(payload["parts"], [])
        model.assert_called_once_with("Create a spacer", None, None)
        self.assertEqual(headers.get("Cache-Control"), "no-store")
        self.assertEqual(headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(headers.get("Access-Control-Allow-Origin"), "http://127.0.0.1:5173")

    def test_accepts_originless_local_json_client(self):
        with patch("scene_service.draft", return_value={"parts": [], "warnings": []}) as model:
            status, _payload, _headers = self.post(
                json.dumps({"prompt": "Create a spacer"}),
                {"Content-Type": "application/json"}
            )
        self.assertEqual(status, 200)
        model.assert_called_once_with("Create a spacer", None, None)

    def test_returns_429_when_inference_slot_is_occupied(self):
        from threading import BoundedSemaphore
        busy_slot = BoundedSemaphore(1)
        self.assertTrue(busy_slot.acquire(blocking=False))
        try:
            with patch.object(scene_service, "MODEL_INFERENCE_SEMAPHORE", busy_slot):
                status, payload, _headers = self.post(
                    json.dumps({"prompt": "Create a spacer"}),
                    {"Content-Type": "application/json", "Origin": "http://127.0.0.1:5173"}
                )
        finally:
            busy_slot.release()
        self.assertEqual(status, 429)
        self.assertIn("already running", payload["error"])


class InferenceConcurrencyTests(unittest.TestCase):
    def test_inference_slot_released_after_success_and_failure(self):
        self.assertEqual(scene_service.run_model_inference(lambda value: value + 1, 4), 5)
        with self.assertRaisesRegex(RuntimeError, "model failed"):
            scene_service.run_model_inference(lambda: (_ for _ in ()).throw(RuntimeError("model failed")))
        self.assertEqual(scene_service.run_model_inference(lambda: "available"), "available")

    def test_rejects_concurrent_inference_without_blocking(self):
        self.assertTrue(scene_service.MODEL_INFERENCE_SEMAPHORE.acquire(blocking=False))
        try:
            with self.assertRaises(scene_service.ModelBusyError):
                scene_service.run_model_inference(lambda: "must not run")
        finally:
            scene_service.MODEL_INFERENCE_SEMAPHORE.release()
        self.assertEqual(scene_service.run_model_inference(lambda: "available"), "available")
