// The beginning, the clock, the memory and the log.
#include "web.h"
#include <stdlib.h>
#include <string.h>

struct settings settings;

uint32_t now(void) { return (uint32_t)page_clock(); }
uint32_t ago(uint32_t when) { return now() - when; }

void *room(size_t n)
{
    void *m = aligned_alloc(64, (n + 63) & ~(size_t)63);
    if (!m) __builtin_trap();                                  // the page shows the last lines of the log then
    return m;
}

// ---- the log

static char lines[LOG_LINES][LOG_LENGTH];
static unsigned count;

unsigned log_count(void) { return count; }

bool log_line(unsigned n, char to[LOG_LENGTH])
{
    if (n >= count || count - n > LOG_LINES) return false;
    memcpy(to, lines[n % LOG_LINES], LOG_LENGTH);
    return true;
}

void say(const char *fmt, ...)
{
    char line[LOG_LENGTH];
    static char last[LOG_LENGTH];
    static uint32_t when;
    const uint32_t ms = now();
    va_list a;
    va_start(a, fmt);
    text_list(line, sizeof line, fmt, a);
    va_end(a);
    if (count && ms - when < 1000 && !strcmp(line, last)) return;                      // again and again: that must not push out all other lines
    when = ms;
    memcpy(last, line, sizeof last);
    text(lines[count++ % LOG_LINES], LOG_LENGTH, "[%4u.%u] %s", ms / 1000, ms / 100 % 10, line);
}

// ---- the start

OUT(take) void *take(size_t n) { return room(n); }             // memory for something that the page brings: a file, a name, a line
OUT(give) void give(void *m) { free(m); }

// The files are on the card already. w, h: the picture that suits the page, if flow.txt does not name another one
OUT(start) void start(int w, int h)
{
    const struct file *f = card_find("flow.txt");
    const size_t n = f ? f->n : 0;
    char *all = room(n + 64);                                  // what the page wants comes first: a line of the file counts more
    const int first = text(all, 64, "screen = %dx%d\n", w, h);
    if (n) memcpy(all + first, f->data, n);
    settings_read(&settings, all, (size_t)first + n);
    free(all);
    w = settings.width, h = settings.height;
    settings_read(&settings, n ? f->data : NULL, n);           // the file alone: so an error names the right line of it
    settings.width = w, settings.height = h;
    say(SYSTEM " in a web browser, version " VERSION);
    if (*settings.error) say("%s", settings.error);
    mic_gain(settings.gain);
    picture_start(settings.width, settings.height);
    speech_start();
}

OUT(speak) void speak(const char *line) { say("%s", line); }   // the page has something for the log
