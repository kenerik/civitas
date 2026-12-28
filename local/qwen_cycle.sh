#!/bin/bash
set -eu
umask 077
cd "$HOME/civitas"
export XDG_RUNTIME_DIR=/run/user/$(id -u)
export DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus
base="$HOME/civitas-private/qwen"
test -S "$XDG_RUNTIME_DIR/bus" || exit 0
test "$(cat "$base/battle2/phase")" = done || exit 0
test ! -e "$base/paused" || exit 0
test "$(pgrep -xc cardano-node)" = 3 || exit 0
test "$(df -BG --output=avail "$base"|tail -1|tr -dc '0-9')" -gt 100 || exit 0
/usr/bin/timeout 720 /usr/bin/python3 -I local/qwen_pilot_v2.py 8 > "$base/last-batch.log" 2>&1
/usr/bin/python3 -I local/qwen_report.py > "$base/summary.tmp"
mv "$base/summary.tmp" "$base/summary.json"
