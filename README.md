# 灯屿 · Dengyu

**给等人、充电和围坐聊天的几分钟，添一片可以亲手点亮的夜景。**

[打开灯屿](https://jaydenchen6611.github.io/dengyu/) · [手机玩法指南](https://jaydenchen6611.github.io/dengyu/guide.html) · [English](README.en.md) · [MIT](LICENSE)

![灯屿横屏实景，红梅、暖灯与月下雪山](art/share.jpg)

点一下夜空放烟花，按住红梅看花枝散成星光，或写一句祝福放飞天灯。手机、电脑和驻车后的车机浏览器都可以尝试。打开网页就能玩，无需注册、上传照片或连接音乐平台。

## 选一幅夜景

| [梅雪迎春](https://jaydenchen6611.github.io/dengyu/#plum) | [圣诞小镇](https://jaydenchen6611.github.io/dengyu/#christmas) | [上元灯会](https://jaydenchen6611.github.io/dengyu/#river) | [极光跨年](https://jaydenchen6611.github.io/dengyu/#aurora) |
| :---: | :---: | :---: | :---: |
| ![红梅灯火](preview/plum.jpg) | ![互动圣诞树](preview/christmas.jpg) | ![元宵灯楼](preview/river.jpg) | ![极光冰杉](preview/aurora.jpg) |
| 梅花三弄 | 铃儿响叮当 | 紫竹调 | 友谊地久天长 |

每个主题有四首独立配乐。上表最后一行是各主题的默认曲。手动暂停后，切景会继续保持暂停。若首次进入没有声音，请轻触夜景或点播放键。

## 三种玩法

- **触屏**　点左上角切换场景。在空白处左右滑动换景，上下滑动换歌。按住树或灯楼散开，松手聚合，左右拖动旋转。双指缩放。点眼睛收起界面，再轻触恢复。
- **隔空手势**　点顶部按钮授权摄像头。张掌散开，握拳聚合，左右移动手掌旋转。散开后用拇指和食指捏合看图，再捏换图，张掌放回。没有摄像头时可在「氛围设置」里选「触控体验」。
- **键盘**　聚焦夜景后按空格切换播放，回车触发灯光秀，H 收起控件，Esc 返回。

iPhone 可在 Safari 分享菜单中添加到主屏幕，安卓可在 Chrome 菜单中添加。网页使用安全边距和可见视口适应横竖屏与输入法。主屏幕入口需要网络。车内请停好车挂入 P 挡后再使用。摄像头、全屏和有声自动播放受设备与浏览器权限限制。

## 把自己的照片放进夜景

点底部「我的照片 → 选择照片」，从本机选 1 至 10 张图片。轻点小相框放大，点大图换下一张，也可以用原来的捏合手势。只选一张时再点或捏合就放回。四个主题共用本次选择，无需摄像头。单张上限 24 MB，建议用 JPG、PNG 或 WebP。HEIC 的读取取决于浏览器。

照片只供当前页面使用。浏览器逐张缩小并重新编码，长边最多 1600 像素。照片和文件名不会上传或写入站点存储。可逐张移除或「清空照片」，不影响相册原件。刷新或离开页面会清空，切换主题保留。共用设备请用完清空。单机模式无需配对。

### 用手机把照片传到车机

停车挂好 P 挡。两端连接同一个可互访的 Wi-Fi，也可以让车机连接这台 iPhone 或安卓手机的个人热点。在车机点「我的照片 → 手机扫码传图 → 生成二维码」。2 分钟内用手机系统相机扫码，浏览器点「连接大屏」。连接成功再选图、发送。核对两边的四位数字和张数，车机确认接收后自动打开第一张。相册上限 **10 张**，已有照片占用名额。

**车机连着扫码手机的热点时**，先尝试普通直连。如果手机显示「已找到大屏，直连未通」或「未找到直连地址」，在手机点「增强直连」，再在车机点「允许增强直连」。二维码有效期内允许重新尝试，不需要重扫。配对成功、二维码过期或大屏退出配对后，下一次需要新二维码。

- 只在主动配对时连接 PeerJS 公共配对服务。它能看到 IP、临时编号与连接描述。二维码在本地生成，密钥在网址片段中，手机读入后会移除该片段。请勿分享二维码或链接。
- 普通直连只交换本机候选地址。增强直连由双方分别点选，设备在点选后才会通过 Cloudflare STUN（`stun.cloudflare.com:3478`）查询公网 IP 和端口。服务能看到发起查询的地址和端口。每次重试都要重新选择。
- 使用浏览器原生 WebRTC 数据通道，候选地址经 Web Crypto 加密。不使用 TURN 或其他照片中转。配对服务连接在选图前关闭。传送的是缩小并重新编码的 JPEG，照片内容不会经过配对服务或 GitHub。主动清空、刷新或离开页面会释放相册。
- 需要 HTTPS 或本机回环预览。离线 HTML 仅支持本机选图。车型、车机版本、网络隔离、浏览器本地网络权限、VPN 以及公共配对服务可用性都会影响直连。失败时不会转到云端。未保证任何实车版本兼容。

## 在自己的电脑上运行

网站使用原生 HTML、CSS、JavaScript、WebGL 和 Canvas 2D。所有运行资源随仓库提供，无需安装前端框架或配置 API 密钥。安装 Python 3 后执行以下命令。

```sh
git clone https://github.com/jaydenchen6611/dengyu.git
cd dengyu
python3 -B tools/preview.py
```

浏览器打开 [本机预览](http://127.0.0.1:8177/)。如端口已被占用，请使用终端实际显示的地址。该预览只提供发布清单内的文件。

## 部署自己的版本

1. Fork 仓库。确定你的 HTTPS 地址，如 `https://用户名.github.io/仓库名/`。
2. 运行 `python3 -B tools/site_url.py https://example.org/dengyu/`，将示例换成你的地址。脚本会同步首页、指南、结构化数据、分享图网址和站点地图。提交并推送修改。
3. 在 GitHub 的 **Settings → Pages** 中选择 **Deploy from a branch → main → /(root)**。保留 `.nojekyll`。也可运行 `python3 -B tools/build.py`，把生成的静态部署 ZIP 解压到 HTTPS 服务器。
4. 打开首页、`guide.html` 和 `sitemap.xml` 检查地址。网页采用同源相对路径。域名主站由你管理时，可在主站根目录的 robots.txt 中声明站点地图。

## 源码与测试

| 入口 | 负责内容 |
| --- | --- |
| `index.html`、`style.css`、`mobile.css`、`viewport.js` | 页面、触控区、安全边距、软键盘 |
| `app.js`、`scene.js` | 主题、音频、节日时间、烟花和触摸手势 |
| `sculpt.js`、`cloud.js`、`points.js`、`ornaments.js` | 三维模型、粒子投影与挂件，图形能力不足时使用 Canvas 2D |
| `palm.js`、`orbit.js`、`album.js`、`hand/` | 本机手势识别、镜像小窗、本地相册和触控体验 |
| `art/`、`music/`、`fonts/` | 场景配图、16 首器乐配乐、字体及相关声明 |

```sh
node tools/check-motion.cjs
node tools/check-music.cjs
python3 -B tools/check-seo.py
python3 -B tools/build.py
python3 -B tools/verify.py
```

手机浏览器测试、素材更换和提交约定见[贡献指南](CONTRIBUTING.md)。启动本机预览后，可用 `node tools/check-album.cjs chromium` 和 `node tools/check-album.cjs webkit` 测试本地选图、移除和网络请求。测试仅使用合成图和内置素材。部署直接使用现有 MP3。自愿重制历史曲目选段时，`tools/render_scores.py` 还需要 NumPy、SoX 和 FFmpeg。

跨设备测试另需本地安装 playwright-core 与 jsqr。启动回环预览后运行 node tools/check-transfer.cjs chromium 或 node tools/check-transfer.cjs webkit。测试在本机模拟配对服务和 STUN 配置，使用真实浏览器数据通道与项目素材。覆盖丢失应答、两端无可用地址、直连超时、同码重试、双方单独授权和拒收。若测试电脑仅暴露隧道网卡，可用 SIMULATE_MULTI_ROUTE=1 在临时 Chromium 配置里模拟已有摄像头授权的多网卡环境。测试和网站传图均不调用摄像头。模拟测试不能替代实车验证。

## 隐私与许可

摄像头默认关闭，仅在允许后加载识别组件。镜像和识别留在本机，切至后台或退出时停止采集。祝福语和偏好存放在当前浏览器中，天灯心愿只在当次显示。页面不接入车辆数据或第三方统计。托管服务仍可处理正常的网页访问请求。

原创代码和文档采用 [MIT 许可](LICENSE)。请保留[素材及第三方声明](NOTICES.md)和[谱本出处](music/SOURCES.txt)。本项目独立开发，与 Tesla 无隶属关系。
