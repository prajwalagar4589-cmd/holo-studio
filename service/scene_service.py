"""Dependency-free local draft service for the current nine-part pen concept.
This deterministic template is a fallback/test fixture, not generative AI.
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PEN = [
 dict(id="barrel",label="Outer barrel",shape="cylinder",size=[.30,2.80,.30],position=[0,.02,0],color="#2678a8",material="ABS plastic",density=1.04,costPerCm3=.18,explode=[0,1.2,0],notes="Main structural shell."),
 dict(id="grip",label="Grip sleeve",shape="cylinder",size=[.34,.72,.34],position=[0,-.62,0],color="#173f59",material="TPU rubber",density=1.20,costPerCm3=.42,explode=[-.5,-.25,0],notes="Textured grip zone."),
 dict(id="cap",label="Top cap",shape="cylinder",size=[.29,.38,.29],position=[0,1.61,0],color="#3b9ac8",material="ABS plastic",density=1.04,costPerCm3=.18,explode=[0,.9,0],notes="Removable top cap."),
 dict(id="clicker",label="Click button",shape="cylinder",size=[.14,.22,.14],position=[0,1.91,0],color="#d8a94c",material="POM plastic",density=1.41,costPerCm3=.32,explode=[.55,1.35,0],notes="Button geometry is illustrative."),
 dict(id="clip",label="Pocket clip",shape="box",size=[.075,1.10,.12],position=[.19,1.03,0],color="#b9c7d0",material="Stainless steel",density=7.90,costPerCm3=1.80,explode=[.75,.75,0],notes="Clip simplified to a plate."),
 dict(id="refill",label="Ink refill",shape="cylinder",size=[.075,2.30,.075],position=[0,-.08,0],color="#d9e8ef",material="Polypropylene",density=.90,costPerCm3=.16,explode=[-.9,0,0],notes="Inner refill tube."),
 dict(id="reservoir",label="Ink reservoir",shape="cylinder",size=[.055,1.62,.055],position=[0,-.17,0],color="#75b9d4",material="Polypropylene",density=.90,costPerCm3=.16,explode=[.9,-.05,0],notes="Reservoir represented as a solid tube."),
 dict(id="spring",label="Return spring",shape="helix",size=[.19,.42,.19],position=[0,1.23,0],color="#e8bd68",material="Spring steel",density=7.85,costPerCm3=1.55,explode=[0,.55,.5],notes="Visual approximation, not a spring specification."),
 dict(id="tip",label="Writing tip",shape="cone",size=[.13,.36,.13],position=[0,-1.62,0],color="#aab8c2",material="Stainless steel",density=7.90,costPerCm3=1.80,explode=[0,-1.1,0],notes="Tip geometry is illustrative.")
]

def draft(prompt):
    if not isinstance(prompt,str) or not prompt.strip() or len(prompt)>1000: raise ValueError("Provide a prompt of 1–1000 characters")
    if "pen" not in prompt.lower(): raise ValueError("Local adapter currently supports pen drafts only")
    return {"schemaVersion":1,"source":"local-template","parts":PEN,"warnings":["Illustrative geometry and dimensions; verify independently."]}

class Handler(BaseHTTPRequestHandler):
    def respond(self,status,data):
        body=json.dumps(data).encode();self.send_response(status);self.send_header("Content-Type","application/json");self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body)
    def do_GET(self):
        self.respond(200,{"status":"ok"}) if self.path=="/health" else self.respond(404,{"error":"Not found"})
    def do_POST(self):
        if self.path!="/draft": return self.respond(404,{"error":"Not found"})
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0<size<=4096: raise ValueError("Invalid request size")
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict): raise ValueError("Expected JSON object")
            self.respond(200,draft(data.get("prompt")))
        except (ValueError,UnicodeError) as exc: self.respond(400,{"error":str(exc)})

if __name__=="__main__": ThreadingHTTPServer(("127.0.0.1",8000),Handler).serve_forever()
