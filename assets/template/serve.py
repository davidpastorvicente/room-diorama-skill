#!/usr/bin/env python3
"""Serve the diorama on the local network without browser caching.

    python3 serve.py [port]

Open http://localhost:8765 on this computer, or http://<this-computer's-IP>:8765 on a phone on the same Wi-Fi.
"""
import http.server
import socket
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    # ES modules are cached aggressively by browsers; without this, edits seem to "not apply".
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        super().end_headers()


def lan_ip():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "localhost"


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the page loads ~20 modules at once; the default (5) drops connections
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    print(f"http://localhost:{PORT}  ·  http://{lan_ip()}:{PORT}", flush=True)
    Server(("0.0.0.0", PORT), NoCacheHandler).serve_forever()
