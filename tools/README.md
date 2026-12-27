# Tools

`../build` needs only the box of [Dockerfile](Dockerfile). The rest is here for whoever wants to change something that was computed: each of these
files can be made again. The letters and the model come out the same, byte for byte. The word table and the net are made from collections that have to be
downloaded, so they may come out a little different.

| Makes | From | How |
|---|---|---|
| `src/core/letters-px.c` | the font JetBrains Mono | `tools/make-letters.py /usr/share/fonts/truetype/jetbrains-mono src/core/letters-px.c` |
| `src/core/thai-font.c` | two fonts of IBM Plex | `tools/make-thai.py FOLDER src/core/thai-font.c` |
| `src/core/thai-words.c` | Thai sentences of Common Voice | `tools/cut-thai.py`, then `tools/make-thai-words.c` |
| `src/core/phrase-net.h` | FLEURS, FSD50K, DEMAND, Free Music Archive | `tools/phrases/net.py`, which runs `train.c` |
| `.work/model/ears.bin` | [OpenThai2.1 ASR Edge](https://huggingface.co/iapp/OpenThai2.1-ASR-Edge-20261205) | `tools/ears/get.sh openthai`, then `uv run --script tools/ears/convert.py openthai .work/models .work/model/ears.bin` |

Each script says at its top what it needs. For the two fonts that is, on Debian 13, `python3-pil python3-numpy python3-freetype libharfbuzz0b
fonts-jetbrains-mono`, and from [IBM/plex](https://github.com/IBM/plex) at commit `8b06138d4db20ddf4436d25717e9e6fe0be7ed7f` the files
`IBMPlexSansThaiLooped-SemiBold.ttf` and `IBMPlexSans-SemiBold.ttf` in one folder.

[ears/FORMAT.md](ears/FORMAT.md) describes the model file, and what an engine has to compute with it. `ears/ears.py` does that in PyTorch, slowly and
plainly; `ears/golden.py` writes down what comes out after each step, so that `test/ears.c` can compare the C engine with it. `convert.py` also takes
Pathumma (`pathumma`) and Typhoon ASR Edge (`edge`). The page wants the file whose SHA-256 is in [model.sha256](../model.sha256).
