"""Local release audit. Uses only a short-lived loopback server."""
from http.server import ThreadingHTTPServer
from http.client import HTTPConnection
from threading import Thread
from zipfile import ZipFile
from preview import FILES, ROOT, Website, local, HAND
from hashlib import sha256
from build import SITE, OFFLINE
import base64
import re

def run():
    with ZipFile(SITE) as package:
        assert set(package.namelist()) == set(FILES) | {'.nojekyll'}
        assert not any((ROOT/x).is_symlink() for x in FILES)
        assert all(package.read(name) == (ROOT/name).read_bytes() for name in FILES)
    page = OFFLINE.read_text()
    code=page.rsplit('<script>',1)[1].split('</script>',1)[0]
    assert "script-src 'sha256-"+base64.b64encode(sha256(code.encode()).digest()).decode()+"'" in page
    for key in HAND:
        assert base64.b64encode((ROOT/key).read_bytes()).decode() in page
    assert 'id="hand-files"' in page
    assert "connect-src 'self' blob: data:;" in page
    assert "font-src 'self' data:;" in page
    assert not re.findall(r'(?:src|href)="(?!data:|#)([^"]+)"', page)
    assert not re.findall(r'url\((?!data:|\'\+media\[)([^)]+)\)', page.split('<template id="licenses">')[0]+code)
    for name in FILES:
        if name.endswith(('.mp3','.webp','.woff2','.svg')):
            assert base64.b64encode((ROOT/name).read_bytes()).decode() in page
    assert local('192.168.16.36') and not local('8.8.8.8')
    with ThreadingHTTPServer(('127.0.0.1',0),Website) as server:
        worker=Thread(target=server.serve_forever,daemon=True)
        worker.start()
        def request(key, code, method='GET', **headers):
            c=HTTPConnection('127.0.0.1',server.server_port,timeout=6)
            c.request(method, key, headers=headers)
            r=c.getresponse()
            assert r.status==code, (key,r.status)
            data=r.read()
            c.close()
            return data
        try:
            assert request('/',200)==(ROOT/'index.html').read_bytes()
            for name in FILES:
                assert request('/'+name,200)==(ROOT/name).read_bytes()
            for name in ('/.git/config','/../README.md','/art/', '/music', '/%2e%2e/AGENTS.md','/private','/fonts/.DS_Store'):
                assert b'Dengyu' not in request(name,404)
            assert not request('/music/01.mp3',200,'HEAD')
            assert request('/music/08.mp3',206,Range='bytes=17-52')==(ROOT/'music/08.mp3').read_bytes()[17:53]
            assert request('/music/02.mp3',206,Range='bytes=-24')==(ROOT/'music/02.mp3').read_bytes()[-24:]
            request('/music/01.mp3',416,Range='bytes=8000000-')
        finally:
            server.shutdown()
            worker.join()
    print(f'通过。网页资源 {len(FILES)} 项，归档一致，单文件资源完整，本机只读服务、范围请求和目录隔离正常。')

if __name__ == '__main__':
    run()
