#!/bin/sh
# Rebuild "How to Cross the Square" (32 s) from source: sh build.sh
# Needs the Lemo-Opuscar library (LIB), its core install (setup.sh deps), Node, Python and ffmpeg 7+ on PATH.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-/root/lemo-opuscar}
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the library folder"; exit 1; }
mkdir -p "$HERE/out"
cd "$LIB"
"$LIB/.venv/bin/python" core/audio/sampler.py --need "$HERE/mix.py"       # sample libraries first, before the long render
node core/render/events.mjs "$HERE"                                        # picture events -> events.json (they drive the foley)
node core/render/readcheck.mjs "$HERE"                                     # every on-screen text stays long enough
"$LIB/.venv/bin/python" "$HERE/mix.py"                                     # score + foley + room tone -> out/mix.wav
node core/render/video.mjs "$HERE" --fps 24 --workers 3 --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/bhaktapur-crossing.mp4" 24 3
node core/render/still.mjs "$HERE" 29.5 --q nosubs=1 --prefix poster_ --out "$HERE/out" && cp "$HERE/out/poster_29.5.jpg" "$HERE/poster.jpg"
