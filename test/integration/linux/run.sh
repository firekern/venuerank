#!/bin/bash
# Runs test/integration/run.sh against the official Zotero Linux build in a
# container, so Linux is covered from any machine with Docker. It loads the
# venuerank.xpi already built: run npm run build first.
# Results: test/integration/out-linux/results.json and *.png
#   bash test/integration/linux/run.sh
#   ZOTERO_VERSION=7.0.32 LOCALE=it-IT bash test/integration/linux/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
out="$repo/test/integration/out-linux"
version="${ZOTERO_VERSION:-10.0.8}"
image="venuerank-zotero:$version"

[ -f "$repo/venuerank.xpi" ] || { echo "No venuerank.xpi: run npm run build first." >&2; exit 1; }

# Zotero 7 has no ARM build for Linux, so on an ARM machine it runs as emulated x86.
platform=()
case "$version" in 7.*) platform=(--platform linux/amd64) ;; esac

mkdir -p "$out"
# Cached layers make this a no-op after the first build.
docker build --quiet ${platform[@]+"${platform[@]}"} --target zotero --build-arg ZOTERO_VERSION="$version" -t "$image" "$here" > /dev/null

# The repo is read-only so the run cannot write anywhere but $OUT.
docker run --rm --init ${platform[@]+"${platform[@]}"} \
	-v "$repo:/venuerank:ro" -v "$out:/venuerank/test/integration/out-linux" \
	-e OUT=/venuerank/test/integration/out-linux -e TIMEOUT -e DARK -e LOCALE \
	"$image" bash /venuerank/test/integration/linux/entry.sh
