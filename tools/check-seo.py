"""Offline check for public URLs, crawlable content, social previews and install icons."""
import json
import struct
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree
from preview import ROOT, FILES
from site_url import current

class Head(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.tags = []
        self.field = None
        self.contents = {'title':'', 'schema':''}
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag,attrs))
        if tag == 'title':
            self.field = 'title'
        if tag == 'script' and attrs.get('type') == 'application/ld+json':
            self.field = 'schema'
    def handle_data(self, data):
        if self.field:
            self.contents[self.field] += data
    def handle_endtag(self, tag):
        if tag in ('title','script'):
            self.field = None
    def attrs(self, tag, **criteria):
        return [a for t,a in self.tags if t==tag and all(a.get(k)==v for k,v in criteria.items())]
    def one(self, tag, **criteria):
        result, = self.attrs(tag, **criteria)
        return result

def dimensions(filename):
    data=(ROOT/filename).read_bytes()
    if filename.endswith('.png'):
        assert data.startswith(bytes.fromhex('89504e470d0a1a0a'))
        return struct.unpack('>II', data[16:24])
    for key in ('ffc0','ffc2'):
        at=data.find(bytes.fromhex(key))
        if at != -1:
            return struct.unpack('>HH',data[at+5:at+9])[::-1]
    raise ValueError(filename)

def run():
    origin = current()
    pages = {}
    for name in ('index.html','guide.html'):
        page = Head((ROOT/name).read_text(encoding='utf-8'))
        canonical = origin if name=='index.html' else origin+name
        assert page.one('html')['lang']=='zh-CN'
        assert page.one('link',rel='canonical')['href']==canonical
        assert page.one('meta',property='og:url')['content']==canonical
        assert page.one('meta',property='og:image')['content']==origin+'art/share.jpg'
        assert page.one('meta',name='twitter:card')['content']=='summary_large_image'
        assert page.one('meta',name='robots')['content'].startswith('index,follow')
        assert 'viewport-fit=cover' in page.one('meta',name='viewport')['content']
        assert len(page.one('meta',name='description')['content'])>=35
        assert '灯屿' in page.contents['title'] and page.attrs('h1')
        for tag,a in page.tags:
            for key in ('href','src'):
                ref=a.get(key)
                if not ref or ref.startswith('#'): continue
                url=urljoin(canonical,ref)
                if url.startswith(origin):
                    local=urlsplit(url[len(origin):]).path or 'index.html'
                    assert local in FILES and (ROOT/local).is_file(), (name,ref)
        pages[name]=page
    home=pages['index.html']
    assert home.attrs('a',href='guide.html')
    app=json.loads(home.contents['schema'])
    assert app['@type']=='WebApplication' and app['url']==origin and app['inLanguage']=='zh-CN'
    assert app['softwareHelp']==origin+'guide.html' and app['image']==origin+'art/share.jpg'
    assert pages['guide.html'].contents['title']!=home.contents['title']
    urls = ElementTree.parse(ROOT/'sitemap.xml').findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')
    assert sorted(tag.text for tag in urls) == [origin,origin+'guide.html']
    manifest=json.loads((ROOT/home.one('link',rel='manifest')['href']).read_text(encoding='utf-8'))
    assert urljoin(origin,manifest['start_url'])==origin==urljoin(origin,manifest['scope'])
    scenes={'./#'+v for v in ('plum','christmas','aurora','river')}
    assert set(link['url'] for link in manifest['shortcuts'])==scenes
    assert scenes.issubset(a['href'] for a in pages['guide.html'].attrs('a'))
    assert dimensions(home.one('link',rel='apple-touch-icon')['href'])==(180,180)
    for icon in manifest['icons']:
        assert dimensions(icon['src'])==tuple(map(int,icon['sizes'].split('x')))
    assert dimensions('art/share.jpg')==(1200,630)
    print('通过。首页和指南、公开地址、站点地图、结构化数据、分享图、主屏幕图标及四景快捷入口。')

if __name__=='__main__':
    run()
