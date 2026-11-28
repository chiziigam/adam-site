# Serves the repo and saves rendered PNGs posted to /save?name=<view> into design/slab/renders/.
import http.server, os, re, base64, urllib.parse
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'renders')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def do_POST(s):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(s.path).query)
        name = re.sub(r'[^a-z0-9-]', '', (q.get('name') or ['x'])[0].lower()) or 'x'
        body = s.rfile.read(int(s.headers['Content-Length'])).decode()
        data = base64.b64decode(body.split(',', 1)[1])
        with open(os.path.join(OUT, name + '.png'), 'wb') as f: f.write(data)
        s.send_response(200); s.end_headers(); s.wfile.write(b'ok')
http.server.ThreadingHTTPServer(('127.0.0.1', 8125), H).serve_forever()
