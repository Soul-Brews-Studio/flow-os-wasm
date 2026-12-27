// The worker that writes down what was said (ears.wasm). It gets the model, checks it, and then one phrase after the other from the system.
let x, way, how = 0, size = 0, waiting = [], busy = false;
const NONE = 0, COMES = 1, READY = 2, BROKEN = 3;
const text = p => { const all = new Uint8Array(x.memory.buffer); let end = p; while (all[end]) end++; return new TextDecoder().decode(all.subarray(p, end)); };
const is = to => { how = to; way.postMessage(to === READY ? {size, is: to} : {is: to}); };

// Where the browser keeps the model. It may have no room, or forbid it: then the model comes over the network each time
const store = new Promise(done => {
    try {
        const all = indexedDB.open('flow-os-wasm', 1);
        all.onupgradeneeded = () => all.result.createObjectStore('models');
        all.onsuccess = () => done(all.result);
        all.onerror = e => { e.preventDefault(); done(); };
    } catch { done(); }
});
async function kept(how, order) {                              // one order to it. undefined: it is not there
    const all = await store;
    return all && new Promise(done => {
        try {
            const it = order(all.transaction('models', how).objectStore('models'));
            it.onsuccess = () => done(it.result);
            it.onerror = e => { e.preventDefault(); done(); };
        } catch { done(); }
    });
}

async function get({url, bytes, sha256}) {                     // from there, or once over the network
    const right = async all => [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(v => v.toString(16).padStart(2, '0')).join('') === sha256;
    const mine = await kept('readonly', s => s.get(sha256));
    if (mine && await right(mine)) return mine;
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${answer.status} ${answer.statusText}`);
    const all = new Uint8Array(bytes), from = answer.body.getReader();
    let n = 0;
    for (let told = 0; ;) {
        const {done, value} = await from.read();
        if (done) break;
        if (n + value.length > bytes) throw new Error('the file is longer than it should be');
        all.set(value, n);
        n += value.length;
        if (performance.now() - told < 80) continue;
        told = performance.now();
        postMessage({progress: n / bytes});
    }
    if (!await right(all)) throw new Error('the file is not complete');
    await kept('readwrite', s => { s.clear(); return s.put(all, sha256); });
    return all;
}

async function load(it) {
    if (how === COMES || how === READY) return;
    is(COMES);
    try {
        const [{instance}, model] = await Promise.all([WebAssembly.instantiateStreaming(fetch(it.wasm), {}).catch(async () => WebAssembly.instantiate(await (await fetch(it.wasm)).arrayBuffer(), {})), get(it.model)]);
        x = instance.exports;
        const p = x.take(model.length);
        if (!p) throw new Error('there is not enough memory');
        new Uint8Array(x.memory.buffer).set(model, p);
        const good = x.open(p, model.length);
        if (good < 1) throw new Error(good ? 'there is not enough memory' : 'this engine cannot use the model');
        size = model.length;
        is(READY);
        postMessage({ready: true});
    } catch (e) {
        is(x && !(e instanceof TypeError) ? BROKEN : NONE);
        postMessage({trouble: e.message});
    }
}

function next() {
    busy = false;
    while (waiting.length > 1) way.postMessage({number: waiting.shift().number, part: 0, ms: 0, trouble: true, text: '(no time for this one)'});       // nobody wants to read what was said a minute ago
    const phrase = waiting.shift();
    if (!phrase) return;
    busy = true;
    const {number, sound, came} = phrase, n = Math.min(sound.byteLength >> 1, x.most());
    new Int16Array(x.memory.buffer, x.phrase(), n).set(new Int16Array(sound, 0, n));
    x.begin(n);
    for (let told = performance.now(); x.step();) {
        if (performance.now() - told < 60) continue;
        told = performance.now();
        way.postMessage({number, part: Math.min(999, Math.round(x.done() * 1000)), ms: Math.round(told - came), text: text(x.text(0))});
    }
    way.postMessage({number, part: 1000, ms: Math.round(performance.now() - came), seconds: n / 16000, text: text(x.text(1))});
    setTimeout(next);                                          // whatever has come in the meantime is seen first
}

const heard = ({data}) => {                                    // from the system
    if (data.again) return is(how);
    if (how !== READY) return;
    waiting.push({...data, came: performance.now()});
    if (!busy) busy = true, setTimeout(next);
};

onmessage = ({data}) => {
    if (data.way) way = data.way, way.onmessage = heard;
    if (data.look) kept('readonly', s => s.count(data.look)).then(n => postMessage({mine: n > 0}));
    if (data.model) load(data);
};
