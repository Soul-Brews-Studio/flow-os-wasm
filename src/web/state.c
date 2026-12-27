// Everything that there is to know about the running system, in one line of JSON: for the shell, the page, and the tests. The names are those of
// the system on the Pi.
#include "web.h"
#include <string.h>

struct json { char *to; size_t size, n; };

static void add(struct json *j, const char *fmt, ...) __attribute__((format(printf, 2, 3)));
static void add(struct json *j, const char *fmt, ...)
{
    va_list a;
    va_start(a, fmt);
    j->n += (size_t)text_list(j->to + j->n, j->size - j->n, fmt, a);
    va_end(a);
}

static void quoted(struct json *j, const char *s)              // the name of a microphone can be anything
{
    add(j, "\"");
    while (*s) {
        const unsigned char c = (unsigned char)*s;
        const int more = c < 0xc2 ? 0 : c < 0xe0 ? 1 : c < 0xf0 ? 2 : c < 0xf5 ? 3 : 0;
        int n = 1;
        while (n <= more && ((unsigned char)s[n] & 0xc0) == 0x80) n++;
        const bool wrong = c > 127 && (!more || n <= more);    // not UTF-8
        if (c < ' ' || c == '"' || c == '\\' || c == 127) add(j, "\\u%04x", c);
        else if (wrong) add(j, "?");
        else add(j, "%.*s", more + 1, s), n = more + 1;
        s += wrong ? 1 : n;
    }
    add(j, "\"");
}

static const char *yes(bool b) { return b ? "true" : "false"; }

int state(char *to, size_t size)
{
    static const char *const ears[] = { "none", "comes", "ready", "broken" };
    struct json j = { to, size, 0 };
    const uint32_t ms = now();
    const struct drawn *p = &drawn;
    add(&j, "{\"system\":\"" SYSTEM "\",\"version\":\"" VERSION "\",\"board\":\"a web browser\",\"up\":%u.%u", ms / 1000, ms / 100 % 10);
#ifdef __wasm__
    add(&j, ",\"memory_mb\":{\"all\":%u}", (unsigned)(__builtin_wasm_memory_size(0) / 16));
#endif
    add(&j, ",\"screen\":{\"width\":%d,\"height\":%d,\"fps\":%.1f,\"ms\":%.1f,\"cell\":%d,\"frames\":%u}", screen_w, screen_h, p->fps, p->ms, p->cell, p->frames);
    add(&j, ",\"look\":{\"voice\":%s,\"outward\":%s,\"text\":%s,\"console\":%s,\"power\":%s}", yes(look.voice), yes(look.outward), yes(look.words),
        yes(look.console), yes(look.power));
    add(&j, ",\"sound\":{\"level\":%.3f,\"peak\":%.3f,\"bass\":%.3f,\"voice\":%.3f,\"peak_hz\":%.1f,\"speaking\":%s}", p->sound.level, p->sound.peak,
        p->sound.bass, p->sound.voice, p->sound.peak_hz, yes(p->sound.speaking));
    add(&j, ",\"mic\":{\"there\":%s,\"rate\":%u,\"frames\":%llu,\"gain\":%d,\"name\":", yes(mic.there), mic.rate, (unsigned long long)mic.frames, gain);
    quoted(&j, mic.name);
    add(&j, "},\"pointer\":{\"x\":%d,\"y\":%d,\"buttons\":%d,\"wheel\":%d,\"moves\":%u}", pointer.x, pointer.y, pointer.buttons, pointer.wheel, pointer.moves);
    // Numbers only: what was said is nobody's business
    add(&j, ",\"speech\":{\"on\":%s,\"ears\":\"%s\",\"phrases\":%u,\"busy\":%s,\"written\":%u,\"failed\":%u,\"lost\":%u,\"ms\":%d}}", yes(speech.on),
        ears[speech.ears], speech.phrases, yes(speech.busy), speech.written, speech.failed, speech.lost, speech.ms);
    return (int)j.n;
}

OUT(state) const char *state_out(void)
{
    static char all[2000];
    state(all, sizeof all);
    return all;
}
