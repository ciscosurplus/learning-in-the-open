#!/bin/sh
# Make a web version of one image or video and print its media.yml entry.
#
#   scripts/add-media.sh <slug> <source-file> <name> [start-seconds] [duration-seconds] [--mute]
#
#   scripts/add-media.sh <slug> <source-file> <name> --keep-frames
# Use --keep-frames for short web-ready H.264 tests. Keeps the encoded picture, drops audio.
# Images: JPEG, at most 1600 px on the long edge, plus a 640 px thumb.
# Videos: H.264 + AAC, at most 1280 px on the long edge, faststart, plus a poster JPEG.
#         Optional start and duration trim the clip (default: whole clip, capped at 30 s). LITO_CRF defaults to 28.
# Metadata, including GPS, is stripped. The original is never modified or copied.
set -eu

if [ $# -lt 3 ]; then
  sed -n '2,10p' "$0"
  exit 64
fi

slug=$1
src=$2
name=$3
start=${4:-0}
dur=${5:-30}
mute=0
for arg in "$@"; do [ "$arg" = "--mute" ] && mute=1; done
case $start in --mute) start=0 ;; esac
case $dur in --mute) dur=30 ;; esac

root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/public/media/$slug"
mkdir -p "$out"

if [ ! -f "$src" ]; then
  echo "No such file: $src" >&2
  exit 66
fi

ext=$(printf '%s' "${src##*.}" | tr '[:upper:]' '[:lower:]')
fit() { echo "scale='if(gt(iw,ih),min($1,iw),-2)':'if(gt(iw,ih),-2,min($1,ih))'"; }
probe() { ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$1"; }
size_kb() { wc -c < "$1" | awk '{ print int(($1+1023)/1024) }'; }

case $ext in
  mp4|mov|m4v|webm|mkv)
    kind=video
    file="$out/$name.mp4"
    poster="$out/$name-poster.jpg"
    audio="-c:a aac -b:a 96k"
    if [ "$mute" = 1 ] || ! ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$src" | grep -q .; then
      audio="-an"
    fi
    if [ "$start" = "--keep-frames" ]; then
      if [ "$#" -ne 4 ] || ! ffprobe -v error -select_streams v:0 \
        -show_entries stream=codec_name,pix_fmt,width,height:format=duration,size -of default=nw=1 "$src" |
        awk -F= '{info[$1]=$2} END {exit !(info["codec_name"]=="h264" && info["pix_fmt"]=="yuv420p" &&
          info["width"]<=1280 && info["height"]<=1280 && info["duration"]+0>0 && info["duration"]+0<=30 &&
          info["size"]+0<=8388608)}'; then
        echo "--keep-frames needs an untrimmed H.264 yuv420p clip within the web limits." >&2
        exit 65
      fi
      ffmpeg -nostdin -loglevel error -y -i "$src" -map 0:v:0 -c:v copy -an \
        -map_metadata -1 -map_chapters -1 -movflags +faststart "$file"
    else
      crf=${LITO_CRF:-28}
      case "$crf" in
        [0-9]|[1-4][0-9]|5[01]) ;;
        *) echo "LITO_CRF must be an integer between 0 and 51." >&2; exit 64 ;;
      esac
      # shellcheck disable=SC2086
      ffmpeg -nostdin -loglevel error -y -ss "$start" -t "$dur" -i "$src" \
        -vf "scale=w=1280:h=1280:force_original_aspect_ratio=decrease:force_divisible_by=2" \
        -c:v libx264 -preset slow -crf "$crf" -pix_fmt yuv420p $audio \
        -map_metadata -1 -movflags +faststart "$file"
    fi
    length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$file")
    at=$(awk -v d="$length" 'BEGIN { t = d / 3; if (t > 2) t = 2; printf "%.2f", t }')
    ffmpeg -nostdin -loglevel error -y -ss "$at" -i "$file" -frames:v 1 -q:v 4 -map_metadata -1 "$poster"
    dims=$(probe "$file")
    thumb_rel="media/$slug/$name-poster.jpg"
    ;;
  heic|heif|tif|tiff)
    tmp=$(mktemp -t addmedia).png
    sips -s format png "$src" --out "$tmp" >/dev/null
    "$0" "$slug" "$tmp" "$name"
    rm -f "$tmp"
    exit 0
    ;;
  *)
    kind=image
    file="$out/$name.jpg"
    ffmpeg -nostdin -loglevel error -y -i "$src" -vf "$(fit 1600)" -frames:v 1 -q:v 3 -map_metadata -1 "$file"
    ffmpeg -nostdin -loglevel error -y -i "$src" -vf "$(fit 640)" -frames:v 1 -q:v 4 -map_metadata -1 "$out/$name-thumb.jpg"
    dims=$(probe "$file")
    thumb_rel="media/$slug/$name-thumb.jpg"
    length=""
    ;;
esac

kb=$(size_kb "$file")
if [ "$kb" -gt 8192 ]; then
  echo "Warning: $file is ${kb} KB, over the 8 MB per-file limit. Trim it or use a shorter duration." >&2
fi

w=${dims%x*}
h=${dims#*x}
echo "# $kb KB, project folder now $(du -sh "$out" | cut -f1)"
echo "- id: $name"
echo "  title: "
echo "  kind: $kind"
echo "  file: media/$slug/$(basename "$file")"
echo "  thumb: $thumb_rel"
echo "  original: $(printf "%s" "$src" | sed "s|^$HOME|~|")"
echo "  width: $w"
echo "  height: $h"
if [ -n "$length" ]; then
  printf '  duration: %.1f\n' "$length"
fi
