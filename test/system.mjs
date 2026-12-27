// The system without a browser: system.mjs [EARS.BIN]. It starts, draws, gets a line typed, hears the example sentence and, with a model, writes it down.
import fs from 'node:fs';
const at = p => new URL(`../${p}`, import.meta.url);
let failed = 0;
const check = (good, what) => { console.log(`${good ? 'ok     ' : 'FAILED '} ${what}`); failed ||= !good; };

const from = (memory, p, n) => Buffer.from(new Uint8Array(memory.buffer, p, n));
const text = (memory, p) => { const b = new Uint8Array(memory.buffer); let e = p; while (b[e]) e++; return from(memory, p, e - p).toString(); };
const put = (x, data) => { const b = typeof data === 'string' ? Buffer.from(`${data}\0`) : data, p = x.take(b.length || 1); new Uint8Array(x.memory.buffer).set(b, p); return p; };

let clock = 0, out = '', log = '';
const phrases = [], files = [];
const {instance: {exports: x}} = await WebAssembly.instantiate(fs.readFileSync(at('site/flow.wasm')), {page: {
    tell: (kind, p, n) => { const s = from(x.memory, p, n).toString(); if (kind) out += s; else log += s; },
    phrase: (p, n, number) => phrases.push({number, sound: from(x.memory, p, n * 2)}),
    file: (name, p, n) => files.push({name: text(x.memory, name), data: from(x.memory, p, n)}),
    reading: () => {},
    again: () => { out += '(again)\n'; },
    clock: () => clock,
}});
const type = line => { out = ''; const p = put(x, line); x.line(p); x.give(p); return out; };
const press = keys => { const p = put(x, keys); x.key(p); x.give(p); };
const card = (name, data) => { const p = put(x, name); x.card_put(p, put(x, data), data.length); x.give(p); };
const state = () => JSON.parse(text(x.memory, x.state()));
const hash = () => { let h = 2166136261; for (const v of new Uint32Array(x.memory.buffer, x.screen(), x.width() * x.height())) h = Math.imul(h ^ v, 16777619); return (h >>> 0).toString(16); };
const pictures = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; x.work(); x.draw(clock); } };

const moon = fs.readFileSync(at('test/moon.wav'));
card('flow.txt', Buffer.from('fps = 30\nlook = cube\n'));
x.start(960, 600);
x.work();
check(log.includes('flow.txt, line 2: look is') && state().screen.width === 960, `a mistake in flow.txt: "${log.match(/flow\.txt.*/)?.[0]}"`);
log = '';
card('flow.txt', fs.readFileSync(at('card/flow.txt')));
card('moon.wav', moon);
x.start(960, 600);
pictures(120);
let s = state();
check(s.screen.width === 960 && s.screen.height === 600 && s.screen.frames === 120, `it starts and draws: ${s.screen.width}x${s.screen.height}, ${s.screen.frames} pictures`);
check(log.includes('version') && log.includes('screen: 960x600'), 'the log begins at the serial port');
const plain = hash();
press('v'); pictures(1); check(state().look.voice && state().look.outward && hash() !== plain, 'the key V: another look');
press(' '); check(!state().look.outward, 'the space bar: the bars turn around');
press('h'); check(!state().look.text, 'the key H: no text');
press('\x1b[[A'); press('help\r'); pictures(1); check(state().look.console, 'F1: the shell on the screen'); press('\x1b[[A');
check(type('help').split('\n').length > 20, 'help lists the commands');
check(/moon\.wav/.test(type('ls')) && type('cat flow.txt').includes('look = porthole'), 'ls and cat');
check(type('cat moon.wav') === 'this is no text\n' && type('cat no') === 'there is no such file\n', 'cat shows no sound, and no file that is not there');
check(type('nonsense').startsWith('nonsense? "help"'), 'a word that is no command');
check(type('gain 6') === '6 dB\n' && state().mic.gain === 6, 'gain'); type('gain 0');
check(type('wifi').includes('only on the Raspberry Pi'), 'what a browser has not');

const name = put(x, 'a "strange" ไมค์'); x.plug(1, 48000, name);
check(state().mic.name === 'a "strange" ไมค์', 'a microphone with a strange name');
type('record 1 one.wav');
const tone = packet => new Int16Array(480 * 2).map((_, i) => 12000 * Math.sin(2 * Math.PI * 440 * (packet * 480 + (i >> 1)) / 48000));
for (let i = 0; i < 100; i++) { const p = put(x, new Uint8Array(tone(i).buffer)); x.sound(p, 480); x.give(p); clock += 10; if (i % 2) { x.work(); x.draw(clock); } }
s = state();
check(Math.abs(s.sound.peak_hz - 440) < 48000 / 1024, `it hears a tone of 440 Hz: ${s.sound.peak_hz} Hz, and one step is ${(48000 / 1024).toFixed(1)}`);
check(files[0]?.name === 'one.wav' && files[0].data.length === 44 + 48000 * 4, `record: ${files[0]?.name}, ${files[0]?.data.length} bytes`);

if (process.argv[2]) {
    const {instance: {exports: e}} = await WebAssembly.instantiate(fs.readFileSync(at('site/ears.wasm')), {});
    const model = fs.readFileSync(process.argv[2]);
    check(e.open(put(e, model), model.length) === 1, `the model, ${(model.length / 1e6).toFixed(1)} MB, is ready`);
    x.ears(2);
    out = type('hear moon.wav');
    const begun = performance.now();
    let thought = 0;
    for (let i = 0; i < 2000 && !/ s {4}\S/.test(out); i++) {
        pictures(1);
        for (const {number, sound} of phrases.splice(0)) {
            new Uint8Array(e.memory.buffer).set(sound, e.phrase());
            const t = performance.now();
            e.begin(sound.length / 2);
            while (e.step()) { /* on */ }
            thought += performance.now() - t;
            const p = put(x, text(e.memory, e.text(1)));
            x.wrote(number, 1000, 300, 0, p); x.give(p);
        }
    }
    process.stdout.write(out);
    check(out.includes('พื้นผิวของดวงจันทร์ประกอบด้วยหินและฝุ่น'), `hear moon.wav: the right words, ${thought.toFixed(0)} ms of work, ${(performance.now() - begun).toFixed(0)} with the pictures`);
    const before = hash(); pictures(60); check(hash() !== before && state().speech.written >= 1, 'and it stands on the picture');
}
try { type('crash'); check(false, 'crash'); } catch (e) { check(e instanceof WebAssembly.RuntimeError, `crash: ${e.message}`); }
const last = hash(); x.panic(); check(hash() !== last, 'and the last lines of the log can still be drawn');
if (process.argv[3]) {                                         // for somebody who wants to look: a picture as PPM
    const px = new Uint8Array(x.memory.buffer, x.screen(), x.width() * x.height() * 4);
    fs.writeFileSync(process.argv[3], Buffer.concat([Buffer.from(`P6 ${x.width()} ${x.height()} 255\n`), Buffer.from(px.filter((_, i) => i % 4 < 3))]));
}
process.exitCode = failed ? 1 : 0;
