#!/usr/bin/env bash
# In the tool box: the tests of src/core, once on this computer under the sanitizers and once more as WebAssembly. All checks have to pass in both. Some of
# "ears" run only natively, broken files and several threads for example, so the two numbers of checks differ there
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -r "$out"' EXIT
wasm="--target=wasm32-wasi --sysroot=/usr -isystem /usr/include/wasm32-wasi -L/usr/lib/wasm32-wasi -msimd128 -mbulk-memory -Wl,-z,stack-size=1048576 -Wl,--max-memory=1073741824"
failed=0
one() {         # NAME HOW COMMAND...: a test, and how many checks it counts
  local name=$1 how=$2; shift 2
  local log=$out/$name.$how.log
  if "$@" > "$log" 2>&1 && grep -q '^ok' "$log"; then
    printf 'ok      %-12s %-7s %s checks\n' "$name" "$how" "$(grep -c '^ok' "$log")"
  else
    printf 'FAILED  %-12s %s\n' "$name" "$how"; tail -15 "$log"; failed=1
  fi
}
mkdir "$out/native" "$out/wasm"
# shellcheck disable=SC2086
{
  printf '%s\n' src/core/*.c | xargs -P 8 -I{} sh -c "clang-19 -std=gnu11 -g -O1 -Wall -Wextra -Wno-unknown-pragmas -fsanitize=address,undefined -fno-sanitize-recover=all -c {} -o $out/native/\$(basename {}).o &&
    clang-19 ${wasm%%-L*} -msimd128 -mbulk-memory -O2 -std=gnu11 -Wall -Wextra -Wno-unknown-pragmas -c {} -o $out/wasm/\$(basename {}).o"
  # No archives: llvm-ar 19 also lists the static functions of a WebAssembly file, and ours that is called "read" would hide that of the C library
  for t in ${*:-$(cd test && ls ./*.c | sed '/fuzz-/d; s/^\.\///; s/\.c$//')}; do
    clang-19 -std=gnu11 -g -O1 -w -fsanitize=address,undefined -fno-sanitize-recover=all -o "$out/$t" "test/$t.c" "$out"/native/*.o -lm || { echo "FAILED  $t does not compile"; failed=1; continue; }
    clang-19 $wasm -std=gnu11 -O2 -w -o "$out/$t.wasm" "test/$t.c" "$out"/wasm/*.o -lm || { echo "FAILED  $t does not compile as WebAssembly"; failed=1; continue; }
    one "$t" native "$out/$t"
    one "$t" wasm node --no-warnings test/wasi.mjs "$out/$t.wasm"
  done
}
exit $failed
