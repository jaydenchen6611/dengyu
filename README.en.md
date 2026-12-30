# Dengyu · 灯屿

[Open the live night scene](https://jaydenchen6611.github.io/dengyu/) · [中文说明](README.md) · [License](LICENSE)

A browser-based holiday scene for phones, computers and parked car displays. Tap the sky for fireworks. Press and hold a tree or lantern tower to scatter its lights, drag to rotate, then release to bring it back together.

![Dengyu on a wide display](art/share.jpg)

Choose [Lunar New Year](https://jaydenchen6611.github.io/dengyu/#plum), [Christmas](https://jaydenchen6611.github.io/dengyu/#christmas), [Lantern Festival](https://jaydenchen6611.github.io/dengyu/#river) or [New Year under the aurora](https://jaydenchen6611.github.io/dengyu/#aurora). Each scene has four instrumental tracks. Tap once if the browser blocks autoplay. The interface is in Simplified Chinese.

## Run locally

```sh
git clone https://github.com/jaydenchen6611/dengyu.git
cd dengyu
python3 -B tools/preview.py
```

Visit [localhost](http://127.0.0.1:8177/) or the address printed by the preview server. The site ships with source files, audio, fonts and local hand tracking. No runtime package installation or API key is required.

For your own site, run `python3 -B tools/site_url.py https://example.org/dengyu/` with your actual URL. Commit your changes and publish the root of the main branch with GitHub Pages. Test with `node tools/check-motion.cjs`, `node tools/check-music.cjs` and `python3 -B tools/check-seo.py`.

## Local photos

Tap My photos (我的照片) at the bottom of the scene, then Choose photos (选择照片). Select up to ten images, each up to 24 MB. JPEG, PNG and WebP are recommended. Tap a thumbnail to enlarge it and tap again to advance. All four themes share the selection. No camera is needed.

The page resizes and re-encodes each image locally. It does not upload or persist your pictures or filenames. Reloading or leaving the page clears the selection. On shared screens use Clear photos (清空照片) when finished. This leaves the originals intact. No automatic sync.

## Send photos to a parked car

On a shared Wi-Fi network, select 我的照片 → 手机扫码传图 → 生成二维码. Scan within two minutes, tap 连接大屏 in the phone browser, then select and send photos. Verify the four digits on both screens and accept on the display. Ten pictures total, including local ones.

If the display uses the scanning phone’s hotspot and the direct connection fails, tap 增强直连 on the phone and 允许增强直连 on the display. Retry while the original QR is still valid. Pairing, cancellation and expiry invalidate the code.

Pairing is opt-in. The public PeerJS signaling service sees IP addresses, temporary IDs and session information. The invitation secret stays in the QR URL fragment and is removed on load. Never share the QR or link. ICE candidates are sealed using Web Crypto. Signaling closes before selection. Re-encoded pictures travel only over a direct, encrypted WebRTC data channel. The default uses host candidates only. Per attempt, each device contacts Cloudflare STUN (`stun.cloudflare.com:3478`) only after its own explicit opt-in to enhanced mode. The service can see that device’s public IP and port. There is no TURN, server upload or relay fallback. Network isolation, VPNs, unavailable signaling, browsers and vehicle firmware may prevent a connection. Use HTTPS or a loopback origin. Offline HTML supports local photos only.

## Optional camera controls

Open your palm to scatter lights, make a fist to regroup them, or move your hand sideways to rotate. Pinch after scattering to view and cycle through your selection or the built-in pictures. Hand tracking needs a secure context and camera permission. Frames are processed on the device. Touch controls work without the camera.

Use only while parked. This independent project has no connection to vehicle controls. See the [MIT license](LICENSE) and [third-party notices](NOTICES.md).
