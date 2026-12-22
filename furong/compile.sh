#!/bin/sh
set -eu
cd "$(dirname "$0")"
clang++ -std=c++17 -O3 -Wall -Wextra render.cpp -framework OpenGL -o render
