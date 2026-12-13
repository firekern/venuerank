#!/bin/bash
# Starts a separate Zotero (/Applications/Zotero.app on macOS; on Linux the binary
# in $ZOTERO_BIN) with a throwaway profile and library, loads Venue Rank and runs
# tester/bootstrap.js. Your own Zotero profile and library are never touched, and
# a Zotero you have open keeps running: -no-remote keeps them apart.
# Results: test/integration/out/results.json and *.png, or $OUT if set.
#   bash test/integration/run.sh              # builds venuerank.xpi first
#   XPI=1 bash test/integration/run.sh        # the venuerank.xpi already built (CI, Docker)
#   LOCALE=it-IT bash test/integration/run.sh # Zotero, and so Venue Rank, in Italian
#   HEADLESS=1 bash test/integration/run.sh   # macOS without a window: no rows are drawn
#   DARK=1 bash test/integration/run.sh       # dark theme, for screenshots
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd -P)"
repo="$(cd "$here/../.." && pwd -P)"
base="$HOME/.cache/venuerank-integration"
out="${OUT:-$here/out}"

rm -rf "$base"
# Emptied rather than removed: $OUT may be a container bind mount.
mkdir -p "$base/profile/extensions" "$base/data" "$out"
find "$out" -mindepth 1 -delete
# Zotero 10 ignores a pointer file to an unpacked folder, so both go in as .xpi.
[ "${XPI:-0}" = 1 ] || bash "$repo/build.sh" > /dev/null
cp "$repo/venuerank.xpi" "$base/profile/extensions/venuerank@firekern.github.io.xpi"
(cd "$here/tester" && zip -qr "$base/profile/extensions/venuerank-tester@firekern.github.io.xpi" .)
cp "$here/profile.js" "$base/profile/user.js"
cat >> "$base/profile/user.js" <<PREFS
user_pref("extensions.zotero.dataDir", "$base/data");
user_pref("extensions.venuerank-tester.outDir", "$out");
user_pref("extensions.venuerank-tester.fixtures", "$repo/test/fixtures");
user_pref("intl.locale.requested", "${LOCALE:-en-US}");
user_pref("ui.systemUsesDarkTheme", $([ "${DARK:-0}" = 1 ] && echo 1 || echo 0));
PREFS

size=(MOZ_HEADLESS_WIDTH=1500 MOZ_HEADLESS_HEIGHT=900)
if [ "$(uname)" = Darwin ]; then
	mode=(MOZ_HEADED=1)
	[ "${HEADLESS:-0}" = 1 ] && mode=(MOZ_HEADLESS=1 "${size[@]}")
	# macOS has no timeout(1): a watchdog kills this instance, and only this one, by its pid.
	env "${mode[@]}" "${ZOTERO_APP:-/Applications/Zotero.app}/Contents/MacOS/zotero" \
		-profile "$base/profile" -no-remote -ZoteroDebugText > "$out/zotero-debug.log" 2>&1 &
	pid=$!
	# Its sleep must not hold this script's output open after Zotero quits, and must
	# die with the watchdog: killing a subshell leaves its child running otherwise.
	(
		trap 'kill "$sleeper" 2>/dev/null; exit 0' TERM
		sleep "${TIMEOUT:-420}" &
		sleeper=$!
		wait "$sleeper"
		kill "$pid" 2>/dev/null
	) > /dev/null 2>&1 &
	watchdog=$!
	# Not a job of this shell: killing it later prints nothing.
	disown "$watchdog"
	wait "$pid" || true
	kill "$watchdog" 2>/dev/null || true
else
	# Linux, in CI's container: no display, so always headless.
	env MOZ_HEADLESS=1 "${size[@]}" timeout "${TIMEOUT:-420}" "${ZOTERO_BIN:?set ZOTERO_BIN to the zotero binary}" \
		-profile "$base/profile" -no-remote -ZoteroDebugText > "$out/zotero-debug.log" 2>&1 || true
fi

if [ ! -f "$out/results.json" ]; then
	echo "No results. Last debug lines:"
	grep -E "vr-tester|venuerank|Error" "$out/zotero-debug.log" | tail -30
	exit 1
fi
node -e '
const r = require(process.argv[1]);
let failed = 0;
let skipped = 0;
for (const c of r.checks) {
	if (c.skipped) {
		console.log("  – " + c.name + "  (skipped: " + c.skipped + ")");
		skipped++;
		continue;
	}
	console.log((c.ok ? "  ✔ " : "  ✖ ") + c.name + (c.ok || c.detail === null ? "" : "  → " + JSON.stringify(c.detail)));
	failed += !c.ok;
}
for (const e of r.errors) { console.log("  ERROR " + e); failed++; }
console.log(failed ? failed + " failed" : "all " + (r.checks.length - skipped) + " checks passed" + (skipped ? ", " + skipped + " skipped" : ""));
process.exit(failed ? 1 : 0);
' "$out/results.json"
