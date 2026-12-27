// The files. A real SD card keeps them; here they are in memory, and the page hands over a copy of each one that is new.
#include "web.h"
#include <stdlib.h>
#include <string.h>

static struct file files[CARD_FILES];

const struct file *card_nth(int i) { return i >= 0 && i < CARD_FILES && *files[i].name ? &files[i] : NULL; }

static struct file *find(const char *name)
{
    if (!strncmp(name, "SD:", 3)) name += 3;
    while (*name == '/') name++;
    for (struct file *f = files; f < files + CARD_FILES && *f->name; f++)
        if (!strcmp(f->name, name)) return f;
    return NULL;
}

const struct file *card_find(const char *name) { return find(name); }

static struct file *place(const char *name)                    // for this file, new or not. NULL: there is none
{
    struct file *f = find(name);
    if (f) return f;
    const size_t n = strlen(name);
    if (!n || n >= CARD_NAME) return NULL;
    for (size_t i = 0; i < n; i++)
        if ((unsigned char)name[i] <= ' ' || strchr("/\\:*?\"<>|", name[i])) return NULL;     // no folders, and only what other computers take
    for (f = files; f < files + CARD_FILES; f++)
        if (!*f->name) return text(f->name, sizeof f->name, "%s", name), f;
    return NULL;
}

bool card_write(const char *name, void *data, size_t n)
{
    struct file *f = place(name);
    if (!f) return false;
    free((void *)f->data);
    f->data = data, f->n = n, f->elsewhere = 0;
    page_file(f->name, data, n);
    return true;
}

OUT(card_put) int card_put(const char *name, void *data, size_t n)         // from the page. Memory that came from take()
{
    struct file *f = place(name);
    if (!f) return 0;
    free((void *)f->data);
    f->data = data, f->n = n, f->elsewhere = 0;
    return 1;
}

OUT(card_note) int card_note(const char *name, size_t n)       // a file that only the other worker has
{
    struct file *f = place(name);
    if (!f) return 0;
    free((void *)f->data);
    f->data = NULL, f->n = 0, f->elsewhere = n;
    return 1;
}
