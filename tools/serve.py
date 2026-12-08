# -*- coding: utf-8 -*-
"""
DemoEarth 本地预览服务器 + 帧/文件接收器。

用法:
    python tools/serve.py            # 默认端口 8848
    python tools/serve.py 9000

功能:
    GET  /*            静态文件（项目根目录）
    POST /__frame      接收 {name, dataURL} 帧截图，写入 capture/<name>.jpg
    POST /__save       接收 {name, base64} 二进制（MP4 等），写入 out/<name>
    GET  /__ping       健康检查
"""
import base64
import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)


class Handler(SimpleHTTPRequestHandler):
    # Windows registry MIME mappings may label JavaScript as text/plain.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript'}

    def log_message(self, fmt, *args):
        sys.stderr.write("%s\n" % (fmt % args))

    def _read_json(self):
        n = int(self.headers.get("Content-Length", 0))
        return json.loads(self.rfile.read(n).decode("utf-8"))

    def _reply(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            payload = self._read_json()
        except Exception as exc:  # noqa: BLE001
            return self._reply({"ok": False, "error": "bad json: %s" % exc}, 400)

        name = os.path.basename(payload.get("name", "unnamed"))
        raw = payload.get("dataURL") or payload.get("base64") or ""
        if "," in raw and raw.startswith("data:"):
            raw = raw.split(",", 1)[1]
        try:
            blob = base64.b64decode(raw)
        except Exception as exc:  # noqa: BLE001
            return self._reply({"ok": False, "error": "bad base64: %s" % exc}, 400)

        sub = "capture" if self.path == "/__frame" else "out"
        d = os.path.join(ROOT, sub)
        os.makedirs(d, exist_ok=True)
        path = os.path.join(d, name)
        with open(path, "wb") as fh:
            fh.write(blob)
        return self._reply({"ok": True, "path": path, "bytes": len(blob)})

    def do_GET(self):
        if self.path == "/__ping":
            return self._reply({"ok": True, "root": ROOT})
        return super().do_GET()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8848
    print("DemoEarth server: http://localhost:%d  (root=%s)" % (port, ROOT))
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
