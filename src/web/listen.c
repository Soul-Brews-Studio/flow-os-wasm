// The microphone, and speech to text. What the microphone hears gets cut into phrases, and each phrase goes to the other worker of the page, which has
// the model (ears.c). What it makes of it stands on the screen and in the shell. After src/pi/listen.cpp of the system on the Raspberry Pi.
#include "web.h"
#include "../core/phrase.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>

enum { LONGEST = PHRASE_STEPS * PHRASE_STEP };
enum { PATIENCE = 60000, STAYS = 20000, FADES = 400 };         // ms: until nobody waits any more for a text; and how long it can be read

struct speech speech;
static bool changed;                                           // the page on the screen does not show the newest state

// ---- the microphone: 48000 or so many samples a second, always two channels

struct mic mic = { .rate = 48000 };
int gain;
static float louder = 1;
enum { NEWEST = 4096 };                                        // frames that stay for the picture
static int16_t newest[NEWEST][2];
static uint32_t heard;                                         // when the last ones came, in ms

void mic_gain(int db)
{
    gain = db < -20 ? -20 : db > 40 ? 40 : db;
    louder = powf(10, (float)gain / 20);
}

void mic_newest(float *to, int n)
{
    const float g = mic.there && ago(heard) < 250 ? louder / 65536 : 0;    // after that it is silence, not the last sound again and again
    for (int i = 0; i < n; i++) {
        const int16_t *f = newest[(mic.frames - (uint64_t)n + (uint64_t)i) % NEWEST];
        const float v = (float)(f[0] + f[1]) * g;
        to[i] = v > 1 ? 1 : v < -1 ? -1 : v;
    }
}

// ---- phrases

static struct phrase cutter;
static int16_t *phrase;                                        // room for the longest one
static unsigned cut_rate;                                      // for this one the cutter is ready; 0: for none
static struct spoken kept[KEPT];
static struct reading {                                        // a file, instead of the microphone
    int16_t (*sound)[2];                                       // NULL: there is none
    size_t frames, at;
    unsigned rate, told, before;                               // told: this phrase was printed as the last one
    struct shell *asks;
} reading;

const struct spoken *speech_spoken(unsigned number)
{
    const struct spoken *k = &kept[number % KEPT];
    return number && k->number == number ? k : NULL;
}

static void hand_out(void)
{
    struct spoken *k = &kept[++speech.phrases % KEPT];
    memset(k, 0, sizeof *k);
    k->number = speech.phrases, k->ended = now(), k->seconds = (float)cutter.samples / PHRASE_RATE, k->part = -1;
    changed = true;
    page_phrase(phrase, cutter.samples, k->number);
}

static void hear(const int16_t (*from)[2], int n)
{
    for (int used; n > 0; from += used, n -= used)
        if (phrase_hear(&cutter, from, n, &used) == PHRASE_READY) hand_out();
}

static void hear_end(void)
{
    const bool more = cut_rate;
    cut_rate = 0;
    if (more && phrase_end(&cutter) == PHRASE_READY && (speech.on || reading.sound)) hand_out();
}

static void hear_begin(unsigned rate)
{
    hear_end();
    phrase_start(&cutter, cut_rate = rate, phrase, LONGEST);
}

static bool takes(unsigned rate) { return rate == 48000 || rate == 44100 || rate == 32000 || rate == 24000 || rate == 22050 || rate == 16000; }

// ---- to a file

static struct recording { char name[CARD_NAME]; int16_t *file; uint32_t done, all; unsigned rate; struct shell *asks; } recording;
enum { HEAD = 44 };                                            // bytes before the sound in a WAV file

const char *mic_record(int seconds, const char *name, struct shell *s)
{
    if (!mic.there) return "there is no microphone";
    if (recording.file) return "one after the other: something is being recorded";
    if (strlen(name) >= CARD_NAME) return "this name is too long";
    const size_t end = strlen(name);
    if (card_find(name) && (end < 4 || strcmp(name + end - 4, ".wav"))) return "it exists already";       // a new recording takes the place of an older one
    recording = (struct recording){ .all = (uint32_t)seconds * mic.rate, .rate = mic.rate, .asks = s };
    text(recording.name, sizeof recording.name, "%s", name);
    recording.file = room(HEAD + (size_t)recording.all * 4);
    return NULL;
}

static void record_end(const char *trouble)
{
    struct recording *r = &recording;
    if (!r->file) return;
    const uint32_t length = r->done * 4;
    struct { char riff[4]; uint32_t size; char wave[8]; uint32_t n; uint16_t kind, channels; uint32_t rate, bytes; uint16_t block, bits; char data[4]; uint32_t length; }
        head = { { 'R', 'I', 'F', 'F' }, length + 36, { 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ' }, 16, 1, 2, r->rate, r->rate * 4, 4, 16, { 'd', 'a', 't', 'a' }, length };
    _Static_assert(sizeof head == HEAD, "nothing in between");
    memcpy(r->file, &head, sizeof head);
    if (!r->done || !card_write(r->name, r->file, HEAD + length)) {
        if (!trouble) trouble = "the card does not take it";
        free(r->file);
    }
    r->file = NULL;
    shell_print(r->asks, "%s: %.1f seconds%s%s\n", r->name, (double)r->done / r->rate, trouble ? ", then it stopped: " : "", trouble ? trouble : "");
}

static void record(const int16_t (*from)[2], uint32_t n)
{
    struct recording *r = &recording;
    if (!r->file) return;
    if (n > r->all - r->done) n = r->all - r->done;
    memcpy(r->file + HEAD / 2 + 2 * (size_t)r->done, from, (size_t)n * 4);
    r->done += n;
    if (r->done == r->all) record_end(NULL);
}

// ---- from the page

OUT(plug) void plug(int there, unsigned rate, const char *name)
{
    if (!reading.sound) hear_end();                            // whatever was said into the one before
    if (mic.there && (!there || rate != mic.rate)) record_end(there ? "another microphone has taken over" : "the microphone is gone");
    if (there && !takes(rate)) return say("microphone: %s sends %u samples a second, and nobody here can use that", name, rate);
    mic.there = there;
    if (!there) return say("microphone: none any more");
    mic.rate = rate;
    text(mic.name, sizeof mic.name, "%s", name);
    say("microphone: %s, %u Hz", mic.name, rate);
}

OUT(sound) void sound(const int16_t (*from)[2], int n)         // the next frames
{
    if (!mic.there || n <= 0) return;
    for (int i = 0; i < n; i++) memcpy(newest[(mic.frames + (uint64_t)i) % NEWEST], from[i], sizeof *newest);
    mic.frames += (uint64_t)n;
    heard = now();
    record(from, (uint32_t)n);
    if (!speech.on || speech.ears != EARS_READY || reading.sound) return;
    if (cut_rate != mic.rate) hear_begin(mic.rate);
    hear(from, n);
}

// ---- from a file. It has time: the next piece gets heard when all that was said before it is written down

const char *speech_hear(const struct file *f, struct shell *s)
{
    if (speech.ears != EARS_READY) return "there is no model on the card yet that could write it down";
    if (reading.sound) return "another file is being heard";
    const uint8_t *all = (const uint8_t *)f->data;
    static const char no[] = "this is no WAV file with 16 bits, one or two channels, and 16000, 22050, 24000, 32000, 44100 or 48000 samples a second";
    struct { uint16_t kind, channels; uint32_t rate, bytes; uint16_t block, bits; } fmt = { 0 };
    if (f->n < 12 || memcmp(all, "RIFF", 4) || memcmp(all + 8, "WAVE", 4)) return no;
    for (size_t at = 12; at + 8 <= f->n; ) {
        uint32_t size;
        memcpy(&size, all + at + 4, 4);
        const uint8_t *part = all + at + 8;
        const size_t left = f->n - at - 8;
        if (!memcmp(all + at, "fmt ", 4) && size >= sizeof fmt && left >= sizeof fmt) memcpy(&fmt, part, sizeof fmt);
        if (!memcmp(all + at, "data", 4)) {
            if (fmt.kind != 1 || fmt.bits != 16 || !fmt.channels || fmt.channels > 2 || !takes(fmt.rate)) return no;
            const size_t n = (size < left ? size : left) / (2u * fmt.channels);        // some programs do not know the length yet when they begin to write
            if (!n) return "there is nothing in it";
            int16_t (*to)[2] = room(n * sizeof *to);
            for (size_t i = 0; i < n; i++) {
                memcpy(&to[i][0], part + i * 2 * fmt.channels, 2);
                memcpy(&to[i][1], part + (i * fmt.channels + fmt.channels - 1) * 2, 2);
            }
            hear_begin(fmt.rate);                              // first the end of what the microphone has heard
            reading = (struct reading){ to, n, 0, fmt.rate, speech.phrases, speech.phrases, s };
            page_reading(1);
            return NULL;
        }
        if (size > left) break;
        at += 8 + size + (size & 1);
    }
    return no;
}

static void read_on(void)
{
    struct reading *r = &reading;
    if (!r->sound) return;
    while (r->told < speech.phrases) {                         // the texts, one after the other
        const struct spoken *k = speech_spoken(r->told + 1);
        if (k && k->state == SAID_WAITS) return;
        shell_said(r->asks, ++r->told);
    }
    if (r->at < r->frames) {
        const size_t n = r->frames - r->at < 4800 ? r->frames - r->at : 4800;
        hear((const int16_t (*)[2])r->sound + r->at, (int)n);
        r->at += n;
        if (r->at == r->frames) hear_end();
        return;
    }
    if (r->told == r->before) shell_print(r->asks, "no voice in it\n");
    free(r->sound);
    r->sound = NULL;
    page_reading(0);
}

// ---- the one that writes

OUT(ears) void ears_are(int how)                               // enum: none, comes, ready, broken
{
    speech.ears = how;
    if (how == EARS_READY) say("speech: ears.bin is ready");
    if (how == EARS_BROKEN) say("speech: ears.bin is of no use: broken, or a model of another kind");
    if (how != EARS_READY) hear_end();
}

// The text so far, or all of it. part: how much of the work is done, 0 to 1000; 1000: that is all. trouble: the text says what went wrong
OUT(wrote) void wrote(unsigned number, int part, int ms, int trouble, const char *what)
{
    struct spoken *k = &kept[number % KEPT];
    const bool done = trouble || part >= 1000;
    if (done && trouble) speech.failed++;
    else if (done) speech.written++, speech.ms = ms;
    if (k->number != number || k->state != SAID_WAITS) return;
    k->part = part, k->ms = ms;
    const enum said_state state = trouble ? SAID_FAILED : done ? SAID_DONE : SAID_WAITS;
    if (state == k->state && !strcmp(k->text, what)) return;
    k->state = state;
    text(k->text, sizeof k->text, "%s", what);
    changed = true;
}

void speech_turn(bool on)
{
    speech.on = on;
    if (on) return;
    hear_end();
    if (reading.sound) reading.at = reading.frames;
}

// ---- the page on the screen: it gets ready here, in small steps, while the older one is still shown

static struct said said[2];
static char *place[2];
static struct { unsigned number; } about[2];                   // the phrase that this page shows
static int shown = -1;                                         // which one is on the screen. -1: none
static int making = -1;                                        // and which one gets ready
static uint32_t came, goes, made;                              // when, in ms
static bool waits, makes_wait;                                 // for a text: the seconds run

static int still(uint32_t when) { return (int)(when - now()); }                        // so many ms until then; below 0: it is over

const struct said *speech_page(int *strength)
{
    if (shown < 0) return NULL;
    const struct spoken *k = speech_spoken(about[shown].number);
    if (k) said_part(&said[shown], 0, k->part);
    const uint32_t in = ago(came);
    const int left = still(goes);
    *strength = in < FADES ? (int)(in * 256 / FADES) : 256;
    if (left < FADES) *strength = left > 0 ? *strength * left / FADES : 0;
    return *strength ? &said[shown] : NULL;
}

static void page_work(double until)                            // until then there is time, in ms
{
    static unsigned number;                                    // of the phrase on the newest page
    if (shown >= 0 && still(goes) <= 0) shown = -1;
    if (making < 0) {
        if (!speech.phrases || (!changed && !(waits && ago(made) >= 1000))) return;
        changed = waits = false;
        made = now();
        const struct spoken *k = &kept[speech.phrases % KEPT];
        const bool waiting = k->state == SAID_WAITS;
        // A door makes a phrase, too, but nobody finds a word in it. Then the last text stays, and a page without any goes at once
        waits = waiting;
        if (!*k->text && (!waiting || k->seconds < 2)) {
            if (!waiting && k->number == number) goes = now() + FADES;
            return;
        }
        char note[16];
        if (waiting) text(note, sizeof note, "%u s", ago(k->ended) / 1000);
        else if (k->state == SAID_DONE) text(note, sizeof note, "%.1f s", k->ms / 1000.);
        else *note = 0;
        const struct said_row row = { "WASM", note, k->text, k->state, k->part };
        making = shown == 0;
        about[making].number = k->number;
        makes_wait = waiting;
        said_begin(&said[making], place[making], screen_w, screen_h, 64, 44, &row, 1, k->seconds, shown >= 0 && about[shown].number == k->number ? &said[shown] : NULL);
    }
    while (said_step(&said[making]))
        if (page_clock() > until) return;
    if (about[making].number != number || shown < 0) came = now();
    number = about[making].number;
    goes = now() + (makes_wait ? PATIENCE : STAYS);
    shown = making, making = -1;
}

// ---- all of it

void speech_work(void)
{
    const double until = page_clock() + 3;
    speech.busy = false;
    for (int i = 0; i < KEPT; i++) speech.busy |= kept[i].number && kept[i].state == SAID_WAITS;
    while (reading.sound && page_clock() < until) {
        const size_t at = reading.at;
        read_on();
        if (reading.at == at) break;                           // it waits for a text
    }
    page_work(until);
}

void speech_start(void)
{
    phrase = room(LONGEST * sizeof *phrase);
    for (int i = 0; i < 2; i++) place[i] = room(said_size(screen_w, screen_h));
    speech.on = settings.speech;
    if (!speech.on) say("speech: flow.txt says that nobody listens for words");
}

OUT(work) void work(void)
{
    speech_work();
    shell_work();
}
