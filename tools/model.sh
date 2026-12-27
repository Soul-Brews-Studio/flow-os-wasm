#!/usr/bin/env bash
# Fetches the model for speech to text (34 MB) with its licence and notice from the releases of this repository into .work/model/, and checks it.
# ./build puts it into the page
set -euo pipefail
cd "$(dirname "$0")/.."
from=https://github.com/Soul-Brews-Studio/flow-os-wasm/releases/download/model-1
mkdir -p .work/model
cd .work/model
for f in LICENSE.txt NOTICE.txt ears.bin; do
  [ -s $f ] || { curl -fL --retry 5 --retry-all-errors -o $f.part "$from/$f" && mv $f.part $f; }
done
sha256sum -c ../../model.sha256 || { echo "ears.bin is damaged. Remove .work/model/ears.bin and try again" >&2; exit 1; }
