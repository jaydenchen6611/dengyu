"""A small read-only web server for testing the public build in a parked car."""
import argparse
import ipaddress
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

BASE = Path(__file__).resolve().parents[1]
ROOT = BASE if (BASE / "index.html").is_file() else BASE / "docs"
HAND = ("hand/vision_bundle.js", "hand/vision_wasm_internal.js",
        "hand/vision_wasm_internal.wasm", "hand/gesture_recognizer.task")
FILES = (
    "index.html", "icon.svg", "app.js", "scene.js", "style.css", "palm.js", "sculpt.js", "cloud.js", "ornaments.js", "points.js", "orbit.js",
    "photos.js", "album.js", "transfer.js", "receive.js", "send.html", "send.js", "send.css", "qrcode.js", "qrcode-LICENSE.txt", "mobile.css", "viewport.js", "guide.html", "guide.css", "sitemap.xml", "manifest.webmanifest",
    "art/share.jpg", "art/touch-180.png", "art/icon-192.png", "art/icon-512.png",
    "LICENSE", "NOTICES.md",
    *HAND, "hand/LICENSE.txt", "hand/NOTICE.txt",
    *(f"art/plates/{theme}.webp" for theme in ("plum","river","aurora","christmas")),
    "art/plum.webp", "art/river.webp", "art/aurora.webp", "art/christmas.webp",
    "music/SOURCES.txt", *("music/%02d.mp3" % n for n in range(1, 17)),
    *(f"fonts/{family}{ending}" for family in ("mashanzheng", "cormorantgaramond", "greatvibes")
      for ending in (".woff2", "-OFL.txt")),
)
NETWORKS = tuple(ipaddress.ip_network(n) for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))
TYPES = {".webmanifest":"application/manifest+json", ".xml":"application/xml", ".md":"text/markdown",
         ".wasm":"application/wasm", ".task":"application/octet-stream",
         ".woff2": "font/woff2", ".webp": "image/webp", ".js": "text/javascript",
         ".svg": "image/svg+xml", ".mp3": "audio/mpeg"}


def local(address):
    return any(ipaddress.ip_address(address) in network for network in NETWORKS)


def wifi():
    for interface in ("en0", "en1", "en2", "en3", "en4"):
        run = subprocess.run(["/usr/sbin/ipconfig", "getifaddr", interface],
                             capture_output=True, text=True, check=False)
        if run.returncode == 0 and local(run.stdout.strip()):
            return run.stdout.strip()
    raise SystemExit("没有找到可供车机访问的局域网地址，请先让电脑连接可信 Wi-Fi。")


class Website(BaseHTTPRequestHandler):
    server_version = "Dengyu"
    sys_version = ""

    def log_message(self, *_):
        pass

    def do_HEAD(self):
        self.send_asset(False)

    def do_GET(self):
        self.send_asset(True)

    def send_asset(self, body):
        addr = self.client_address[0]
        if not (addr == "127.0.0.1" or local(addr)):
            return self.send_error(403)
        key = urlsplit(self.path).path[1:] or 'index.html'
        if key not in FILES:
            return self.send_error(404)
        path = ROOT / key
        if not path.is_file() or path.resolve() != path:
            return self.send_error(404)
        size = path.stat().st_size
        start, end = 0, size - 1
        spec = self.headers.get('Range', '')
        match = re.fullmatch(r'bytes=(\d*)-(\d*)', spec)
        if match and any(match.groups()):
            lo, hi = match.groups()
            if lo:
                start = int(lo)
                if hi:
                    end = min(end, int(hi))
            else:
                start = max(0, size - int(hi))
            if end < start:
                self.send_response(416)
                self.send_header('Content-Range', f'bytes */{size}')
                self.end_headers()
                return
            self.send_response(206)
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        else:
            self.send_response(200)
        kind = "text/plain" if key=="LICENSE" else TYPES.get(path.suffix, mimetypes.guess_type(key)[0] or 'application/octet-stream')
        if kind.startswith('text/'):
            kind += '; charset=utf-8'
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(end - start + 1))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        if body:
            try:
                with path.open('rb') as f:
                    f.seek(start)
                    self.wfile.write(f.read(end - start + 1))
            except (BrokenPipeError, ConnectionResetError):
                pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lan', action='store_true', help="允许同一局域网中的设备连接")
    parser.add_argument('--port', type=int, default=8177)
    args = parser.parse_args()
    host = wifi() if args.lan else '127.0.0.1'
    try:
        server = ThreadingHTTPServer((host, args.port), Website)
    except OSError as error:
        if error.errno not in (48, 98):
            raise
        server = ThreadingHTTPServer((host, 0), Website)
    with server:
        if args.lan:
            print("只在可信网络使用。电脑和车机连接同一个 Wi-Fi，电脑保持唤醒。")
            print("同一网络中能连接此端口的设备也能查看公开版网页。")
            print("同网 HTTP 预览用于触屏试用。隔空手势需要车机允许网站在驻车时访问摄像头，请用 HTTPS 站点。")
            print("停车挂好 P 挡，在车机浏览器里输入下方完整网址。")
        print(f"\n    http://{host}:{server.server_port}/\n", flush=True)
        print(f"直接看圣诞小镇可打开 http://{host}:{server.server_port}/#christmas")
        print("按 Control + C 停止预览。")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\n预览已结束。")


if __name__ == "__main__":
    main()
