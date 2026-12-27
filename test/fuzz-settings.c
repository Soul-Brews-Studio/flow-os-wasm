// Any bytes as flow.txt: the rest of the system must be able to use what comes out. Seeds: "settings DIRECTORY", of test/settings.c.
#include "../src/core/core.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MUST(what) do { if (!(what)) { fprintf(stderr, "line %d: not true: %s\n", __LINE__, #what); abort(); } } while (0)
#define ENDS(list) (memchr(list, 0, sizeof list) != NULL)

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size)
{
    static struct settings s;
    memset(&s, 0xa5, sizeof s);
    settings_read(&s, (const char *)data, size);
    MUST(ENDS(s.wifi_name) && ENDS(s.wifi_password) && ENDS(s.wifi_country) && ENDS(s.name) && ENDS(s.error));
    MUST(s.width >= 640 && s.width <= 1920 && s.width % 8 == 0 && s.height >= 400 && s.height <= 1200 && s.height % 2 == 0);
    MUST(s.fps >= 1 && s.fps <= 120 && s.gain >= -20 && s.gain <= 40);
    size_t password = strlen(s.wifi_password), country = strlen(s.wifi_country);
    MUST(!password || (password >= 8 && password <= 63));
    MUST(!country || (country == 2 && s.wifi_country[0] >= 'A' && s.wifi_country[0] <= 'Z' && s.wifi_country[1] >= 'A' && s.wifi_country[1] <= 'Z'));
    MUST(*s.name && strspn(s.name, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-") == strlen(s.name));
    MUST(!*s.error || !strncmp(s.error, "flow.txt", 8));
    // Each line alone: whatever makes it a password for settings_read, others do not see it
    for (size_t at = 0, next; at < size; at += next) {
        const char *line = (const char *)data + at;
        size_t length = line_end(line, size - at, &next), shown = settings_shown(line, length);
        MUST(next > 0 && next <= size - at && length <= next && shown <= length);
        settings_read(&s, line, length);
        if (*s.wifi_password) MUST(shown < length && !memchr(line, '=', shown));
    }
    return 0;
}
