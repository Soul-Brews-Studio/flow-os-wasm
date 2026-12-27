# The box in which everything gets built and tested. ./build makes it by itself
FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979
RUN apt-get update && apt-get install -y --no-install-recommends \
      clang-19 lld-19 llvm-19 libclang-rt-19-dev libc6-dev wasi-libc libclang-rt-19-dev-wasm32 nodejs python3 ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
