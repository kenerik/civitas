set -eu
cd "$HOME/civitas"
root="$HOME/civitas-private/qwen"
until [ "$(cat "$root/battle/phase")" = done ];do sleep 15;done
test "$(wc -l < "$root/battle/results.jsonl")" = 300
python3 -I local/qwen_watch_v2.py > "$root/battle2/watch.log" 2>&1 &
watcher=$!
trap 'kill "$watcher" 2>/dev/null || true' EXIT
sleep 70
python3 -I local/qwen_battle_v2.py
wait "$watcher"
trap - EXIT
python3 -I local/qwen_summary_v2.py > "$root/battle2/summary.json"
