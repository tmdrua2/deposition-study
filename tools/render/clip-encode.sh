#!/bin/bash
cd /home/user/render; mkdir -p mp4
n=$1
ffmpeg -loglevel error -y -framerate 12 -i out/clip_$n/f_%04d.jpg -vf "minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1,format=yuv420p" -c:v libx264 -preset slow -crf 24 -movflags +faststart -an mp4/$n.mp4
