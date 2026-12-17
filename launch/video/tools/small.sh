#!/bin/sh
# Two passes to a file under 10 MB: ./tools/small.sh <master.mp4>  makes <master>-10mb.mp4
set -e; I=$1; O="${I%.mp4}-10mb.mp4"; D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$I"); B=$(echo "(9400000*8/$D-128000)/1000" | bc); P=$(mktemp -d)/p
ffmpeg -v error -y -i "$I" -r ${FPS:-30} -c:v libx264 -preset slower -b:v ${B}k -pass 1 -passlogfile "$P" -pix_fmt yuv420p -an -f null /dev/null
ffmpeg -v error -y -i "$I" -r ${FPS:-30} -c:v libx264 -preset slower -b:v ${B}k -maxrate $((B*3))k -bufsize $((B*4))k -pass 2 -passlogfile "$P" -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$O"; ls -l "$O"
