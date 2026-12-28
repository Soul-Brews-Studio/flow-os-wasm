# Flow OS on the web

**Talk to the page, and the orb moves with your voice: https://soul-brews-studio.github.io/flow-os-wasm/**

[![The orb, and under it a Thai sentence that the page has just written down](web/og.jpg)](https://soul-brews-studio.github.io/flow-os-wasm/)

A small system that was written for a Raspberry Pi without any Linux. Here its C code runs in the browser as WebAssembly:

- it draws the orb and every letter itself, 1280x720 at up to 60 pictures a second, on one thread and without the GPU;
- it hears a microphone, finds the phrases in what is said, and writes them down as text. Thai only;
- it has a shell, settings in a file `flow.txt`, a log, and a screen that says why when it crashes.

There is no server behind it. The sound stays in the browser. The model for speech to text (34 MB) is loaded only when you ask for it, and the browser
keeps it for the next time. Once the page and the model are there, it writes down what you say without a network.

The browser remembers the permission for the microphone for the whole address `soul-brews-studio.github.io`, not for this page alone. You can take it back
in its settings.

It needs Chrome or Edge 97, Firefox 105, Safari 16.4, or something newer.

## Run it yourself

You need docker; the compiler comes in a box of its own.

```sh
git clone https://github.com/Soul-Brews-Studio/flow-os-wasm
cd flow-os-wasm
tools/model.sh                               # the model for speech to text, 34 MB. Without it, everything else works
./build                                      # -> site/
python3 -m http.server -d site 8000          # http://localhost:8000
```

The microphone works on `localhost` and on https pages only: that is a rule of the browsers.

## How it works

```
 microphone ──> AudioWorklet ──────> worker: flow.wasm ─────> canvas
 or example     packets of 10 ms     sound, phrases,          up to 60 pictures
                48 kHz, 16 bit       orb, letters, shell      a second
                                        │         ▲
                               a phrase │         │ its text
                                        ▼         │
                                     worker: ears.wasm
                                     speech to text, with the model
```

The page itself only passes things on. It may be busy, and neither the picture nor the sound notices.

A browser can end a page in the middle of its work, for example when memory gets short. Safari then loads it again by itself. The tab remembers what the
page was doing, so the page can say it, and starts with a smaller picture and without the model.

| | |
|---|---|
| [src/core/](src/core) | what thinks and draws: the same C files as on the Raspberry Pi. They know nothing about a browser |
| [src/web/](src/web) | what is around them in the browser: files, the screen, the shell, the microphone |
| [web/](web) | the page, its two workers and the AudioWorklet. Plain JavaScript, no packages |
| [test/](test) | the tests |
| [tools/](tools) | how the letters, the tables and the speech model were made |

## Tests

```sh
docker run --rm --network none --tmpfs /tmp:exec -v "$PWD:/repo" -w /repo "$(./build --box)" test/core.sh     # src/core, native with sanitizers and as WebAssembly
node test/system.mjs .work/model/ears.bin    # the whole system without a browser
test/page.sh                                 # the finished page in Chromium, Firefox and WebKit
```

The parts that get something from outside (sound, the model file, `flow.txt`, texts) also have fuzzers: `test/fuzz.sh 60`, in the same box as `test/core.sh`.

[The workflow](.github/workflows/page.yml) runs all of them, and the page is only published if they pass. The microphone is tested in Chromium and
Firefox; WebKit, the engine of Safari, has none in the test. Nobody has tried a real iPhone yet.

## What it is not

- It is no emulated Raspberry Pi. There is no kernel and no driver in here.
- The version for the Raspberry Pi has started on one real board so far, a 3 A+ with a microphone HAT. How fast it is there nobody has measured yet. Its code: [flow-os-pi](https://github.com/Soul-Brews-Studio/flow-os-pi).
- The speech model is a small one: about 9 of 100 letters are wrong in Thai sentences that somebody reads out.

## Licence

GPL-3.0-or-later. Fonts, the example sentence and the speech model have licences of their own: see [LICENCES.md](LICENCES.md). The model is
"Based on OpenThai2.1 ASR Edge made available by iApp Technology Co., Ltd. under the OpenThai Community License 1.1. Modified by Soul Brews Studio."
