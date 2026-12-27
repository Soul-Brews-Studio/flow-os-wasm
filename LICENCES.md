# Licences

The code of this project is under the GNU General Public License, version 3 or (at your option) any later version: see [LICENSE](LICENSE).
Copyright (c) 2026 Soul Brews Studio. This is not a product of Raspberry Pi Ltd; "Raspberry Pi" is their trademark.

| On the page | Licence | Source |
|---|---|---|
| our system: `flow.wasm`, `ears.wasm` and the page around them | GPL-3.0-or-later | this repository |
| the C library in both `.wasm` files: wasi-libc, and the small helpers of LLVM's compiler-rt | wasi-libc: Apache-2.0 with LLVM exception, Apache-2.0 or MIT, with parts of musl (MIT, Copyright (c) 2005-2020 Rich Felker, et al.); compiler-rt: Apache-2.0 with LLVM exception | https://github.com/WebAssembly/wasi-libc, https://github.com/llvm/llvm-project |
| the letters on the orb: JetBrains Mono | SIL Open Font License 1.1, Copyright 2020 The JetBrains Mono Project Authors | [src/core/letters-px.c](src/core/letters-px.c), which has the whole text of it |
| the Thai letters on the orb: IBM Plex Sans Thai Looped and IBM Plex Sans, both SemiBold | SIL Open Font License 1.1, Copyright © 2017 IBM Corp. with Reserved Font Name "Plex" | [src/core/thai-font.c](src/core/thai-font.c), which has the whole text of it, made from https://github.com/IBM/plex |
| the letters of the page, `fonts/`: made from IBM Plex Sans Thai, with fewer signs and therefore under another name; and JetBrains Mono, with fewer signs | SIL Open Font License 1.1, the same owners | https://github.com/IBM/plex, https://github.com/JetBrains/JetBrainsMono |
| the small pictures on the buttons: Lucide 0.468.0 | [ISC](#isc-licence-of-lucide) | https://github.com/lucide-icons/lucide |
| where Thai words begin, a table in `flow.wasm` | our own numbers, learned from sentences of [Common Voice](https://github.com/common-voice/common-voice) (CC0) that PyThaiNLP's newmm (word list: CC0) and deepcut (MIT) had cut into words | [src/core/thai-words.c](src/core/thai-words.c) |
| the small net that knows a voice when it hears one, in `flow.wasm` | our own numbers, see [below](#what-the-small-net-has-heard) | [src/core/phrase-net.h](src/core/phrase-net.h) |
| `moon.wav`, the example: one sentence of [FLEURS](https://huggingface.co/datasets/google/fleurs) by Google, the clip 10101128707722413083 of the Thai test set, unchanged | CC-BY-4.0 | [test/moon.wav](test/moon.wav) |
| only in the tests: another sentence of FLEURS, the clip 14728834072142374321 of the Thai development set, without the silence at its ends and 12 dB louder | CC-BY-4.0 | [test/voice.h](test/voice.h) |
| `model/ears.bin`, the model for speech to text | OpenThai Community License 1.1, see [below](#the-model-for-speech-to-text) | https://huggingface.co/iapp/OpenThai2.1-ASR-Edge-20261205 |

How the orb looks and what it takes from the sound is from two programs, both under the [MIT licence](#mit-licence) at the end of this file:
- `flowengine-wgpu`, Copyright (c) 2026 Nat: https://github.com/Soul-Brews-Studio/flowengine
- `the-oracle-voice`, Copyright (c) 2026 Soul Brews Studio.

Parts of the shell on the screen come from [rpi-vnc-baremetal](https://github.com/Soul-Brews-Studio/rpi-vnc-baremetal) (GPL-3.0-or-later).

## The model for speech to text

Based on OpenThai2.1 ASR Edge made available by iApp Technology Co., Ltd. under the OpenThai Community License 1.1. Modified by Soul Brews Studio.

What we changed: its numbers are rounded to 7 bits and stand in another order, so that our own engine can compute with them. It is free for research,
teaching and personal use, and for commercial use up to a revenue of USD 10 million a year; the licence says the rest. It comes with the page as
`model/LICENSE.txt` and its notice as `model/NOTICE.txt`. The model is not in this repository: [tools/model.sh](tools/model.sh) fetches it from
the releases of this repository, together with both texts.

## What the small net has heard

It was trained with these public collections. None of their sounds is in the net, in this repository or on the page.

- [FLEURS](https://huggingface.co/datasets/google/fleurs) by Google (CC-BY-4.0): Thai sentences. Where in them somebody speaks was marked by
  [Silero VAD](https://github.com/snakers4/silero-vad) (MIT).
- [FSD50K](https://zenodo.org/records/4060432) by Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font and Xavier Serra: only clips under CC0 and
  CC-BY, and none with a voice in it.
- [DEMAND](https://zenodo.org/records/1227121) by Joachim Thiemann, Nobutaka Ito and Emmanuel Vincent (CC-BY-4.0): rooms, streets, a car.
- A part of the [Free Music Archive](https://huggingface.co/datasets/benjamin-paine/free-music-archive-commercial-16khz-full), pieces whose licence allows commercial use.

## ISC licence of Lucide

    ISC License

    Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

    Permission to use, copy, modify, and/or distribute this software for any
    purpose with or without fee is hereby granted, provided that the above
    copyright notice and this permission notice appear in all copies.

    THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
    WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
    MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
    ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
    WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
    ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
    OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## MIT licence

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
