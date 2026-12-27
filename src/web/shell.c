// The shell: a line of words, and an answer. It is there twice, as on the Pi: at the serial port, which is a part of the page, and on the screen (F1).
// Both show the log, too. After src/pi/shell.cpp of the system on the Raspberry Pi.
#include "web.h"
#include <string.h>

struct shell shell_screen = { .screen = true };
static struct shell serial;

static void write(struct shell *s, int kind, const char *from, size_t n)
{
    if (s->screen) console_put(&console, kind, from, n);
    else page_tell(kind, from, n);
}

void shell_print(struct shell *s, const char *fmt, ...)
{
    static char out[4200];
    va_list a;
    va_start(a, fmt);
    const int n = text_list(out, sizeof out, fmt, a);
    va_end(a);
    write(s, 1, out, (size_t)n);
}
#define print shell_print

// ---- the commands. Each gets all words of the line, and always four of them: those that nobody wrote are empty

static void help(struct shell *, char **);

static void ps(struct shell *s, char **w)
{
    (void)w;
    print(s, "picture   %.1f a second, %.1f ms each, a soft part for %d x %d pixels\n", drawn.fps, drawn.ms, drawn.cell, drawn.cell);
    print(s, "speech    %s\n", !speech.on ? "off" : speech.busy ? "writes" : mic.there ? "listens" : "waits for a microphone");
    print(s, "ears      %s\n", speech.ears == EARS_READY ? "ready, in a worker of its own" : speech.ears == EARS_COMES ? "loads its model" : speech.ears == EARS_BROKEN ? "its model is of no use" : "no model on the card");
}

static void mem(struct shell *s, char **w)
{
    (void)w;
#ifdef __wasm__
    print(s, "%.1f MB. ", (double)__builtin_wasm_memory_size(0) / 16);
#endif
    print(s, "Running for %u seconds\n", now() / 1000);
}

static void only_on_the_pi(struct shell *s, char **w) { print(s, "%s: only on the Raspberry Pi. Here the browser does this, and nothing of it gets as far as this system\n", w[0]); }

static void show_mic(struct shell *s, char **w)
{
    (void)w;
    const struct sound_frame *f = &drawn.sound;
    if (!mic.there) return print(s, "there is none. The page has a button for it\n");
    print(s, "%s, %u Hz, 2 channels, gain %d dB, %llu frames so far\n", mic.name, mic.rate, gain, (unsigned long long)mic.frames);
    print(s, "level %.3f, peak %.3f, bass %.3f, voice %.0f%%, strongest tone %.1f Hz: %s\n", f->level, f->peak, f->bass, f->voice * 100, f->peak_hz,
          f->speaking ? "somebody speaks" : "nobody speaks");
}

static void ls(struct shell *s, char **w)
{
    (void)w;
    const struct file *f;
    for (int i = 0; (f = card_nth(i)); i++) print(s, "%10zu  %s\n", f->n + f->elsewhere, f->name);
}

static void cat(struct shell *s, char **w)
{
    enum { MOST = 65535 };
    const struct file *f = card_find(w[1]);
    if (!f) return print(s, "there is no such file\n");
    const size_t n = f->n < MOST ? f->n : MOST;
    if (!f->data || memchr(f->data, 0, n)) return print(s, "this is no text\n");
    for (size_t at = 0, next; at < n; at += next) {
        const size_t length = line_end(f->data + at, n - at, &next), shown = settings_shown(f->data + at, length);
        for (size_t i = 0; i < shown; i += 2000) print(s, "%.*s", shown - i < 2000 ? (int)(shown - i) : 2000, f->data + at + i);
        print(s, shown < length ? " = (not shown)\n" : "\n");
    }
    if (n < f->n) print(s, "(this was the beginning)\n");
}

static void show_log(struct shell *s, char **w)
{
    (void)w;
    char line[LOG_LENGTH];
    const unsigned end = log_count();
    for (unsigned n = end < LOG_LINES ? 0 : end - LOG_LINES; n < end; n++)
        if (log_line(n, line)) print(s, "%s\n", line);
}

static void show_state(struct shell *s, char **w)
{
    (void)w;
    static char all[2000];
    state(all, sizeof all);
    print(s, "%s\n", all);
}

static void record(struct shell *s, char **w)
{
    int seconds;
    if (!number_read(w[1], 1, 60, &seconds) || !*w[2]) return print(s, "record SECONDS FILE, up to 60, for example: record 10 hello.wav\n");
    const char *trouble = mic_record(seconds, w[2], s);
    if (trouble) print(s, "%s: %s\n", w[2], trouble);
}

void shell_said(struct shell *s, unsigned number)
{
    const struct spoken *k = speech_spoken(number);
    if (!k) return;
    print(s, "%u: %.1f seconds\n", k->number, (double)k->seconds);
    if (k->state == SAID_WAITS) print(s, "              ...\n");
    else print(s, "  %6.1f s    %s\n", k->ms / 1000., k->text);
}

static void said(struct shell *s, char **w)
{
    (void)w;
    const unsigned last = speech.phrases;
    if (!last) return print(s, "nobody has said anything yet, or nobody writes it down\n");
    for (unsigned n = last > KEPT ? last - KEPT + 1 : 1; n <= last; n++) shell_said(s, n);
}

static void hear(struct shell *s, char **w)
{
    if (!*w[1]) return print(s, "hear FILE.wav\n");
    const struct file *f = card_find(w[1]);
    const char *trouble = f && f->data ? speech_hear(f, s) : "there is no such file";
    if (trouble) print(s, "%s: %s\n", w[1], trouble);
}

static bool choice(struct shell *s, char **w, const char *no, const char *yes, bool *to)
{
    if (!strcmp(w[1], no)) *to = false;
    else if (!strcmp(w[1], yes)) *to = true;
    else return print(s, "%s %s, or: %s %s\n", w[0], no, w[0], yes), false;
    return true;
}

static void set_look(struct shell *s, char **w)
{
    if (choice(s, w, "porthole", "voice", &look.voice)) look.outward = look.voice;     // as with the V key
}

static void set_bars(struct shell *s, char **w) { choice(s, w, "in", "out", &look.outward); }
static void set_text(struct shell *s, char **w) { choice(s, w, "off", "on", &look.words); }
static void set_power(struct shell *s, char **w) { choice(s, w, "off", "on", &look.power); }

static void set_speech(struct shell *s, char **w)
{
    bool on = speech.on;
    if (!choice(s, w, "off", "on", &on)) return;
    speech_turn(on);
    if (on && speech.ears != EARS_READY) print(s, "nobody is there yet who could write it down: the page has a button that puts ears.bin on the card\n");
}

static void set_gain(struct shell *s, char **w)
{
    int db = gain;
    if (*w[1] && !number_read(w[1], -20, 40, &db)) return print(s, "gain DB, from -20 to 40, for example: gain 6\n");
    mic_gain(db);
    print(s, "%d dB\n", gain);
}

static void again(struct shell *s, char **w) { (void)s, (void)w, page_again(); }

static void crash(struct shell *s, char **w)
{
    (void)s, (void)w;
    *(volatile int *)0xDEAD0000 = 1;                           // there is no such memory
}

static const struct command { const char *name, *words, *what; void (*run)(struct shell *s, char **words); } commands[] = {
    { "help", "", "this list", help },
    { "look", "porthole|voice", "how the orb looks (key V)", set_look },
    { "bars", "in|out", "where its bars point (space bar)", set_bars },
    { "text", "on|off", "the lines of text on it (key H)", set_text },
    { "power", "on|off", "the flames (hold Ctrl)", set_power },
    { "gain", "[DB]", "how loud the microphone counts, -20 to 40 (keys + and -)", set_gain },
    { "mic", "", "the microphone, and what it hears", show_mic },
    { "record", "SECONDS FILE", "from the microphone to the card, as a WAV file", record },
    { "said", "", "what was said, as the model on the card has written it down", said },
    { "hear", "FILE", "writes down what is said in a WAV file on the card", hear },
    { "speech", "on|off", "listens for words, or not", set_speech },
    { "net", "", "only on the Raspberry Pi: Ethernet and Wi-Fi", only_on_the_pi },
    { "wifi", "", "only on the Raspberry Pi", only_on_the_pi },
    { "usb", "", "only on the Raspberry Pi: what is plugged in", only_on_the_pi },
    { "ls", "", "the files on the card", ls },
    { "cat", "FILE", "shows one", cat },
    { "ps", "", "who does what", ps },
    { "mem", "", "memory", mem },
    { "state", "", "everything, as one line of JSON", show_state },
    { "log", "", "what happened", show_log },
    { "reboot", "", "starts again", again },
    { "crash", "", "breaks the system, to see what it looks like. Only a new start helps after that", crash },
};

static void help(struct shell *s, char **w)
{
    (void)w;
    for (const struct command *c = commands; c < commands + sizeof commands / sizeof *commands; c++) print(s, "%-7s%-16s%s\n", c->name, c->words, c->what);
}

void shell_line(struct shell *s, const char *from)
{
    static char line[200];
    char *word[4] = { 0 };
    int n = 0;
    text(line, sizeof line, "%s", from);
    for (char *at = line; n < 4; n++) {
        while (*at == ' ') at++;
        word[n] = at;
        while (*at && *at != ' ') at++;
        if (*at) *at++ = 0;
    }
    if (!*word[0]) return;
    for (const struct command *c = commands; c < commands + sizeof commands / sizeof *commands; c++)
        if (!strcmp(word[0], c->name)) return c->run(s, word);
    print(s, "%s? \"help\" lists what there is\n", word[0]);
}

OUT(line) void line_in(const char *from) { shell_line(&serial, from); }    // somebody typed it into the page

// ---- the log

static void tell_log(struct shell *s)
{
    const unsigned end = log_count();
    char line[LOG_LENGTH + 1];
    if (end - s->told > LOG_LINES) s->told = end - LOG_LINES;
    for (; s->told != end; s->told++) {
        if (!log_line(s->told, line)) continue;
        const size_t n = strlen(line);
        line[n] = '\n';
        write(s, 0, line, n + 1);
    }
}

void shell_work(void)
{
    tell_log(&serial);
    tell_log(&shell_screen);
}
