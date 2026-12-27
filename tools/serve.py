# Lokaler Entwicklungsserver für Matchle, ohne Cache.
# Aufruf: python tools/serve.py [port]   (nur lokal erreichbar, 127.0.0.1)
# tools/bauen.html darf darüber genau eine Datei schreiben: js/level-daten.js
import http.server
import os
import sys

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIEL = os.path.join(WURZEL, 'js', 'level-daten.js')


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.svg': 'image/svg+xml',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WURZEL, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        # Der eigene Kopf verhindert, dass fremde Webseiten hierher schreiben können
        if self.path != '/speichern' or self.headers.get('X-Matchle') != 'bauen':
            self.send_error(403)
            return
        daten = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        with open(ZIEL, 'wb') as f:
            f.write(daten)
        self.send_response(204)
        self.end_headers()

    def log_message(self, fmt, *args):
        if args and str(args[1])[:1] in '45':
            super().log_message(fmt, *args)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128      # bauen.html startet viele Worker gleichzeitig


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8160
    print(f'Matchle läuft auf http://localhost:{port}', flush=True)
    Server(('127.0.0.1', port), Handler).serve_forever()
