"""Update a fork's public origin and base path without changing project attribution."""
import argparse
import re
from urllib.parse import urlsplit
from preview import ROOT

def validate(raw):
    parts = urlsplit(raw)
    if (not re.fullmatch(r'https://[A-Za-z0-9.-]+(?::[0-9]+)?(?:/[A-Za-z0-9._~/-]*)?', raw)
            or not parts.hostname or '..' in raw or '/./' in raw or '//' in parts.path):
        raise ValueError('请输入完整的 HTTPS 网站地址，不含查询参数或片段')
    return raw.rstrip('/') + '/'

def current():
    data = (ROOT/'index.html').read_text(encoding='utf-8')
    value, = re.findall(r'<link rel="canonical" href="([^"]+)">', data)
    return validate(value)

def main():
    parser = argparse.ArgumentParser(description='更新灯屿公开网址')
    parser.add_argument('url')
    args = parser.parse_args()
    new, old = validate(args.url), current()
    files = [ROOT/name for name in ('index.html', 'guide.html', 'sitemap.xml')]
    changes = {}
    for file in files:
        original = file.read_text(encoding='utf-8')
        if old not in original:
            raise SystemExit(f'请先检查 {file.name} 的站点地址')
        changes[file] = original.replace(old, new)
    for file, value in changes.items():
        file.write_text(value, encoding='utf-8')
    print(new)

if __name__ == '__main__':
    main()
