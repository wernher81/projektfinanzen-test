"""Isolated file server for local update scenarios; configuration is set on disk by Playwright."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
from urllib.parse import unquote, urlsplit

run = Path(sys.argv[1]).resolve()

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/observer":
            self.send_response(200)
            self.send_header("Content-Type","text/html")
            self.end_headers()
            self.wfile.write(b"<!doctype html><title>Observer</title>")
            return
        path = path.lstrip("/")
        scope, _, asset = path.partition("/")
        if not scope.isalnum():
            self.send_error(404)
            return
        try:
            settings = json.loads((run / (scope + ".json")).read_text())
            if asset == "pf-available.json" and "target" in settings:
                body = json.dumps({"target":settings["target"]}).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(body)
                return
            root = Path(settings["root"]).resolve()
            file = (root / (asset or "index.html")).resolve()
            if not file.is_relative_to(root) or asset == settings.get("missing"):
                raise FileNotFoundError
            content = file.read_bytes()
            if asset == settings.get("broken"):
                content = b"changed locally"
            elif asset == settings.get("worker"):
                content += b"\n// simulated infrastructure update"
            self.send_response(200)
            self.send_header("Content-Type",self.guess_type(str(file)))
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Length",str(len(content)))
            self.end_headers()
            if asset == settings.get("truncated"):
                self.wfile.write(content[:max(1, len(content)//2)])
                self.close_connection = True
                return
            self.wfile.write(content)
        except (OSError,ValueError,KeyError):
            self.send_error(404)

ThreadingHTTPServer(("127.0.0.1",int(sys.argv[2])),Handler).serve_forever()
