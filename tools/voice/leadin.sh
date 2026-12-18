#!/bin/bash
# Copy out7 → repo audio with 200 ms extra lead-in silence (so phones/earbuds don't clip the first sound).
set -e
S=${SCRATCH:?set SCRATCH to the working dir that holds tts/out7}
R=$(cd "$(dirname "$0")/../.." && pwd)/audio
cd $S/tts/out7
find . -name '*.m4a' ! -name '*.tmp.m4a' | sed 's#^\./##' | xargs -P4 -I{} sh -c '
  mkdir -p "$(dirname "'$R'/{}")"
  ffmpeg -loglevel error -y -i "{}" -af "adelay=200:all=1" -c:a aac -b:a 56k -movflags +faststart "'$R'/{}.tmp.m4a" && mv "'$R'/{}.tmp.m4a" "'$R'/{}"'
echo PADDED $(find . -name '*.m4a' | wc -l)
