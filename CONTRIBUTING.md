# 一起改进灯屿

欢迎提交 Issue 和 Pull Request。报告问题时请提供机型、系统与浏览器版本、屏幕方向、主题、复现步骤和预期效果。请遮挡个人信息，避免上传车内影像、面部画面或含私人祝福的截图。

## 修改与验证

1. 使用 `python3 -B tools/preview.py` 启动预览。运行时不需要 npm。
2. 修改主题或配乐后，检查 `app.js` 中的主题和歌单、`scene.js` 中的构图、`tools/preview.py` 中的文件清单，以及相应测试。新素材要补充可核验的来源与许可。
3. 在提交前运行 README 中的测试。分别验证摄像头关闭、权限被拒和减少动效。保持触控可用，保持首屏直接进入夜景。
4. 说明检查过的浏览器、屏幕尺寸及未验证项。请勿提交本地配置、调试日志、构建产物或依赖目录。

## 可选的手机浏览器回归测试

使用 Node.js 和 Playwright Core。在已启动预览的电脑上另开终端执行以下命令。

```sh
npm install --no-save --package-lock=false playwright-core@1.58.2
npx playwright-core install chromium webkit
node tools/check-mobile.cjs chromium
node tools/check-mobile.cjs webkit
```

自定义预览端口时，将 `BASE_URL` 设为本机预览地址。设置 `SHOTS` 可保存测试截图。自动测试模拟横竖屏和安全边距，覆盖切换主题、操作菜单、修改祝福、键盘遮挡、无摄像头时的操作和指南导航。它不会打开真实摄像头。浏览器模拟不能替代实机测试。

## 提交许可

你提交的原创代码和文档按仓库的 MIT 许可提供。请保留现有的模型、字体、音频来源和许可记录。
