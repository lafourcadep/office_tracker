#!/usr/bin/env python3
"""
Simple HTTP server for the Student & Office Management Web App.
Serves static files and provides per-entity save/archive endpoints.
"""

import http.server
import socketserver
import json
import base64
import os
from pathlib import Path

PORT = 8000
ENTITY_TYPES = ('offices', 'students', 'assignments')
DATA_DIR = Path('data')
ARCHIVE_DIR = Path('data_old')


def ensure_data_files():
    """Create data directories and initialize empty JSON files if missing."""
    for d in (DATA_DIR, ARCHIVE_DIR):
        d.mkdir(exist_ok=True)
        for entity in ENTITY_TYPES:
            f = d / f'{entity}.json'
            if not f.exists():
                f.write_text('[]')


class NoCacheHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    """HTTP request handler with per-entity save/archive endpoints."""

    def end_headers(self):
        if self.path.endswith(('.json', '.js', '.css', '.html')):
            self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
            self.send_header('Pragma', 'no-cache')
            self.send_header('Expires', '0')
        super().end_headers()

    def _read_body(self):
        content_length = int(self.headers['Content-Length'])
        return self.rfile.read(content_length)

    def _json_response(self, code, obj):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(obj).encode())

    def do_POST(self):
        # POST /api/upload/photo
        if self.path == '/api/upload/photo':
            try:
                body = json.loads(self._read_body())
                filename = os.path.basename(body['filename'])
                img_bytes = base64.b64decode(body['data'])
                out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', filename)
                with open(out_path, 'wb') as f:
                    f.write(img_bytes)
                self._json_response(200, {'path': f'static/{filename}'})
            except (KeyError, ValueError, IOError) as e:
                self._json_response(500, {'error': str(e)})

        # POST /api/save/<type>
        elif self.path.startswith('/api/save/'):
            entity = self.path[len('/api/save/'):]
            if entity not in ENTITY_TYPES:
                self._json_response(404, {'error': f'Unknown entity type: {entity}'})
                return
            try:
                body = self._read_body()
                data = json.loads(body)
                (DATA_DIR / f'{entity}.json').write_text(json.dumps(data, indent=2))
                self._json_response(200, {'ok': True})
            except (json.JSONDecodeError, IOError) as e:
                self._json_response(500, {'error': str(e)})

        # POST /api/archive/<type>
        elif self.path.startswith('/api/archive/'):
            entity = self.path[len('/api/archive/'):]
            if entity not in ENTITY_TYPES:
                self._json_response(404, {'error': f'Unknown entity type: {entity}'})
                return
            try:
                body = self._read_body()
                new_items = json.loads(body)
                archive_path = ARCHIVE_DIR / f'{entity}.json'
                existing = json.loads(archive_path.read_text())
                if isinstance(new_items, list):
                    existing.extend(new_items)
                else:
                    existing.append(new_items)
                archive_path.write_text(json.dumps(existing, indent=2))
                self._json_response(200, {'ok': True})
            except (json.JSONDecodeError, IOError) as e:
                self._json_response(500, {'error': str(e)})

        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        print(f"[{self.log_date_time_string()}] {format % args}")


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def main():
    ensure_data_files()
    with ReusableTCPServer(("", PORT), NoCacheHTTPRequestHandler) as httpd:
        print(f"\n{'='*60}")
        print(f"Student & Office Management Web App Server")
        print(f"{'='*60}")
        print(f"Server running at: http://localhost:{PORT}/")
        print(f"Serving directory: {Path.cwd()}")
        print(f"\nPress Ctrl+C to stop the server\n")
        print(f"{'='*60}\n")

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n\nServer stopped.")
            httpd.server_close()


if __name__ == "__main__":
    main()
