// The picture: the orb, and the text over it. After src/pi/cores.cpp of the system on the Raspberry Pi, where three processor cores share this work.
#include "web.h"
#include <math.h>
#include <string.h>

struct look look;
struct pointer pointer;
struct drawn drawn;
struct console console;
struct editor typed;
int screen_w, screen_h;

static struct flow *flow;
static uint32_t *screen;
static uint32_t pointer_seen;                                  // when it moved, in ms
static float period;                                           // ms from one picture to the next, at least

// ---- text over the picture

static struct front {                                          // stays as it is while a picture gets drawn
    bool words, console, pointer;
    char top[CONSOLE_COLUMNS], middle[CONSOLE_COLUMNS], bottom[CONSOLE_COLUMNS], prompt[220], error[sizeof settings.error];
    int lines, bottoms;                                        // of the one in the middle, and of the one at the bottom
    int x, y;
    struct page page;
    const struct said *said;                                   // what was said
    int strength;
} front;

enum { ICE = 0x9ee6ff, MINT = 0x6bffcc, GOLD = 0xffd257, WARM = 0xf4ecd8, FADED = 0x8fa9c8 };              // the first two: flowengine

static void dot(uint32_t *rows, size_t pitch, int width, int y0, int y1, int x, int y)                  // the pointer, soft at its edge
{
    for (int dy = -8; dy <= 8; dy++) {
        if (y + dy < y0 || y + dy >= y1) continue;
        uint32_t *row = (uint32_t *)((char *)rows + (size_t)(y + dy - y0) * pitch);
        for (int dx = -8; dx <= 8; dx++) {
            const int far = dx * dx + dy * dy, part = far < 20 ? 256 : 256 - (far - 20) * 256 / 45;
            if (part <= 0 || x + dx < 0 || x + dx >= width) continue;
            const uint32_t p = row[x + dx], rest = 256 - (uint32_t)part;
            row[x + dx] = (((p & 0xff00ff) * rest + (GOLD & 0xff00ffu) * (uint32_t)part) >> 8 & 0xff00ff)
                        | (((p & 0x00ff00) * rest + (GOLD & 0x00ff00u) * (uint32_t)part) >> 8 & 0x00ff00);
        }
    }
}

// The browser wants red first and the alpha last: 0xffBBGGRR instead of 0x00RRGGBB
static void turn_round(uint32_t *rows, size_t n)
{
    for (size_t i = 0; i < n; i++) rows[i] = (rows[i] & 0xff) << 16 | (rows[i] & 0xff00) | (rows[i] >> 16 & 0xff) | 0xff000000;
}

static void over(void *nothing, uint32_t *rows, size_t pitch, int width, int y0, int y1)
{
    (void)nothing;
    const struct letters *small = &letters_small;
    if (front.console) {
        letters_shade(rows, pitch, width, y0, y1, 0, 0, width, screen_h, 64);
        int y = screen_h - 24 - small->h;
        letters_draw(rows, pitch, width, y0, y1, small, 22, y, front.prompt, GOLD, 255);
        for (int i = front.page.rows - 1; i >= 0; i--) {
            y -= small->h;
            letters_draw(rows, pitch, width, y0, y1, small, 22, y, front.page.line[i], front.page.kind[i] ? WARM : FADED, 255);
        }
    } else {
        if (front.said) said_draw(front.said, rows, pitch, width, y0, y1, front.strength);
        if (front.words) {
            letters_draw(rows, pitch, width, y0, y1, small, 22, 20, front.top, ICE, 255);
            letters_draw(rows, pitch, width, y0, y1, small, 22, 20 + small->h, front.middle, ICE, 150);
            letters_draw(rows, pitch, width, y0, y1, small, 22, 20 + (1 + front.lines) * small->h, front.error, GOLD, 255);
            letters_draw(rows, pitch, width, y0, y1, small, 22, screen_h - 20 - front.bottoms * small->h, front.bottom, MINT, 255);
        }
    }
    if (front.pointer) dot(rows, pitch, width, y0, y1, front.x, front.y);
    turn_round(rows, (size_t)width * (size_t)(y1 - y0));
}

static void prepare(const struct sound_frame *s)               // before the drawing begins
{
    const struct letters *small = &letters_small;
    const int most = (screen_w - 2 * 22) / small->w;           // letters in a line
    front.words = look.words;
    front.console = look.console;
    front.said = speech_page(&front.strength);
    front.pointer = pointer_seen && ago(pointer_seen) < 3000;
    front.x = pointer.x;
    front.y = pointer.y;
    if (front.console) {
        const int rows = (screen_h - 44) / small->h - 1;
        console_page(&console, &front.page, rows < PAGE_ROWS ? rows : PAGE_ROWS);
        text(front.prompt, sizeof front.prompt, "flow> %s%s", typed.n ? typed.line : "", now() / 500 % 2 ? "_" : " ");
    } else if (front.words) {
        const bool wide = screen_w >= 1000;                    // there is room for all of it
        const char *signal = !mic.there ? "NO MICROPHONE" : s->speaking ? "SPEAKING" : "LISTENING";
        const char *ears = speech.ears == EARS_READY ? speech.on ? "ON" : "OFF" : speech.ears == EARS_COMES ? "COMES" : "NO MODEL ON THE CARD";
        text(front.top, sizeof front.top, wide ? "FLOWENGINE // WEBASSEMBLY   %dX%d   FPS %3.0f   CPU: 1 X WASM, NO GPU" : "FLOWENGINE // WEBASSEMBLY   %dX%d   FPS %3.0f",
             screen_w, screen_h, drawn.fps);
        text(front.middle, sizeof front.middle, "MIC: %s   SPEECH TO TEXT: %s", mic.there ? mic.name : "NONE", ears);
        front.lines = text_fold(front.middle, most, "   ");
        if (wide) text(front.bottom, sizeof front.bottom, "LVL %.2f   PEAK %.2f   PEAK-HZ %5.0f   VOICE %3.0f%%   BASS %.2f   SIGNAL: %s", s->level, s->peak, s->peak_hz, s->voice * 100, s->bass, signal);
        else text(front.bottom, sizeof front.bottom, "LVL %.2f   VOICE %3.0f%%   SIGNAL: %s", s->level, s->voice * 100, signal);
        front.bottoms = text_fold(front.bottom, most, "   ");
        text(front.error, sizeof front.error, "%s", settings.error);
        text_fold(front.error, most, " ");
    }
}

// ---- how many of the soft parts get calculated

// A finer picture is taken as soon as it would fit into its time. If it does not, the next try is half a minute later, then a whole one, and so on
static int choose(int cell, float ms, float budget)
{
    static int wait, pause = 15;                               // seconds
    if (wait) wait--;
    if (ms > budget && cell < 8) {
        if (pause < 1800) pause *= 2;
        wait = pause;
        return cell * 2;
    }
    return cell > 4 && !wait && ms * 1.25f < budget ? cell / 2 : cell;
}

// ---- one picture

static float toward(float from, float to, float up, float down)                    // at most so far
{
    return to > from + up ? from + up : to < from - down ? from - down : to;
}

static double next;                                            // when the next picture is due, in ms

OUT(due) int due(double ms) { return ms >= next - 2; }         // screens do not show their pictures exactly on time

OUT(draw) void draw(double start)
{
    static struct sound sound;
    static struct sound_frame heard, shown;
    static float window[SOUND_WINDOW], power, sum;
    static unsigned rate;
    static double last, second, seconds;
    static int pictures;
    next = next + period > start - 2 ? next + period : start;  // too late: from here on
    float dt = (float)(start - last) / 1000;
    if (dt > 0.1f || dt < 0) dt = 0.1f;
    last = start;

    if (rate != mic.rate) sound_start(&sound, (float)(rate = mic.rate));
    mic_newest(window, SOUND_WINDOW);
    sound_hear(&sound, window, dt, &heard);
    sound_ease(&sound, &heard, dt, &shown);
    const struct sound_frame *s = look.voice ? &shown : &heard;                        // the app eases what its picture gets, flowengine does not
    power = toward(power, look.power, dt / 0.35f, dt / 0.25f);
    struct flow_look l = { 0 };
    sound_rest(&sound, power > 0, dt, &l.rest, &l.breath);
    seconds += look.voice ? dt * (1 - l.rest) : dt;            // the voice box stands still while nobody speaks
    l.time = (float)fmod(seconds, FLOW_AGAIN);
    l.level = s->level;
    l.peak = s->peak;
    l.bass = s->bass;
    l.voice = s->voice;
    l.flip = look.outward;
    l.box = look.voice;
    l.power = power;
    l.spectrum = s->spectrum;
    drawn.sound = heard;

    prepare(&heard);
    flow_one(flow, &l, screen, (size_t)screen_w * 4);

    const double end = page_clock();
    sum += (float)(end - start);
    pictures++, drawn.frames++;
    if (end - second < 1000) return;
    drawn.fps = (float)pictures * 1000 / (float)(end - second);
    drawn.ms = sum / (float)pictures;
    const int cell = choose(drawn.cell, drawn.ms, period * 0.8f);          // the browser needs some of the time for itself
    if (cell != drawn.cell) flow_quality(flow, drawn.cell = cell);
    pictures = 0, sum = 0, second = end;
}

void picture_start(int w, int h)
{
    look.voice = settings.voice;
    look.outward = settings.outward;
    look.words = settings.words;
    screen_w = pointer.w = w, screen_h = pointer.h = h;
    pointer.x = w / 2, pointer.y = h / 2;
    const int columns = (w - 2 * 22) / letters_small.w;
    console_start(&console, columns < CONSOLE_COLUMNS ? columns : CONSOLE_COLUMNS);
    period = 1000.0f / (float)settings.fps;
    screen = room((size_t)w * (size_t)h * 4);
    flow = flow_start(room(flow_size(w, h)), w, h);
    flow_quality(flow, drawn.cell = 8);
    flow_over(flow, over, NULL);
    say("screen: %dx%d, at most %d pictures a second", w, h, settings.fps);
}

OUT(screen) uint32_t *screen_out(void) { return screen; }      // width * height pixels: red, green, blue, 255
OUT(width) int width_out(void) { return screen_w; }
OUT(height) int height_out(void) { return screen_h; }
OUT(cell) void cell_out(int cell) { flow_quality(flow, drawn.cell = cell); }       // for the tests

// The last lines of the log instead of the picture. Whatever is broken, this must not need it
OUT(panic) void panic(void)
{
    const struct letters *small = &letters_small;
    const size_t pitch = (size_t)screen_w * 4;
    int lines = (screen_h - 80) / small->h;
    shell_work();                                              // the serial port gets the last lines, too
    if (!screen) return;
    for (int i = 0; i < screen_w * screen_h; i++) screen[i] = 0x1a1030;
    letters_draw(screen, pitch, screen_w, 0, screen_h, small, 22, 20, SYSTEM " has stopped. The last lines of its log:", GOLD, 255);
    char line[LOG_LENGTH];
    const unsigned end = log_count();
    for (unsigned n = end > (unsigned)lines ? end - (unsigned)lines : 0, i = 0; n < end; n++, i++)
        if (log_line(n, line)) letters_draw(screen, pitch, screen_w, 0, screen_h, small, 22, 60 + (int)i * small->h, line, WARM, 255);
    turn_round(screen, (size_t)screen_w * (size_t)screen_h);
}

// ---- mouse and finger

static void flip_look(void) { look.voice = !look.voice; look.outward = look.voice; }       // as in the originals: the bars of the voice box point out

OUT(point) void point(int x, int y, int buttons, int wheel)    // 0 to 32767, from one edge of the picture to the other
{
    const int before = pointer.buttons;
    pointer_placed(&pointer, x, 32767, y, 32767, buttons, wheel);
    pointer_seen = now() ? now() : 1;
    if ((pointer.buttons ^ before) & 1) look.power = pointer.buttons & 1;              // the left one: held, like the Control key
    if (pointer.buttons & ~before & 2) flip_look();            // the middle one
}

// ---- keys, as on the Pi

void shell_line(struct shell *s, const char *line);
extern struct shell shell_screen;

OUT(key) void key(const char *s)                               // what a terminal would send for it; F1 is "\x1b[[A"
{
    if (!strcmp(s, "\x1b[[A") || !strcmp(s, "`")) {
        look.console = !look.console;
        look.power = false;
    } else if (look.console) {
        for (; *s; s++) {
            if (editor_key(&typed, *s) != EDIT_DONE) continue;
            char line[sizeof typed.line];
            text(line, sizeof line, "%s", typed.line);
            shell_print(&shell_screen, "flow> %s\n", line);
            shell_line(&shell_screen, line);
        }
    } else if (*s == ' ') {
        look.outward = !look.outward;
    } else if ((*s | 32) == 'v') {
        flip_look();
    } else if ((*s | 32) == 'h') {
        look.words = !look.words;
    } else if (*s == '+' || *s == '=') {
        mic_gain(gain + 1);
    } else if (*s == '-') {
        mic_gain(gain - 1);
    }
}

OUT(power) void power_out(int on) { look.power = on && !look.console; }            // Ctrl is held, or a finger
