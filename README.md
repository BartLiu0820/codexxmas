# 小林，圣诞快乐～

愿你有热乎乎的冬天，也有亮闪闪的新一年。

用浏览器打开 [index.html](index.html) 就能读到这张圣诞贺卡。网页内嵌了音乐、手写英文字体和三维场景，可以单独发送、离线打开。手机聊天应用的文件预览可能无法运行互动内容，下载后用浏览器打开即可。

## 读信与许愿

打开贺卡时，信封下方会显示金色进度条。百分比根据封面与配乐读取、圣诞树生成、灯光处理和首帧绘制等阶段估算。画面就绪后，信封淡出，露出贺卡。加载失败时可点「重新打开」重试。

封面从安静的雪夜开始。轻触画面或点「拆开圣诞信」开启音乐。在信末点「许个愿」，金色的太阳神鸟会在树顶展开。许愿特效结束后，镜头会自动推近，再慢慢拉回全景。轻触圣诞树、拖动或缩放时，镜头都会继续移动。只有点下方的「停止运镜」才会固定当前视角，之后可以自由拖动、缩放。点左上角「返回贺卡」可以再次读信。

| 操作 | 效果 |
| --- | --- |
| 轻触画面 | 星光、芙蓉、雪晶依次绽放，触点位置改变钟琴音高 |
| 单指或鼠标拖动 | 左右旋转树身，上下围绕树身调整视角。向上拖可仰视，向下拖可俯视，镜头始终在雪面上方 |
| 双指缩放或滚动鼠标滚轮 | 对准想看的挂饰放大，随后上下拖动可从不同角度观察它 |
| 许愿 | 奏出三个音符，点亮树顶的太阳神鸟 |
| 自动运镜 | 临时调整的俯仰角和远近会平滑回到原来的取景。手动停止后，点「自动运镜」恢复 24 秒循环镜头 |
| 音符与相机按钮 | 切换配乐和触点音效，或保存不含控件的圣诞树画面 |

三维场景使用 WebGL 2。不支持时页面会切换到轻量飘雪模式，支持自动推拉、拖动平移、缩放、触点特效和音乐。系统开启减少动态效果时，页面从暂停状态开始，自动运镜需手动开启。

### 静态部署

仓库根目录的 `index.html` 是打包好的完整贺卡。将它随部署分支提交并推送，静态站点以仓库根目录为发布目录即可，无需运行构建命令。`exports/` 是本地导出目录，默认由 Git 忽略。

### 手机扫码预览

Mac 与手机连接同一个可信 Wi-Fi。双击根目录的 `手机扫码预览.command`，用手机相机扫描终端中的二维码，也可以在手机浏览器输入终端里的地址。

脚本使用系统 Python 3，二维码依赖 macOS 命令行开发工具。它在 Mac 的局域网地址上临时提供同目录的 `index.html`，同一网络内知道随机地址的人可以访问。请保留终端窗口，按 Control + C 可提前停止，30 分钟后自动停止。

## 重新构建

使用 Node.js 20 或更新版本，在项目根目录执行以下命令。

```sh
cd furong
npm ci
npm run build
node integration-test.mjs
```

生成的网页位于 `exports/index.html`。要更新仓库根目录的网页，在 `furong` 下运行 `OUT=.. npm run build`。测试会检查横竖屏取景、拆信、许愿、返回、自动运镜循环、音乐启动、拖动缩放、静音和切换到后台等情形。

## 渲染短片

[《星光落定》](media/chengdu-christmas.mp4) 为 20.5 秒竖屏短片，1080 × 1920、60 fps，使用 H.264 和 AAC 立体声。镜头从熊猫挂件拉开，在最后一个和弦响起时停稳。第 18.4 秒星芒和太阳神鸟落定，画面随余音淡出。互动页单独使用 24 秒循环。

离线渲染需要 macOS、命令行开发工具、OpenGL 4.1 和支持 libx264 的 FFmpeg。在 `furong` 目录安装好 npm 依赖后执行以下命令。

```sh
sh compile.sh
sh encode.sh douyin
```

成片输出到 `exports/`。设置 `FFMPEG` 可以指定 FFmpeg 的可执行文件路径。将 `douyin` 换成 `tall` 或 `wide` 可获得 24 秒循环版。渲染任务共用 `job.bin`，请依次运行。

离线预览手机版的 3 个取景点时，可在编译后执行以下命令。这里按 390 × 844 的视口和 2 倍像素密度渲染，镜头使用互动时间线。

```sh
MOBILE=1 DPR=2 node job.mjs 780 1688 4 .58 0 4 8
./render job.bin | ffmpeg -f rawvideo -s 780x1688 -pix_fmt rgba -i - -vf vflip wall-%d.png
```

## 项目结构

| 文件 | 内容 |
| --- | --- |
| [loading.html](furong/loading.html) · [loading.css](furong/loading.css) | 信封、加载进度与失败重试 |
| [app.html](furong/app.html) · [card.css](furong/card.css) · [card-art.svg](furong/card-art.svg) | 祝福和信件、横竖屏与打印排版、挂饰和邮戳 |
| [scene.mjs](furong/scene.mjs) · [panda.mjs](furong/panda.mjs) · [shaders.mjs](furong/shaders.mjs) | 程序化松针、挂饰、材质、粒子和灯光 |
| [camera.mjs](furong/camera.mjs) | 手机端的远景、镜头推进、循环衔接和取景范围 |
| [app.mjs](furong/app.mjs) · [webgl.mjs](furong/webgl.mjs) · [lite.mjs](furong/lite.mjs) | 手势、实时三维渲染和轻量模式 |
| [touch-fx.mjs](furong/touch-fx.mjs) · [chime.mjs](furong/chime.mjs) · [music.mjs](furong/music.mjs) | 触点动画、实时钟琴和配乐同步 |
| [short.mjs](furong/short.mjs) · [render.cpp](furong/render.cpp) | 短片分镜、收尾时间线和离线渲染 |
| [furong-audio](furong-audio/) | Suno 配乐《雪落蓉城》的网页、循环和短片混音 |

仓库已包含构建网页和渲染视频所需的音频。若需重新生成短片音轨，可安装 NumPy 后在根目录运行 `python3 furong-audio/ending.py`。可选的 `mix.py` 用于从本地原曲重新混音，另需原始 `take-B.wav` 和带 libmp3lame 的 FFmpeg。原曲文件未包含在仓库中。

本项目使用 [Three.js](THREE-LICENSE.txt) 和 [Great Vibes 手写字体](furong/type/Great-Vibes-LICENSE.txt)，两份许可均包含在单文件贺卡中。
