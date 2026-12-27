// The worker with the system itself (flow.wasm). What a Raspberry Pi has as hardware, it gets from the page: a canvas for the monitor, packets of sound
// for the microphone, keys, files. It never waits for anything, and nobody else draws or listens here.
let x, module, canvas, context, image, ears, files, size, paused = false, hidden = false, broken = false, begun = 0, told = 0, buffer = 0;
let output = [], framed = 0;
const mic = {there: false, rate: 48000, name: ''};
const PACKET = 480;                                            // frames in a packet, 10 ms

const now = () => performance.now() - begun;
const bytes = (p, n) => new Uint8Array(x.memory.buffer, p, n);
const text = p => { const all = new Uint8Array(x.memory.buffer); let end = p; while (all[end]) end++; return new TextDecoder().decode(all.subarray(p, end)); };
const put = data => {                                          // into the memory of the system. A string gets a 0 at its end
    const from = typeof data === 'string' ? new TextEncoder().encode(`${data}\0`) : new Uint8Array(data);
    const p = x.take(from.length || 1);
    bytes(p, from.length).set(from);
    return p;
};
const say = (f, line, ...more) => { const p = put(line); f(p, ...more); x.give(p); };

const page = {
    tell: (kind, p, n) => output.push([kind, new TextDecoder().decode(bytes(p, n))]),
    phrase: (p, n, number) => {
        const sound = x.memory.buffer.slice(p, p + n * 2);
        if (ears) ears.postMessage({sound, number}, [sound]);
    },
    file: (name, p, n) => {
        const file = {name: text(name), data: x.memory.buffer.slice(p, p + n)};
        files.set(file.name, file.data);
        postMessage({file});
    },
    reading: on => postMessage({reading: on === 1}),
    again: () => { setTimeout(() => start().catch(failed)); },
    clock: now,
};

async function start() {
    broken = false;
    begun = performance.now();
    x = (await WebAssembly.instantiate(module, {page})).exports;
    x._initialize?.();
    for (const [name, data] of files) {
        if (typeof data === 'number') say(x.card_note, name, data);
        else say(x.card_put, name, put(data), data.byteLength);
    }
    x.start(size.width, size.height);
    buffer = x.take(PACKET * 4);
    canvas.width = x.width();
    canvas.height = x.height();
    image = null;
    if (mic.there) say(x.plug.bind(null, 1, mic.rate), mic.name);
    if (ears) ears.postMessage({again: true});                 // it answers how it is
    work();
    draw(true);
    postMessage({started: {width: canvas.width, height: canvas.height}});
    report();
}

function stopped(e) {                                          // the system has broken down. Its memory is still there: the last lines of its log
    if (broken) return;
    broken = true;
    try {
        say(x.speak, `stopped: ${e.message}`);
        x.panic();
        show();
    } catch { /* then the last picture stays */ }
    postMessage({broken: e.message, tell: output});
    output = [];
}

const safe = f => { if (x && !broken) try { f(); } catch (e) { stopped(e); } };

function work() {
    x.work();
    if (output.length) postMessage({tell: output});
    output = [];
}

function show() {
    const p = x.screen(), n = canvas.width * canvas.height * 4;
    if (image?.data.buffer !== x.memory.buffer || image.data.byteOffset !== p) image = new ImageData(new Uint8ClampedArray(x.memory.buffer, p, n), canvas.width, canvas.height);
    context.putImageData(image, 0, 0);
}

function draw(always) {
    if (!always && !x.due(now())) return;
    x.draw(now());
    show();
}

function report() {
    told = performance.now();
    postMessage({state: JSON.parse(text(x.state())), paused});
}

function frame() {
    requestAnimationFrame(frame);
    framed = performance.now();
    safe(() => {
        work();
        const late = performance.now() - told > 250;
        if (!paused && !hidden) draw();
        else if (!paused && late) x.draw(now());               // out of view: nothing is shown, but how loud it is, the system works out with a picture
        if (late) report();
    });
}

function alone() {                                             // nobody looks at this tab, so there are no frames. A sound file or an order goes on
    if (performance.now() - framed > 400) safe(() => { work(); if (performance.now() - told > 250) report(); });
}

const failed = e => postMessage({failed: e.message});
const orders = {
    async begin(it) {
        ({canvas, size, paused} = it);
        files = new Map(it.files);
        // In memory, not in that of the graphics card: this canvas only ever gets finished pictures. WebKit for Linux also crashes now and then without it
        context = canvas.getContext('2d', {alpha: false, desynchronized: true, willReadFrequently: true});
        module = await WebAssembly.compile(it.wasm);
        ears = it.ears;
        ears.onmessage = ({data}) => safe(() => {
            if (data.size) files.set('ears.bin', data.size), say(x.card_note, 'ears.bin', data.size);
            if ('is' in data) x.ears(data.is);
            if (data.number) say(x.wrote.bind(null, data.number, data.part, data.ms, data.trouble ? 1 : 0), data.text);
            if (data.number && (data.part >= 1000 || data.trouble)) postMessage({said: data});
            work();
        });
        await start();
        requestAnimationFrame(frame);
        setInterval(alone, 100);
    },
    again: () => start(),
    size: to => { size = to; return start(); },
    key: keys => safe(() => { say(x.key, keys); if (paused) work(), draw(true); }),
    line: line => safe(() => { say(x.line, line); if (x) work(), paused && draw(true); }),
    power: on => safe(() => x.power(on)),
    point: ([a, b, buttons, wheel]) => safe(() => x.point(a, b, buttons, wheel)),
    hidden: on => { hidden = on; },                            // the monitor is out of view: it goes on hearing, and draws only for the numbers
    pause: on => { paused = on; safe(() => { draw(true); report(); }); },
    put: ({name, data}) => { files.set(name, data); safe(() => say(x.card_put, name, put(data), data.byteLength)); },
    speak: line => safe(() => say(x.speak, line)),
    plug: it => {                                              // a microphone, or something that sounds like one. Its packets come from the worklet
        Object.assign(mic, it);
        safe(() => { say(x.plug.bind(null, it.there ? 1 : 0, it.rate), it.name); if (paused) draw(true); });           // its name stands in the picture
        if (it.way) it.way.onmessage = ({data}) => {
            it.way.postMessage(0);                             // the next ones may come
            safe(() => {
                for (let at = 0; at < data.byteLength; at += PACKET * 4) {
                    bytes(buffer, PACKET * 4).set(new Uint8Array(data, at, PACKET * 4));
                    x.sound(buffer, PACKET);
                    work();
                }
            });
        };
    },
    ask: what => {                                             // for the tests
        let hash = 2166136261;
        for (const v of new Uint32Array(x.memory.buffer, x.screen(), x.width() * x.height())) hash = Math.imul(hash ^ v, 16777619);
        postMessage({answer: {what, hash: hash >>> 0, state: JSON.parse(text(x.state()))}});
    },
};
onmessage = async ({data: [order, it]}) => { try { await orders[order](it); } catch (e) { failed(e); } };
