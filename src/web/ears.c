// The other worker of the page: it has the model for speech (ears.bin) and writes down one phrase after the other. A module of its own, so that the
// picture moves on while it thinks. JavaScript calls it piece by piece, and can tell in between how far it is.
#include "../core/ears.h"
#include "../core/ears-tidy.h"
#include <stdlib.h>

#ifdef __wasm__
#define OUT(name) __attribute__((export_name(#name)))
#else
#define OUT(name)
#endif

enum { LONGEST = 20 * EARS_RATE };

static struct ears *ears;
static int16_t phrase[LONGEST];
static char words[4096];

OUT(take) void *take(size_t n) { return aligned_alloc(64, (n + 63) & ~(size_t)63); }

OUT(open) int open(const void *model, size_t n)                // 1: ready. 0: broken, or a model of another kind. -1: there is not enough memory
{
    const size_t size = ears_size(model, n, LONGEST);
    void *m = size ? take(size) : NULL;
    if (!size) return 0;
    if (!m) return -1;
    ears = ears_start(m, model, n, LONGEST);
    return ears != NULL;
}

OUT(phrase) int16_t *phrase_out(void) { return phrase; }       // the sound belongs here
OUT(most) int most(void) { return LONGEST; }
OUT(begin) void begin(int samples) { ears_hear(ears, phrase, samples < LONGEST ? samples : LONGEST); }

OUT(step) int step(void)                                       // some work, a few ms. 0: the text is ready
{
    const int n = ears_pieces(ears);
    for (int i = 0; i < n; i++) ears_piece(ears, i);
    return n > 0;
}

OUT(done) float done(void) { return ears_done(ears); }         // 0 to 1

OUT(text) const char *text_out(int ready)                      // so far, or all of it: then numbers become digits
{
    ears_text(ears, words, sizeof words);
    if (ready) ears_tidy(words);
    return words;
}
