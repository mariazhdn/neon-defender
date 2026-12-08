"""Lightweight static dev server that serves live .env config for Neon Defender."""

from __future__ import annotations

import functools
import http.server
import pathlib
import sys

ROOT_DIR = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT_DIR / "scripts"))

from build_config import generate_env_js, write_env_js  # noqa: E402


class NeonDefenderHandler(http.server.SimpleHTTPRequestHandler):
    """Serve static assets and dynamically render /js/env-config.js from .env."""

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self) -> None:
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/js/env-config.js":
            body = generate_env_js(ROOT_DIR).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


def run_server(port: int = 8080) -> None:
    """Sync js/env-config.js and start the local HTTP server."""
    write_env_js(ROOT_DIR)
    handler = functools.partial(NeonDefenderHandler, directory=str(ROOT_DIR))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"Neon Defender server listening at http://127.0.0.1:{port}")
        httpd.serve_forever()


if __name__ == "__main__":
    cli_port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    run_server(cli_port)
