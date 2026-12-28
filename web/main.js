// The page: it is the hardware of the system. The system itself runs in a worker (system.js), and so does the engine that writes down what was said
// (ears.js). Here are the buttons, the microphone, the files, and the texts of the page in two languages.
const $ = id => document.getElementById(id);
const RATE = 48000, PACKET = 480;
const MODEL = {url: new URL('model/ears.bin', location.href).href, bytes: 34143104, sha256: '@MODEL@'};

const WORDS = {
    th: {
        pause: 'หยุดภาพ', play: 'เล่นภาพ', calm: 'เครื่องนี้เปิด Reduce Motion (ลดการเคลื่อนไหว) อยู่ ภาพเลยหยุดไว้ก่อน กดใช้ไมค์หรือฟังประโยคตัวอย่าง แล้ว orb จะขยับ',
        speak: 'ใช้ไมค์ของฉัน', asking: 'รอคุณกดอนุญาต', stop: 'ปิดไมค์', example: 'ฟังประโยคตัวอย่าง', playing: 'หยุดเสียง',
        learn: 'ถอดเสียงเป็นข้อความ (โหลด 34 MB)', loads: p => `กำลังโหลดโมเดล ${p}%`, checks: 'กำลังเปิดโมเดล', learned: 'พร้อมถอดเสียงภาษาไทย',
        denied: 'เบราว์เซอร์ไม่ให้ใช้ไมค์ กดอนุญาตไมค์ของหน้านี้ในตั้งค่าเบราว์เซอร์ แล้วลองอีกครั้ง', none: 'หาไมค์ไม่เจอ เสียบไมค์แล้วลองอีกครั้ง',
        gone: 'ไมค์หลุดไปแล้ว', busy: 'โปรแกรมอื่นใช้ไมค์อยู่ ปิดโปรแกรมนั้นแล้วลองอีกครั้ง', insecure: 'ไมค์ใช้ได้เฉพาะหน้า https',
        still: 'เบราว์เซอร์ยังไม่เริ่มเสียงให้ คลิกในหน้านี้อีกครั้ง ถ้ายังเงียบอยู่ ต่อลำโพงหรือหูฟังก่อน บางเบราว์เซอร์ไม่มีลำโพงก็ไม่ฟังไมค์ด้วย',
        offline: 'โหลดไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วกดอีกครั้ง', missing: 'ไม่มีไฟล์โมเดลอยู่ที่นี่ ถ้ารันเอง ใช้ tools/model.sh แล้วสั่ง ./build อีกครั้ง', model: why => `ใช้โมเดลไม่ได้: ${why}`, old: 'เบราว์เซอร์นี้เก่าเกินไป ใช้ Chrome 97, Firefox 105, Safari 16.4 หรือใหม่กว่า',
        load: 'โหลดหน้านี้ไม่ครบ เช็กอินเทอร์เน็ต แล้วเปิดหน้านี้ใหม่',
        broken: 'ระบบล่มแล้ว บรรทัดสุดท้ายของ log อยู่บนจอ', copy: 'คัดลอก', copied: 'คัดลอกแล้ว', took: (s, ms) => `${s} วินาที ใช้เวลาถอด ${ms} วินาที`,
        monitor: 'จอของระบบ กดที่จอก่อนแล้วใช้คีย์บอร์ด: V เปลี่ยนหน้าตา เว้นวรรคกลับแท่งเสียง H ตัวหนังสือ Ctrl ค้างไว้ให้ไฟลุก F1 เปิด shell', sound: 'ไฟล์นี้ไม่มีเสียงที่เบราว์เซอร์อ่านได้',
        first: 'กด “ถอดเสียงเป็นข้อความ” ก่อน แล้วเลือกไฟล์อีกครั้ง', opens: 'กำลังเปิดไฟล์', nobody: 'ไม่ได้ยินคำพูดในไฟล์นี้', turn: 'รอไฟล์ก่อนหน้าให้เสร็จก่อน แล้วเลือกอีกครั้ง',
        long: 'ไฟล์นี้ยาวเกิน 10 นาที ตัดให้สั้นลงแล้วลองอีกครั้ง', mics: 'ไมค์', slow: 'ลดขนาดภาพลงให้ลื่นขึ้น',
        fell: at => `เบราว์เซอร์ปิดหน้านี้ไปเองตอนที่กำลัง${{start: 'เริ่มทำงาน', draw: 'วาดภาพ', hear: 'ฟังเสียง', model: 'โหลดโมเดลถอดเสียง', write: 'ถอดเสียง'}[at] ?? 'ทำงาน'} รอบนี้เลยใช้ภาพเล็กลง และจะโหลดโมเดลเมื่อคุณกดเท่านั้น อยากได้ภาพใหญ่เหมือนเดิมให้โหลดหน้านี้ใหม่`,
    },
    en: {
        pause: 'Pause', play: 'Play', calm: 'This device asks for less motion, so the picture stands still for now. Start the microphone or the example, and the orb moves.',
        speak: 'Use my microphone', asking: 'Waiting for your permission', stop: 'Stop the microphone', example: 'Play the example', playing: 'Stop the sound',
        learn: 'Speech to text (34 MB)', loads: p => `Loading the model: ${p}%`, checks: 'Opening the model', learned: 'Ready to write down Thai',
        denied: 'The browser does not allow the microphone. Allow it for this page in the settings of the browser, then try again.', none: 'No microphone was found. Plug one in and try again.',
        gone: 'The microphone is gone.', busy: 'Another program uses the microphone. Close it and try again.', insecure: 'The microphone works on https pages only.',
        still: 'The browser has not started the sound yet. Click on this page once more. If that does not help, connect a loudspeaker or headphones: without one, some browsers do not listen either.',
        offline: 'It could not be loaded. Check your connection, then press the button again.', missing: 'The model is not here. If you run this yourself: tools/model.sh fetches it, then ./build again.', model: why => `The model cannot be used: ${why}`, old: 'This browser is too old. It takes Chrome 97, Firefox 105, Safari 16.4 or a newer one.',
        load: 'A part of this page could not be loaded. Check your connection, then open the page again.',
        broken: 'The system has crashed. The last lines of its log are on the screen.', copy: 'Copy', copied: 'Copied', took: (s, ms) => `${s} s of speech, written in ${ms} s`,
        monitor: 'The screen of the system. Click it, then use the keyboard: V another look, space turns the bars, H text, hold Ctrl for flames, F1 opens the shell', sound: 'There is no sound in this file that the browser can read.',
        first: 'Press “Speech to text” first, then choose the file again.', opens: 'Opening the file', nobody: 'No speech was found in this file.', turn: 'One file after the other: wait for the first, then choose this one again.',
        long: 'This file is longer than 10 minutes. Cut it, then try again.', mics: 'Microphone', slow: 'The picture is smaller now, so that it moves smoothly.',
        fell: at => `The browser has ended this page while it ${{start: 'started', draw: 'drew the picture', hear: 'heard a sound', model: 'loaded the speech model', write: 'wrote down what was said'}[at] ?? 'worked'}. This time the picture is smaller, and the speech model waits for your click. Load the page again for the large picture.`,
    },
};
const store = where => ({                                      // a browser may forbid it. Then settings last until the page is closed
    get: key => { try { return globalThis[where].getItem(`flow-os/${key}`); } catch { return null; } },
    set: (key, value) => { try { if (value === null) globalThis[where].removeItem(`flow-os/${key}`); else globalThis[where].setItem(`flow-os/${key}`, value); } catch { /* see above */ } },
});
const memory = store('localStorage'), tab = store('sessionStorage');

let tongue = memory.get('tongue') || (navigator.languages?.some(l => /^th\b/i.test(l)) ? 'th' : 'en');
const words = (key, ...more) => { const w = WORDS[tongue][key]; return typeof w === 'function' ? w(...more) : w; };
const shown = new Map();                                       // an element, and what stands in it: so that it can say it in the other language
function put(id, key, ...more) {
    shown.set(id, [key, more]);
    $(id).textContent = key ? words(key, ...more) : '';
}
function speakAs(to) {
    tongue = to;
    document.documentElement.lang = document.documentElement.dataset.tongue = to;
    for (const [id, [key, more]] of shown) put(id, key, ...more);
    $('monitor').setAttribute('aria-label', words('monitor'));
    document.title = to === 'th' ? 'Flow OS บนเว็บ: พูดแล้ว orb ขยับตามเสียง' : 'Flow OS on the web: talk, and the orb moves with your voice';
}
$('tongue').onclick = () => { speakAs(tongue === 'th' ? 'en' : 'th'); memory.set('tongue', tongue); };
speakAs(tongue);

// ---- a light start. A browser can end a page in the middle of its work, and Safari then loads it again by itself. So as long as somebody looks at it, the tab
// remembers what the page is doing. If that is still there at the start, it was ended: now it takes a small picture, and leaves the model alone

const fell = tab.get('doing');
let doing = 'start';
const mark = () => tab.set('doing', document.hidden ? null : doing);
const does = what => { if (what !== doing) doing = what, mark(); };
addEventListener('visibilitychange', mark);
addEventListener('pageshow', mark);
addEventListener('pagehide', () => tab.set('doing', null));
mark();

// ---- the parts. All of them come now, so that nothing needs a network later. The workers start from memory: such a worker keeps to the rules of this page
// (its Content-Security-Policy), and the two that have the sound cannot send it to anybody else

const SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
const failed = e => { put('note', 'load'); console.error(e); };
const halt = () => new Promise(() => {});                      // the page stops here, and shows what it says
if (!$('screen').transferControlToOffscreen || !globalThis.WebAssembly?.validate(SIMD)) put('note', 'old'), await halt();
const parts = {};
try {
    await Promise.all(['system.js', 'ears.js', 'packets.js', 'flow.wasm', 'ears.wasm', 'flow.txt', 'moon.wav'].map(async name => {
        const answer = await fetch(name);
        if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
        parts[name] = await answer.arrayBuffer();
    }));
} catch (e) { failed(e), await halt(); }
const script = name => URL.createObjectURL(new Blob([parts[name]], {type: 'text/javascript'}));

// ---- the system

const system = new Worker(script('system.js')), ears = new Worker(script('ears.js')), packets = script('packets.js');
const tell = (order, it, move = []) => system.postMessage([order, it], move);
const narrow = matchMedia('(max-width: 43.75rem)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const sizes = () => narrow.matches ? [fell ? [480, 600] : [640, 800]] : fell ? [[800, 450]] : [[1280, 720], [960, 540], [800, 450]];
let SIZES = sizes(), size = 0, state = null, ready = false, model = false, broken = false;
const original = new TextDecoder().decode(parts['flow.txt']);
let card = memory.get('flow.txt') ?? original;                 // the flow.txt that counts, not what somebody is typing
const fixed = () => /^\s*screen\s*=/m.test(card);              // it says how large the picture has to be
const resize = () => { const [width, height] = SIZES[size]; tell('size', {width, height}); };
narrow.onchange = () => { SIZES = sizes(), size = 0; if (ready && !fixed()) resize(); };          // somebody has turned the phone
system.onerror = failed;

function begin() {
    const {port1, port2} = new MessageChannel(), canvas = $('screen').transferControlToOffscreen(), [width, height] = SIZES[0];
    $('settings').value = card;
    ears.postMessage({way: port1}, [port1]);
    list('flow.txt', new TextEncoder().encode(card).buffer);
    list('moon.wav', parts['moon.wav']);
    tell('begin', {canvas, wasm: parts['flow.wasm'], size: {width, height}, paused: calm.matches, ears: port2, files: [...files]}, [canvas, port2]);
    if (calm.matches) put('trouble', 'calm');
    ears.postMessage({look: MODEL.sha256});                    // is the model here already? Then it gets ready by itself
}

let standing = null;                                           // the picture is paused
const news = {
    failed: why => failed(new Error(why)),
    started({width, height}) {
        ready = true, broken = shell = false;
        $('monitor').style.setProperty('--ratio', width / height);
        put('note', '');
        $('again').hidden = true;
        if (hearing?.began) hearing = null;
        if (!fixed() && width < height !== narrow.matches) resize();           // it was turned in the meantime
        if (doing === 'start' && fell) put('trouble', 'fell', fell);
        does('draw');
    },
    tell: lines => print(lines),
    state(now, {paused}) {
        state = now;
        if (paused !== standing) {
            standing = paused;
            put('pause-words', paused ? 'play' : 'pause');         // what the button does next
            $('pause').querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
            $('pause').classList.toggle('standing', paused);
            if (!paused && shown.get('trouble')?.[0] === 'calm') put('trouble', '');
        }
        if (!loading) does(now.speech.busy ? 'write' : now.mic.there ? 'hear' : 'draw');
        watch(now, paused);
    },
    file({name, data}) { list(name, data); },
    said: write,
    reading,
    broken() {
        broken = true, state = null, hearing = null;
        put('note', 'broken');
        $('again').hidden = false;
        $('monitor').scrollIntoView({block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth'});           // whoever typed "crash" further down wants to see it
    },
};
system.onmessage = ({data}) => { for (const key in data) news[key]?.(data[key], data); };
$('again').onclick = () => { $('again').hidden = true; put('note', ''); again(); $('monitor').focus({preventScroll: true}); };
function again() {
    print([[0, '\n']]);
    tell('again');
}

// A computer that is too slow for this picture gets a smaller one, unless flow.txt says how large it has to be, or a test wants it to stay as it is
let late = 0, drawn = 0;
function watch(now, paused) {
    if (paused || globalThis.steady || size >= SIZES.length - 1 || fixed() || now.screen.frames === drawn) return;
    drawn = now.screen.frames;
    late = now.up > 4 && now.screen.cell >= 8 && now.screen.ms > 21 ? late + 1 : 0;
    if (late < 12 || now.sound.speaking || now.speech.busy) return;        // three seconds; and it starts again for this: not in the middle of a sentence
    late = 0, size++;
    resize();
    put('trouble', 'slow');
    setTimeout(() => put('trouble', ''), 6000);
}

// ---- the serial port

function print(lines) {
    const box = $('serial'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    for (const [kind, text] of lines) {
        const s = document.createElement('span');
        if (kind !== 1) s.className = kind ? 'typed' : 'log';
        s.textContent = text;
        box.append(s);
    }
    while (box.childElementCount > 600) box.firstElementChild.remove();
    if (low) box.scrollTop = box.scrollHeight;
}
const before = [];                                             // lines that were typed
let at = 0;
function type(line) {
    if (!ready || !line.trim()) return;
    print([[2, `flow> ${line}\n`]]);
    $('serial').scrollTop = $('serial').scrollHeight;
    tell('line', line);
}
$('shell').onsubmit = e => {
    e.preventDefault();
    const line = $('typed').value;
    $('typed').value = '';
    if (line.trim()) at = before.push(line);
    type(line);
};
$('typed').onkeydown = e => {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    at = Math.max(0, Math.min(before.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
    $('typed').value = before[at] ?? '';
};
for (const b of document.querySelectorAll('[data-line]')) b.onclick = () => type(b.dataset.line);

// ---- the card

const files = new Map();                                       // name: bytes, or only how many
function list(name, data) {
    files.set(name, data);
    $('files').replaceChildren(...[...files].map(([name, data]) => {
        const li = document.createElement('li'), n = typeof data === 'number' ? data : data.byteLength;
        const label = document.createElement(typeof data === 'number' ? 'b' : 'a');
        label.textContent = name;
        if (label.tagName === 'A') label.href = '#', label.onclick = e => { e.preventDefault(); save(name, data); };
        li.append(label, n > 999999 ? `${(n / 1e6).toFixed(1)} MB` : n > 9999 ? `${Math.round(n / 1000)} KB` : `${n} B`);
        return li;
    }));
}
function save(name, data) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data]));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function settings(text) {
    const data = new TextEncoder().encode(text).buffer;
    $('settings').value = card = text;
    list('flow.txt', data);
    tell('put', {name: 'flow.txt', data});
    again();
}
$('save').onclick = () => { memory.set('flow.txt', $('settings').value); settings($('settings').value); };
$('original').onclick = () => { memory.set('flow.txt', null); settings(original); };

// ---- keys, mouse and finger

const KEYS = {F1: '\x1b[[A', Enter: '\r', Backspace: '\x7f', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowLeft: '\x1b[D', ArrowRight: '\x1b[C', Home: '\x1b[H', End: '\x1b[F', Delete: '\x1b[3~'};
const PLACES = {KeyV: 'v', KeyH: 'h', Backquote: '`', Equal: '=', Minus: '-'};        // where they are on a keyboard that is set to Thai
const monitor = $('monitor');
let shell = false;                                             // it is open on the screen, and wants all keys
function key(name) {
    if (name === 'F1' || name === '`') shell = !shell, shell && monitor.focus();
    tell('key', KEYS[name] ?? name);
}
addEventListener('keydown', e => {                             // the monitor takes all keys that mean something, the rest of the page those that stand on buttons
    if (!ready || broken) return;
    const here = e.target === monitor, nowhere = e.target === document.body, typing = e.target.closest?.('input, textarea, select');
    if (e.key === 'Control' && !shell && (here || nowhere)) return tell('power', true);
    if (e.metaKey || e.altKey || (e.ctrlKey && !(here && shell && e.key === 'c'))) return;
    const plain = [...e.key].length === 1, name = plain && !shell && e.key > '~' ? PLACES[e.code] ?? '' : e.key;
    if (e.ctrlKey) tell('key', '\x03');
    else if (name === 'F1' || (shell ? here && (plain || name in KEYS) : name && (here ? ' vVhH+-=`' : typing ? '' : 'vVhH').includes(name))) key(name);
    else return;
    e.preventDefault();
});
addEventListener('keyup', e => { if (e.key === 'Control') tell('power', false); });
addEventListener('blur', () => tell('power', false));
monitor.onblur = () => tell('power', false);
new IntersectionObserver(all => tell('hidden', !all[all.length - 1].isIntersecting)).observe(monitor);
let last = 0;
function point(e, buttons = e.buttons) {
    const box = $('screen').getBoundingClientRect(), place = (v, from, all) => Math.max(0, Math.min(32767, Math.round((v - from) / all * 32767)));
    tell('point', [place(e.clientX, box.left, box.width), place(e.clientY, box.top, box.height), (buttons & 1) | (buttons & 4) >> 1 | (buttons & 2) << 1, 0]);
}
monitor.onpointermove = e => { if (e.timeStamp - last > 12) last = e.timeStamp, point(e); };
monitor.onpointerdown = e => { point(e); if (e.pointerType === 'mouse') monitor.focus({preventScroll: true}); };
monitor.onpointerup = e => point(e);
monitor.onpointercancel = monitor.onpointerleave = e => point(e, 0);
monitor.onauxclick = e => e.preventDefault();
for (const b of document.querySelectorAll('[data-key]')) b.onclick = () => key(b.dataset.key);
const flames = on => () => tell('power', on);
$('power').onpointerdown = e => { e.target.setPointerCapture?.(e.pointerId); flames(true)(); };
$('power').onpointerup = $('power').onpointercancel = $('power').onblur = $('power').onkeyup = flames(false);
$('power').onkeydown = e => { if ([' ', 'Enter'].includes(e.key)) flames(true)(); };
$('power').oncontextmenu = e => e.preventDefault();
$('pause').onclick = () => tell('pause', !standing);
$('large').onclick = () => document.fullscreenElement ? document.exitFullscreen() : monitor.requestFullscreen?.().then(() => monitor.focus(), () => {});
if (!monitor.requestFullscreen) $('large').hidden = true;

// ---- the microphone, and what takes its place: the example, or nothing. Sound -> worklet -> system, without this thread

let voice = null;                                              // while something sounds: all that has to be stopped again
const PLAIN = {echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: {ideal: 2}, sampleRate: {ideal: RATE}};
let wanted = memory.get('microphone');

async function graph(connect) {                                // Firefox takes only the rate at which the computer plays: the worklet converts it
    for (const wish of [{sampleRate: RATE}, {}]) {
        const sound = new AudioContext({latencyHint: 'interactive', ...wish});
        sound.resume().catch(() => {});                        // now, while the click still counts: older Safaris forget it at the next "await"
        try {
            await sound.audioWorklet.addModule(packets);
            const node = new AudioWorkletNode(sound, 'packets', {processorOptions: {RATE, PACKET}});
            const from = await connect(sound);
            from.connect(node);
            node.connect(sound.destination);                   // silence; some browsers run only what ends in a loudspeaker
            const wake = () => { if (['suspended', 'interrupted'].includes(sound.state)) sound.resume().catch(() => {}); };
            sound.onstatechange = wake;                        // after a phone call
            wake();
            return {sound, node, from, wake};
        } catch (e) {
            end(sound);
            if (e.name !== 'NotSupportedError' || !wish.sampleRate) throw e;
        }
    }
}
addEventListener('click', () => voice?.wake?.(), true);

const end = sound => { sound?.close().catch(() => {}); };         // who leaves the page meanwhile makes Firefox take its word back

let plugged = false;                                           // the system has a microphone, or something that sounds like one
function plug(me, name) {
    const {port1, port2} = new MessageChannel();
    me.node.port.postMessage({way: port1}, [port1]);
    tell('plug', {there: true, rate: RATE, name, way: port2}, [port2]);
    plugged = true;
    tell('pause', false);                                      // who starts a sound wants to see it, also where the device asks for less motion
    const begin = me.sound.currentTime;                        // this clock runs as soon as there is sound. Firefox has none on a computer without a loudspeaker
    const look = setInterval(() => {
        const fine = me.sound.currentTime > begin || voice !== me, told = shown.get('trouble')?.[0] === 'still';
        if (fine) clearInterval(look);
        if (fine === told) put('trouble', fine ? '' : 'still');
    }, 3000);
}

function quiet(unplugged = true) {
    const me = voice;
    voice = null;
    put('speak-words', 'speak');
    put('example-words', 'example');
    $('speak').querySelector('use').setAttribute('href', '#i-mic');
    $('example').querySelector('use').setAttribute('href', '#i-play');
    me?.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
    me?.node?.port.postMessage({over: true});
    end(me?.sound);
    if (unplugged && plugged) plugged = false, tell('plug', {there: false, rate: RATE, name: ''});
}

const REASONS = {NotAllowedError: 'denied', NotFoundError: 'none', NotReadableError: 'busy', OverconstrainedError: 'none', AbortError: 'busy'};
async function listen() {
    quiet(false);
    put('trouble', '');
    if (!navigator.mediaDevices) return put('trouble', 'insecure');
    const me = voice = {kind: 'mic'};
    put('speak-words', 'asking');
    try {
        const open = id => navigator.mediaDevices.getUserMedia({audio: id ? {...PLAIN, deviceId: {exact: id}} : PLAIN});
        let stream = await open(wanted).catch(e => { if (!wanted || e.name === 'NotAllowedError') throw e; return open(); });
        const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && !['default', 'communications'].includes(d.deviceId));
        if (voice !== me) return stream.getTracks().forEach(t => t.stop());
        me.stream = stream;
        Object.assign(me, await graph(sound => sound.createMediaStreamSource(stream)));
        if (voice !== me) return end(me.sound), stream.getTracks().forEach(t => t.stop());
        const track = stream.getAudioTracks()[0], id = track.getSettings().deviceId;
        track.onended = () => { quiet(); put('trouble', 'gone'); };
        plug(me, (track.label || words('mics')).replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '').slice(0, 40));
        $('which').replaceChildren(...all.map((d, i) => new Option(d.label || `${words('mics')} ${i + 1}`, d.deviceId, false, d.deviceId === id)));
        $('which-field').hidden = all.length < 2;
        put('speak-words', 'stop');
        $('speak').querySelector('use').setAttribute('href', '#i-square');
    } catch (e) {
        if (voice !== me) return;
        quiet();
        put('trouble', REASONS[e.name] || 'none');
        if (!REASONS[e.name]) console.warn(e);
    }
}
$('which').onchange = () => { memory.set('microphone', wanted = $('which').value); listen(); };
$('speak').onclick = () => voice?.kind === 'mic' ? quiet() : listen();

$('example').onclick = async () => {                           // the system hears it through the same way as a microphone
    if (voice?.kind === 'example') return quiet();
    quiet(false);
    put('trouble', '');
    const me = voice = {kind: 'example'};
    put('example-words', 'playing');
    $('example').querySelector('use').setAttribute('href', '#i-square');
    try {
        Object.assign(me, await graph(async sound => {
            const from = sound.createBufferSource(), moon = await sound.decodeAudioData(parts['moon.wav'].slice(0));
            const v = moon.getChannelData(0), loud = .8 / v.reduce((most, x) => Math.max(most, Math.abs(x)), .01);            // it was recorded very quietly
            const all = sound.createBuffer(1, moon.length + 1.5 * sound.sampleRate, sound.sampleRate);        // some silence: then the system knows that the sentence is over
            all.copyToChannel(v.map(x => x * loud), 0);
            from.buffer = all;
            from.connect(sound.destination);
            return from;
        }));
        if (voice !== me) return end(me.sound);
        plug(me, 'moon.wav');
        me.from.onended = () => { if (voice === me) quiet(); };
        me.from.start(me.sound.currentTime + .3);              // with its silent first second: without it the first word is often written wrong
    } catch (e) {
        if (voice === me) quiet();
        put('trouble', 'sound');
        console.warn(e);
    }
};

// ---- a sound file: any that the browser can read becomes a WAV file on the card, and the shell gets the order to hear it

const LONGEST = 600;                                           // seconds. All of it has to fit into the memory of a phone
let hearing = null;                                            // the file that is being written down
const lasts = file => new Promise(done => {                    // how long it is, without decoding all of it. 0: this browser cannot tell
    const a = new Audio(), over = n => { a.onloadedmetadata = a.onerror = null; done(Number.isFinite(n) ? n : 0); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => over(a.duration);
    a.onerror = () => over(0);
    setTimeout(over, 3000, 0);
    a.src = URL.createObjectURL(file);
});
async function hear(file) {
    if (!model) return put('about', 'first');
    if (hearing) return put('about', 'turn');
    const me = hearing = {name: file.name}, over = why => { if (hearing === me) hearing = null, put('about', why); };
    put('about', 'opens');
    try {
        if (file.size > 2e8 || await lasts(file) > LONGEST) return over('long');
        const sound = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await file.arrayBuffer()), n = sound.length;
        if (sound.duration > LONGEST) return over('long');
        const all = Array.from({length: sound.numberOfChannels}, (_, c) => sound.getChannelData(c)), data = new ArrayBuffer(44 + n * 2), head = new DataView(data);
        [...'RIFF    WAVEfmt '].forEach((c, i) => head.setUint8(i, c.charCodeAt(0)));
        head.setUint32(4, 36 + n * 2, true); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, 16000, true);
        head.setUint32(28, 32000, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); [...'data'].forEach((c, i) => head.setUint8(36 + i, c.charCodeAt(0)));
        head.setUint32(40, n * 2, true);
        const to = new Int16Array(data, 44);
        for (let i = 0; i < n; i++) {
            let v = 0;
            for (const one of all) v += one[i];
            to[i] = Math.max(-32768, Math.min(32767, Math.round(v / all.length * 32768)));
        }
        const name = `${file.name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9ก-๙_-]+/g, '-').slice(0, 12) || 'sound'}.wav`;
        list(name, data);
        tell('put', {name, data});
        type(`hear ${name}`);
        setTimeout(() => { if (!me.began) over('sound'); }, 5000);
    } catch (e) {
        over('sound');
        if (e.name !== 'EncodingError') console.warn(e);       // that one says: this is no sound
    }
}
function reading(on) {                                         // the system begins with a file, or has come to its end
    if (!hearing) return;
    if (on) hearing.began = true;
    put('about', on || hearing.entry ? '' : 'nobody');
    if (!on) hearing = null;
}
$('file').onchange = () => { const [file] = $('file').files; if (file) hear(file); $('file').value = ''; };
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { const file = e.dataTransfer?.files[0]; if (file) e.preventDefault(), hear(file); });

// ---- speech to text

let loading = false;
function learn() {
    if (model || loading) return;
    loading = true;
    does('model');
    put('trouble', '');
    put('learn-words', 'loads', 0);
    $('learn').setAttribute('aria-disabled', true);
    ears.postMessage({model: MODEL, wasm: parts['ears.wasm']});
}
$('learn').onclick = learn;
const bar = part => { $('progress').style.transform = `scaleX(${part})`; };
ears.onmessage = ({data: {mine, progress, ready, trouble}}) => {
    if (mine && !fell) learn();
    if (progress !== undefined) bar(progress), progress < .999 ? put('learn-words', 'loads', Math.round(progress * 100)) : put('learn-words', 'checks');
    if (ready) loading = false, model = true, bar(0), put('learn-words', 'learned'), list('ears.bin', MODEL.bytes);
    if (trouble === undefined) return;
    loading = false;
    bar(0);
    put('learn-words', 'learn');
    $('learn').removeAttribute('aria-disabled');
    if (/^404\b/.test(trouble)) put('trouble', 'missing');
    else if (/fetch|network|load|^[45]\d\d\b/i.test(trouble)) put('trouble', 'offline'); else put('trouble', 'model', trouble);
};
ears.onerror = e => console.error(e);

function write({text, ms, seconds, trouble}) {                 // what was said, for people who want to read it here, or to copy it. All of a file is one text
    if (trouble || !text) return;
    const it = hearing?.entry ?? entry();
    if (hearing) hearing.entry = it;
    it.q.append(it.q.textContent && ' ', text);
    it.ms += ms, it.seconds += seconds;
    it.small.textContent = `${hearing ? `${hearing.name}: ` : ''}${words('took', it.seconds.toFixed(1), (it.ms / 1000).toFixed(1))}`;
}
function entry() {
    const li = document.createElement('li'), q = document.createElement('q'), small = document.createElement('small'), copy = document.createElement('button');
    q.lang = 'th';
    copy.type = 'button', copy.title = words('copy'), copy.setAttribute('aria-label', words('copy'));
    copy.innerHTML = '<svg aria-hidden="true"><use href="#i-copy"/></svg>';
    copy.onclick = () => navigator.clipboard?.writeText(q.textContent).then(() => { copy.style.color = 'var(--mint)'; copy.setAttribute('aria-label', words('copied')); }, () => {});
    li.append(q, copy, small);
    $('texts').prepend(li);
    while ($('texts').childElementCount > 50) $('texts').lastElementChild.remove();
    $('empty').hidden = true;
    return {q, small, ms: 0, seconds: 0};
}

globalThis.flow = {tell, ask: what => new Promise(done => {     // for the tests
    const wait = ({data}) => { if (data.answer?.what === what) system.removeEventListener('message', wait), done(data.answer); };
    system.addEventListener('message', wait);
    tell('ask', what);
}), get state() { return state; }};
begin();
