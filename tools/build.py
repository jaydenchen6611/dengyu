"""Build a static-root ZIP and a self-contained HTML for a disconnected laptop."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json
import re
from hashlib import sha256
from preview import BASE, ROOT, FILES, TYPES, HAND
from site_url import current

DIST = BASE / '成品'
OFFLINE = DIST / '灯屿_扫码传图_离线预览_v13.html'
SITE = DIST / '灯屿_扫码传图_静态部署_v13.zip'


def build():
    DIST.mkdir(exist_ok=True)
    canonical = current()
    paths = {name: ROOT/name for name in (*FILES, '.nojekyll')}
    for name, path in paths.items():
        assert path.resolve() == path and path.is_file(), name
        if name in HAND:
            assert b'odml.pa.googleapis.com' not in path.read_bytes()
        elif path.suffix in ('.html', '.css', '.js', '.svg'):
            assert not re.search(r'/Users/|https?://(?!www\.w3\.org/|schema\.org[\x22/]|github\.com/jaydenchen6611/dengyu\b)|file://|localhos[t]|127\.0\.0\.1|\.env\b', path.read_text().replace(canonical, ''))
    assert "connect-src 'self' blob: data: wss://0.peerjs.com;" in paths['index.html'].read_text()
    with ZipFile(SITE, 'w', ZIP_DEFLATED, compresslevel=8) as archive:
        for key, path in paths.items():
            archive.write(path, key)
    with ZipFile(SITE) as archive:
        assert archive.testzip() is None
        assert all(archive.read(k) == f.read_bytes() for k, f in paths.items())
    data = {name:'data:'+TYPES[f.suffix]+';base64,'+b64encode(f.read_bytes()).decode('ascii')
            for name,f in paths.items() if f.suffix in ('.woff2','.svg','.mp3','.webp')}
    head = paths['index.html'].read_text().replace(' wss://0.peerjs.com;', ';')
    head = head.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-start="christmas">')
    head = re.sub(r'<!-- web-only -->.*?<!-- /web-only -->', '', head, flags=re.S)
    head = head.replace('<link rel="stylesheet" href="mobile.css">', '')
    css = paths['style.css'].read_text() + '\n' + paths['mobile.css'].read_text()
    head = re.sub(r'<link rel="preload".*?>|<script defer.*?</script>', '', head)
    head = head.replace('icon.svg', data['icon.svg']).replace('art/plates/plum.webp',data['art/plates/plum.webp'])
    for name in ('fonts/mashanzheng.woff2','fonts/cormorantgaramond.woff2','fonts/greatvibes.woff2','art/plum.webp'):
        css = css.replace('url('+name+')','url('+data[name]+')')
    head = head.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
    source = '\n'.join(paths[part].read_text() for part in ('viewport.js','scene.js','palm.js','sculpt.js','cloud.js','ornaments.js','points.js','orbit.js','photos.js','album.js','app.js'))
    for part in ["'art/'+scene+'.webp'", "'art/plates/'+scene+'.webp'", "'art/plates/'+name+'.webp'", "'art/plates/plum.webp'",
                 "'music/'+two(tracks[activeTrack][0])+'.mp3'"]:
        assert part in source
        source = source.replace(part, 'media['+part+']')
    for v in ('sleeve','s.id'):
        part="url(art/'+"+v+"+'.webp)"
        assert part in source
        source = source.replace(part, "url('+media['art/'+"+v+"+'.webp']+')")
    local = {k:v for k,v in data.items() if k.startswith(('art/', 'music/'))}
    js = "\n'use strict';\nconst media="+json.dumps(local)+";\n"+source+'\n'
    digest = b64encode(sha256(js.encode()).digest()).decode('ascii')
    head = head.replace("script-src 'self'", "script-src 'sha256-"+digest+"' 'self'")
    hand_data={paths[key].name:b64encode(paths[key].read_bytes()).decode() for key in HAND}
    model='<script type="application/json" id="hand-files">'+json.dumps(hand_data)+'</script>'
    licences='\n'.join(escape(f.read_text()) for name,f in paths.items() if name.endswith('.txt') or name in ('LICENSE','NOTICES.md'))
    scripts=model+'<script>'+js+'</script>'
    OFFLINE.write_text(head.replace('</body>', '<template id="licenses">'+licences+'</template>'+scripts+'</body>'))
    print(f'{SITE.name}  {SITE.stat().st_size:,} B\n{OFFLINE.name}  {OFFLINE.stat().st_size:,} B')


if __name__ == '__main__':
    build()
