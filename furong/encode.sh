#!/bin/sh
set -eu
cd "$(dirname "$0")"
ff=${FFMPEG:-ffmpeg}
out=${OUT:-../exports}
mkdir -p "$out"
rate="-crf 15.5"
export SHORT=0
sound=chengdu-snow
case "$1" in
 douyin) w=1440; h=2560; ww=1080; hh=1920; file=蓉城星雪·星光落定; SHORT=1; sound=chengdu-ending; rate="-crf 17 -maxrate 19M -bufsize 32M" ;;
 tall) w=1440; h=2560; ww=1080; hh=1920; file=蓉城星雪·竖屏 ;;
 wide) w=2560; h=1440; ww=1920; hh=1080; file=蓉城星雪·横屏 ;;
 *) exit 2;;
esac
FPS=60 node job.mjs "$w" "$h" 4 1
./render job.bin | "$ff" -hide_banner -loglevel warning -y -f rawvideo -pix_fmt rgba -s "${w}x${h}" -framerate 60 -i - -i "../furong-audio/$sound.wav" -vf "vflip,scale=${ww}:${hh}:flags=lanczos+accurate_rnd:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -profile:v high -preset fast $rate -threads 8 -g 120 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart -metadata title="蓉城星雪 · 成都" -metadata comment="原创三维动画《蓉城星雪》 · Suno 配乐《雪落蓉城》" "$out/$file.mp4"
