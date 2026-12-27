#!/usr/bin/env bash
# In the tool box: random and broken input for the parts of src/core that get something from outside, under the sanitizers
#   test/fuzz.sh [SECONDS] [NAME ...]      so long for each of them (20); all, or only these: ears flow phrase ...
set -euo pipefail
cd "$(dirname "$0")/.."
seconds=${1:-20}; shift || true
out=$(mktemp -d)
trap 'rm -r "$out"' EXIT
flags="-std=gnu11 -g -O1 -w -fno-sanitize-recover=all"
mkdir "$out/plain"
# shellcheck disable=SC2086
printf '%s\n' src/core/*.c | xargs -P 8 -I{} sh -c "clang-19 $flags -fsanitize=fuzzer-no-link,address,undefined -c {} -o $out/plain/\$(basename {}).o"
fuzz() {
  local name=$1 seeds=$out/$1.seeds
  mkdir "$seeds"
  # Some tests can write down what they try: the fuzzer goes on from there
  if grep -q argc "test/$name.c"; then
    clang-19 $flags -fsanitize=address,undefined -o "$out/$name" "test/$name.c" "$out"/plain/*.o -lm && "$out/$name" "$seeds" > /dev/null
  fi
  clang-19 $flags -fsanitize=fuzzer,address,undefined -o "$out/fuzz-$name" "test/fuzz-$name.c" "$out"/plain/*.o -lm &&
    "$out/fuzz-$name" -max_total_time="$seconds" -timeout=5 -max_len=4000 -rss_limit_mb=800 "$seeds"
}
[ $# -gt 0 ] || set -- $(cd test && ls fuzz-*.c | sed 's/^fuzz-//; s/\.c$//')
declare -A running
for name; do fuzz "$name" > "$out/$name.log" 2>&1 & running[$name]=$!; done
failed=0
for name; do
  if wait "${running[$name]}"; then
    printf 'ok      %-12s %s\n' "$name" "$(sed -n 's/^Done \([0-9]*\) runs in \([0-9]*\) second.*/\1 tries in \2 s/p' "$out/$name.log")"
  else
    printf 'FAILED  %s\n' "$name"; tail -30 "$out/$name.log"; failed=1
  fi
done
exit $failed
