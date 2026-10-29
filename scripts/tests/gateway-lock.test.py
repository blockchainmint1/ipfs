"""Exercise the generated Caddy gateway against local fake auth and storage."""
import http.server
import pathlib
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request


class Auth(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        uri = self.headers.get('X-Forwarded-Uri', '')
        key = urllib.parse.parse_qs(urllib.parse.urlparse(uri).query).get('key', [''])[0]
        allowed = (key == 'hme_ipfs_test_valid' or
                   self.headers.get('Authorization') == 'Bearer hme_ipfs_test_valid' or
                   self.headers.get('X-Api-Key') == 'hme_ipfs_test_valid')
        self.send_response(200 if allowed else 401)
        self.end_headers()

    def log_message(self, *_):
        pass


class Storage(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'streamTXC file')

    def log_message(self, *_):
        pass


class GatewayLock(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.servers = [http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
                       for handler in (Auth, Storage)]
        for server in cls.servers:
            threading.Thread(target=server.serve_forever, daemon=True).start()
        script = pathlib.Path('scripts/lock-ipfs-gateway.sh').read_text()
        config = script.split('<<EOF\n', 1)[1].split('\nEOF', 1)[0]
        config = config.replace('https://$AUTH_HOST', f'http://127.0.0.1:{cls.servers[0].server_port}')
        config = config.replace('$AUTH_HOST', 'localhost')
        config = config.replace('$HASH_LINE', 'hme-control-room $2a$14$dummyhash')
        config = config.replace('127.0.0.1:8080', f'127.0.0.1:{cls.servers[1].server_port}')
        config = config.replace('node.ipfs.honest.money {', 'http://127.0.0.1:18981 {')
        config = config.replace('ipfs.honest.money {', 'http://127.0.0.1:18982 {')
        cls.tmp = tempfile.TemporaryDirectory()
        path = pathlib.Path(cls.tmp.name) / 'Caddyfile'
        path.write_text('{\n admin off\n auto_https off\n}\n' + config)
        cls.log = open(pathlib.Path(cls.tmp.name) / 'caddy.log', 'w+')
        cls.process = subprocess.Popen([sys.argv[1], 'run', '--config', str(path), '--adapter', 'caddyfile'], stdout=cls.log, stderr=cls.log)
        for _ in range(100):
            if cls.process.poll() is not None:
                cls.log.seek(0)
                raise RuntimeError(cls.log.read())
            try:
                urllib.request.urlopen('http://127.0.0.1:18981/ipfs/bafkqaaa', timeout=1)
            except urllib.error.HTTPError:
                return
            except OSError:
                time.sleep(.05)
        raise RuntimeError('Caddy did not start')

    @classmethod
    def tearDownClass(cls):
        cls.process.terminate()
        cls.process.wait(timeout=10)
        cls.log.close()
        for server in cls.servers:
            server.shutdown()
            server.server_close()
        cls.tmp.cleanup()

    def request(self, port, suffix='', headers=None, method='GET'):
        request = urllib.request.Request(f'http://127.0.0.1:{port}/ipfs/bafkqaaa{suffix}', headers=headers or {}, method=method)
        try:
            with urllib.request.urlopen(request, timeout=5) as response:
                return response.status, response.read()
        except urllib.error.HTTPError as error:
            return error.code, error.read()

    def test_missing_key_denied(self):
        for port in (18981, 18982):
            self.assertEqual(self.request(port)[0], 401)

    def test_wrong_key_denied(self):
        for port in (18981, 18982):
            self.assertEqual(self.request(port, '?key=hme_ipfs_wrong')[0], 401)

    def test_valid_query_key_reads_file(self):
        for port in (18981, 18982):
            self.assertEqual(self.request(port, '?key=hme_ipfs_test_valid'), (200, b'streamTXC file'))

    def test_valid_bearer_reads_file(self):
        self.assertEqual(self.request(18981, headers={'Authorization': 'Bearer hme_ipfs_test_valid'}), (200, b'streamTXC file'))

    def test_valid_api_header_reads_file(self):
        self.assertEqual(self.request(18981, headers={'X-Api-Key': 'hme_ipfs_test_valid'}), (200, b'streamTXC file'))

    def test_preflight_has_no_file_access(self):
        self.assertEqual(self.request(18981, method='OPTIONS'), (204, b''))


if __name__ == '__main__':
    unittest.main(argv=[sys.argv[0]])