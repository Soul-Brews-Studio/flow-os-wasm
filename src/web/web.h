// What the files in this directory know of each other: the half of the system that runs in a web browser. The other half, which knows nothing of
// the computer it runs on, is in ../core, and is the same on a bare Raspberry Pi. There, a layer with drivers for the monitor, the microphone,
// the keyboard and the SD card stands under it. Here it is this one, and the browser has the drivers.
//
// All of it is one thread, a worker of the page. JavaScript calls the functions that are marked with OUT and none of them waits for anything:
//      work()   does what has to be done just now: phrases, texts, files. Often: with each packet of sound, and before each picture
//      draw()   makes the next picture
#ifndef WEB_H
#define WEB_H

#include "../core/core.h"
#include "../core/flow.h"
#include "../core/letters.h"
#include "../core/said.h"
#include "../core/sound.h"

#define SYSTEM "flow-os-wasm"
#ifdef __wasm__
#define OUT(name) __attribute__((export_name(#name)))          // JavaScript can call it
#define IN(name) __attribute__((import_module("page"), import_name(#name)))        // JavaScript has it
#else
#define OUT(name)
#define IN(name)
#endif

// ---- what the page has to offer

IN(tell) void page_tell(int kind, const char *s, size_t n);    // for the serial port. kind 0: the log, 1: an answer
IN(phrase) void page_phrase(const int16_t *sound, int samples, unsigned number);   // write this down, please. It copies the sound
IN(file) void page_file(const char *name, const void *data, size_t n);             // a file on the card is new, or another one than before
IN(reading) void page_reading(int on);                         // 1: a sound file is being written down from here on. 0: it has come to its end
IN(again) void page_again(void);                               // starts the system again
IN(clock) double page_clock(void);                             // ms since the start

// ---- main.c

extern struct settings settings;
uint32_t now(void);                                            // ms since the start
uint32_t ago(uint32_t when);                                   // how many ms
void *room(size_t n);                                          // memory, at a multiple of 64. Never NULL: without memory the system stops

enum { LOG_LINES = 256, LOG_LENGTH = 200 };
void say(const char *fmt, ...) __attribute__((format(printf, 1, 2)));      // a line for the log
unsigned log_count(void);                                      // of lines since the start
bool log_line(unsigned n, char to[LOG_LENGTH]);                // the n-th; false: that is too long ago, or not yet

// ---- card.c: the files, as on the SD card of the Pi. They are in the memory of the page. Only flow.txt comes back after a reload

enum { CARD_FILES = 32, CARD_NAME = 48 };
struct file { char name[CARD_NAME]; const char *data; size_t n, elsewhere; };      // elsewhere: so many bytes, but the other worker has them
const struct file *card_find(const char *name);                // NULL: it is not there
const struct file *card_nth(int i);                            // NULL: so many are not there
bool card_write(const char *name, void *data, size_t n);       // takes the memory over. false: the card is full, or this is no good name

// ---- picture.c

struct look { bool voice, outward, words, console, power; };   // what the keys change
extern struct look look;
extern struct pointer pointer;
struct drawn { float fps, ms; int cell; unsigned frames; struct sound_frame sound; };
extern struct drawn drawn;                                     // how it goes
extern int screen_w, screen_h;
extern struct console console;                                 // the shell on the screen
extern struct editor typed;
void picture_start(int w, int h);

// ---- listen.c: the microphone, and speech to text

struct mic { bool there; char name[64]; unsigned rate; uint64_t frames; };
extern struct mic mic;
void mic_newest(float *to, int n);                             // the last n samples, times gain
void mic_gain(int db);
extern int gain;

enum { KEPT = 8 };                                             // so many of the last texts can be read in the shell
struct spoken { unsigned number; uint32_t ended; float seconds; enum said_state state; int part, ms; char text[1600]; };
struct speech { bool on; unsigned phrases, written, failed, lost; int ms; bool busy; enum { EARS_NONE, EARS_COMES, EARS_READY, EARS_BROKEN } ears; };
extern struct speech speech;
const struct spoken *speech_spoken(unsigned number);           // NULL: that was too long ago
void speech_start(void);
void speech_turn(bool on);
void speech_work(void);
const struct said *speech_page(int *strength);                 // NULL: there is nothing to show
struct shell;
const char *speech_hear(const struct file *f, struct shell *s);         // a WAV file instead of the microphone. NULL: it has begun
const char *mic_record(int seconds, const char *name, struct shell *s); // from the microphone to a WAV file. NULL: it has begun

// ---- shell.c, state.c

struct shell { bool screen; unsigned told; };                  // there are two: at the serial port, which the page shows, and on the screen
void shell_print(struct shell *s, const char *fmt, ...) __attribute__((format(printf, 2, 3)));
void shell_said(struct shell *s, unsigned number);             // prints one of the texts
void shell_work(void);                                         // shows the log
int state(char *to, size_t size);                              // everything, as one line of JSON

#endif
