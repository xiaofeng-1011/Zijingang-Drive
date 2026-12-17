# 紫金港 DRIVE

从浙江大学紫金港校区南大门出发，沿启真湖看日落，或在月牙楼的连续弯道里刷新自己的纪录。

**[下载单文件游戏](https://github.com/xiaofeng-1011/Zijingang-Drive/releases/download/v22.0.0/Zijingang-Drive-22.html)** · [正式版 v22.0.0](https://github.com/xiaofeng-1011/Zijingang-Drive/releases/tag/v22.0.0) · [网页部署包](https://github.com/xiaofeng-1011/Zijingang-Drive/releases/download/v22.0.0/Zijingang-Drive-22-web.zip) · [完整指南](docs/guide.md)

![黄昏的紫金港南大门与珍珠白栖霞 GT](docs/images/dusk.jpg)

## 开始驾驶

1. 下载上方的 `Zijingang-Drive-22.html`，用支持 WebGL 2 和 DecompressionStream 的新版 Chrome 或 Edge 打开。模型和程序都在这一个文件里，下载后可断网游玩。
2. 选择 **自由驾驶**，按 **M** 打开全校地图。九个出发点可直接切换，按 **R** 回到当前出发点。
3. 想体验封面场景，在主菜单按 **E**，把时间拖到 **18:30**，选「晴天」和「固定」并应用。再按 **G**，选栖霞 GT 和珍珠白。

手机建议横屏游玩。左手在方向键之间滑动转向，右手控制油门、刹车和手刹。如果浏览器无法直接打开本地 HTML，可以用下方的网页部署包运行。

![手机横屏下的蓝调夜航首页](docs/images/home-844.jpg)

## 两种玩法

**自由驾驶**　可以随时切换晴、阴、雨、雪，也可以让天气和时间自动变化。试着在同一段弯道上先跑晴天，再切换到雨天。路面积水会降低抓地力，雪停后融水也会影响刹车距离。

**计时挑战**　出发前选好车、天气和时间。发车后环境固定，按顺序通过检查点，每条赛道单独记录个人最佳。成绩保存在当前浏览器，禁用本地存储时只保留到页面关闭。

| 赛道 | 里程 | 检查点 | 试跑提示 |
| --- | ---: | ---: | --- |
| 南门计时 | 489 m | 48 | 从西幅桥出发，绕旗台右转，沿东幅桥冲线 |
| 启真湖飞驰 | 1,138 m | 113 | 从主图书馆向东，过桥前对准车道 |
| 月牙楼弧线 | 279 m | 27 | 连续左弯，入弯前先松油门 |
| 藕舫路竞速 | 1,128 m | 112 | 路口沿主路行驶，出弯再提速 |
| 西区技巧环 | 660 m | 65 | 顺时针一圈，南段注意连续变向 |

| 自由驾驶 | 计时挑战 |
| --- | --- |
| ![黄昏驾驶视角](docs/images/drive.jpg) | ![五条赛道与路线预览](docs/images/courses.jpg) |
| ![全校地图和九个出发点](docs/images/atlas.jpg) | ![环境、天气和时间设置](docs/images/environment.jpg) |

## 车库

栖霞 GT 是溜背轿跑，云驰 RS 配有固定尾翼，望舒 ST 采用旅行车车身。三款车共用同一套动力和操控参数。每辆车都可以单独选择预设色或自定义车漆。

![车库中的栖霞 GT 与可选车漆](docs/images/garage.jpg)

## 常用按键

| 按键 | 操作 |
| --- | --- |
| **W A S D** 或方向键 | 加速、转向、制动。停稳后继续按 S 或 ↓ 倒车 |
| **空格** | 手刹 |
| **C** 或 **1 / 2 / 3** | 切换视角，或直接选择追车、高位、引擎盖 |
| **M** | 自由驾驶打开全校地图，计时挑战切换地图缩放 |
| **E** / **G** | 设置环境 / 从主菜单打开车库 |
| **L** / **Shift + L** | 切换前照灯模式 / 远近光 |
| **R** | 回到出发点，计时挑战将重新计时 |
| **Esc** / **H** / **F** | 暂停或继续 / 操作说明 / 全屏 |

画面卡顿时，在「操作与署名」或暂停菜单将画质切到「流畅」。对镜头晃动敏感时，可以勾选「稳定镜头」。

## 本地构建和部署

仓库包含运行需要的模型、地图和 Three.js。构建只需 Python 3.10 或更高版本的标准库。

```sh
git clone https://github.com/xiaofeng-1011/Zijingang-Drive.git
cd Zijingang-Drive
python build.py
```

以上命令生成离线游戏 `Zijingang-Drive-22.html`。要运行分离资源的网页版，在同一目录执行以下命令。

```sh
python build-web.py
python -m http.server 8019 --bind 127.0.0.1 --directory dist
```

打开 [本地游戏](http://127.0.0.1:8019/)。部署时把 `dist/` 里的内容整体上传到静态托管服务，保持 `index.html` 与 `assets/` 同级。也可以直接解压[网页部署包](https://github.com/xiaofeng-1011/Zijingang-Drive/releases/download/v22.0.0/Zijingang-Drive-22-web.zip)，通过 HTTP 或 HTTPS 访问。

### 测试

先构建离线游戏。完整测试使用 Node.js 24、Playwright 和本机安装的 Google Chrome。

```sh
npm install --no-save --package-lock=false playwright
python verify.py
```

`verify.py` 会运行 25 项测试并写出 `verification.json`。测试覆盖驾驶物理、赛道、地图、天气、车库、界面布局和触屏模拟。更多说明见[构建与自测](docs/guide.md#构建与自测)。

## 素材与署名

- 校园模型改编自 [Zijingang Atlas contributors](https://github.com/huahuo359/zijingang-atlas/tree/d4ad79bad03850b61a7c7a76992834b4cb3534cf)，使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。游戏版做了场景裁切、模型简化、材质转换、合批和分块加载。
- 地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，使用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- 天空来自 Greg Zaal 的 [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)，由 Poly Haven 以 CC0 提供。
- Three.js r169 及配套加载器使用 [MIT 许可](vendor/LICENSE)。

这是非官方校园驾驶游戏。模型、可通行区域与路线为游戏体验做过调整，不能用于现实导航或测绘。
