# 蓉城星雪 · Chengdu Christmas

一棵可以用指尖奏响的成都圣诞树。松枝间挂着芙蓉和戴红围巾的熊猫，金色光带从树下盘旋而上。点一下「许愿」，松针散成星尘，树顶的太阳神鸟随琴声展开。

[下载单文件互动页](https://raw.githubusercontent.com/BartLiu0820/codexxmas/main/index.html) · [下载竖屏短片《星光落定》](https://raw.githubusercontent.com/BartLiu0820/codexxmas/main/media/chengdu-christmas.mp4) · [查看高清封面](media/cover.jpg)

<p align="center">
  <a href="media/chengdu-christmas.mp4"><img src="media/cover.jpg" width="310" alt="金色太阳神鸟围绕树顶，熊猫悬挂在芙蓉和星光之间"></a>
</p>

## 体验互动页

手机端从雪夜远景开场。镜头穿过前景飘雪，在第 4 秒左右接近全景，第 8 秒移至熊猫挂饰。金色神鸟展开后，镜头逐渐退回初始位置，24 秒循环播放。

将根目录的 [index.html](index.html) 保存到电脑，用浏览器打开。音乐、场景和着色器都已内嵌，可以离线运行。若浏览器限制自动播放，轻触画面即可开启音乐。

| 操作 | 效果 |
| --- | --- |
| 轻触画面 | 星光、芙蓉、雪晶依次绽放，触点位置改变钟琴音高 |
| 单指拖动 | 左右旋转树身，上下调整取景 |
| 双指缩放或滚动鼠标滚轮 | 靠近松针和挂饰 |
| 许愿 | 奏出三个音符，点亮树顶的太阳神鸟 |
| 自动运镜 | 在全景和自动镜头之间切换 |
| 声波与相机按钮 | 切换配乐和触点音效，或保存不含控件的画面 |

三维场景使用 WebGL 2。不支持时页面会切换到轻量飘雪模式，保留触点特效、音乐和缩放。系统开启减少动态效果时，页面从暂停状态开始。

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

生成的网页位于 `exports/index.html`。要更新仓库根目录的网页，在 `furong` 下运行 `OUT=.. npm run build`。测试会检查手机画幅下的推进和首尾衔接，并用模拟触摸事件和音频接口检查自动播放、轻触解锁、拖动、缩放、静音和切换到后台等情形。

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
| [scene.mjs](furong/scene.mjs) · [panda.mjs](furong/panda.mjs) · [shaders.mjs](furong/shaders.mjs) | 程序化松针、挂饰、材质、粒子和灯光 |
| [camera.mjs](furong/camera.mjs) | 手机端的远景、镜头推进、循环衔接和手势接管 |
| [app.mjs](furong/app.mjs) · [webgl.mjs](furong/webgl.mjs) · [lite.mjs](furong/lite.mjs) | 手势、实时三维渲染和轻量模式 |
| [touch-fx.mjs](furong/touch-fx.mjs) · [chime.mjs](furong/chime.mjs) · [music.mjs](furong/music.mjs) | 触点动画、实时钟琴和配乐同步 |
| [short.mjs](furong/short.mjs) · [render.cpp](furong/render.cpp) | 短片分镜、收尾时间线和离线渲染 |
| [furong-audio](furong-audio/) | Suno 配乐《雪落蓉城》的网页、循环和短片混音 |

仓库已包含构建网页和渲染视频所需的音频。若需重新生成短片音轨，可安装 NumPy 后在根目录运行 `python3 furong-audio/ending.py`。可选的 `mix.py` 用于从本地原曲重新混音，另需原始 `take-B.wav` 和带 libmp3lame 的 FFmpeg。原曲文件未包含在仓库中。

本项目使用 Three.js，详见 [Three.js 许可](THREE-LICENSE.txt)。
