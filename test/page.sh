#!/usr/bin/env bash
# The finished page in real browsers, without a network: test/page.sh [chromium] [firefox] [webkit]
set -euo pipefail
cd "$(dirname "$0")/.."
box=flow-os-wasm-browsers:$(sha256sum tools/Dockerfile.browsers | cut -c1-12)
docker image inspect "$box" > /dev/null 2>&1 || docker build -t "$box" - < tools/Dockerfile.browsers
exec docker run --rm --init --network none --user "$(id -u):$(id -g)" -e HOME=/tmp --shm-size 1g ${PAGE_BOX:-} -v "$PWD:/repo:ro" ${PAGE_OUT:+-v "$PAGE_OUT:/out"} -w /repo "$box" sh -c '
    pulseaudio --start --exit-idle-time=-1 2> /dev/null
    pactl load-module module-null-sink sink_name=room > /dev/null && pactl load-module module-null-sink sink_name=desk > /dev/null
    pactl load-module module-remap-source master=room.monitor source_name=microphone source_properties=device.description=Microphone > /dev/null
    pactl set-default-sink desk && pactl set-default-source microphone
    exec node test/page.mjs "$@"' page "$@"
