// The finished page in site/, in real browsers: page.mjs [chromium] [firefox] [webkit]. test/page.sh starts it in a box that has all three.
// The server here does what GitHub Pages does: files, their types, a folder in front of them. It writes down who wants what.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require = createRequire('/opt/page/'), browsers = require('playwright-core');
const root = path.resolve(import.meta.dirname, '../site'), HOME = '/flow-os-wasm/', PICTURES = fs.existsSync('/out') ? '/out' : null;
const TYPES = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', wasm: 'application/wasm', svg: 'image/svg+xml', woff2: 'font/woff2',
    wav: 'audio/wav', jpg: 'image/jpeg', txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8'};
let asked = [], spoiled = null;
const server = http.createServer((q, a) => {
    const at = decodeURIComponent(new URL(q.url, 'http://x').pathname), file = path.join(root, path.normalize(at.slice(HOME.length - 1)));
    asked.push(`${q.method} ${at}`);
    const name = file.endsWith(path.sep) ? path.join(file, 'index.html') : file;
    if (!at.startsWith(HOME) || !fs.existsSync(name) || spoiled === path.basename(name)) return a.writeHead(404).end('no');
    a.writeHead(200, {'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', ...spoiled !== 'frames' && {'content-length': fs.statSync(name).size}});
    if (spoiled === 'frames' && at.endsWith('system.js')) a.write(`{ const f = requestAnimationFrame; let over = false; new BroadcastChannel('frames').onmessage = () => { over = true; }; self.requestAnimationFrame = g => over ? 0 : f(g); }\n`);
    if (spoiled !== 'bytes' || !at.endsWith('ears.bin')) return fs.createReadStream(name).pipe(a);
    const wrong = fs.readFileSync(name);
    wrong[12345678] ^= 1;
    a.end(wrong);
}).listen(0, '127.0.0.1');
await new Promise(done => server.once('listening', done));
const URL0 = `http://127.0.0.1:${server.address().port}${HOME}`, MODEL = fs.existsSync(path.join(root, 'model/ears.bin'));

let failed = 0, good = 0, who = '';
const check = (ok, what) => { console.log(`${ok ? 'ok     ' : 'FAILED '} ${who.padEnd(9)} ${what}`); if (ok) good++; else failed++; return ok; };
const now = p => p.evaluate(() => globalThis.flow?.state);
const until = async (p, f, arg, ms = 15000) => {               // a page that has just been opened has no state yet: an error means "not yet"
    for (const end = Date.now() + ms; Date.now() < end; await new Promise(done => setTimeout(done, 40)))
        try { if (await p.evaluate(f, arg)) return true; } catch { /* see above */ }
    return false;
};
const moon = 'ดวงจันทร์',                                         // the sentence says it twice
     begins = 'พื้นผิวของดวงจันทร์ประกอบด้วยหินและฝุ่น',                // and so it begins. Its first word is the first to get wrong if the sound is not whole
     newest = p => p.evaluate(() => document.querySelector('#texts q')?.textContent ?? '');
const about = (p, what) => until(p, what => new RegExp(what).test(document.querySelector('#about').textContent), what);
const sentence = fs.readFileSync(path.join(root, 'moon.wav'));
function wav(seconds, times) {                                 // silence, and so many times the sentence with some silence in front of it
    const at = sentence.indexOf('data') + 8, one = sentence.subarray(at), quiet = Buffer.alloc(seconds * 32000);
    const all = Buffer.concat([...Array(times)].flatMap(() => [quiet, one]).concat(quiet)), head = Buffer.from(sentence.subarray(0, at));
    head.writeUInt32LE(all.length + at - 8, 4), head.writeUInt32LE(all.length, at - 4);
    return Buffer.concat([head, all]);
}
const file = (name, buffer) => ({name, mimeType: 'audio/wav', buffer});
const running = (p, n = 20) => until(p, n => globalThis.flow?.state?.screen.frames > n, n, 30000);

// where: a browser, for a page in its private mode; or an open window with a profile on the disk. The size of the picture stays as it is, unless "slow"
async function open(where, {slow, ...options} = {}, before) {
    const context = where.newContext ? await where.newContext({viewport: {width: 1280, height: 860}, locale: 'en-US', ...options}) : where, p = await context.newPage(), wrong = [];
    // Firefox says the first when the page tries that; then it takes the other way. The second comes from the test tool, when it takes a picture. The
    // third is Firefox about the file that is no sound. The others come when a page is left while its sound begins: Firefox ends the worklet in the
    // middle of a line, WebKit stops loading it, and both say so
    const known = /different sample-rate is currently not supported|Refused to apply a stylesheet because its hash|Media resource blob:\S+ could not be decoded|Script terminated by timeout|uncaught exception: undefined|Importing a module script is canceled/;
    p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !known.test(m.text())) wrong.push(`${m.type()}: ${m.text()}`); });
    p.on('pageerror', e => wrong.push(`error: ${e.message}`));
    if (!slow) await p.addInitScript(() => { globalThis.steady = true; });
    if (before) await p.addInitScript(before);
    await p.goto(URL0);
    return {context, p, wrong};
}

async function whole(kind) {
    who = kind;
    const options = kind === 'chromium' ? {channel: 'chromium', args: ['--use-fake-ui-for-media-stream']}                 // that is: it says yes by itself
        : kind === 'firefox' ? {firefoxUserPrefs: {'media.navigator.permission.disabled': true}} : {};
    const browser = await browsers[kind].launch(options);
    console.log(`        ${kind} ${browser.version()}`);
    asked = [];
    // with a profile, as people have one: WebKit's private mode forgets what a page has stored as soon as the page is loaded again
    const window = await browsers[kind].launchPersistentContext(fs.mkdtempSync('/tmp/profile-'), {...options, viewport: {width: 1280, height: 860}, locale: 'en-US'});
    const {context, p, wrong} = await open(window);

    check(await running(p), 'the system starts and draws');
    await until(p, () => flow.state.screen.fps > 0);
    let s = await now(p);
    if (!s) return check(false, `it has no state\n         ${wrong.join('\n         ')}`), await browser.close();
    check(s.screen.width === 1280 && s.screen.height === 720, `the picture: ${s.screen.width}x${s.screen.height}, ${s.screen.ms} ms for one, ${s.screen.fps} a second`);
    if (s.screen.ms > 25) {
        const {context, p} = await open(browser, {slow: true});
        check(await until(p, () => globalThis.flow?.state?.screen.width < 1280, null, 30000) && await until(p, () => /smaller/.test(document.querySelector('#trouble').textContent)), 'this computer is too slow for it: a smaller picture after a few seconds');
        await context.close();
    }
    const seen = async () => (await p.evaluate(() => new Promise(done => flow.ask('look').then(done)))).hash;
    const one = await seen(), then = (await now(p)).screen.frames;
    check(await until(p, n => flow.state.screen.frames > n + 5, then) && await seen() !== one, 'it moves');
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(400);
    const far = (await now(p)).screen.frames;
    await p.waitForTimeout(600);
    const drawn = (await now(p)).screen.frames - far;
    await p.evaluate(() => scrollTo(0, 0));
    check(drawn < 5 && await until(p, n => flow.state.screen.frames > n + 9, far), `out of view it draws only for the numbers, ${drawn} in 0.6 s, and goes on when it is back`);

    const title = () => p.evaluate(() => document.querySelector('h1').innerText.trim());
    check(await title() === 'Talk to this page, and the orb moves with your voice', 'English for a browser that wants English');
    await p.click('#tongue');
    check((await title()).startsWith('พูดกับหน้านี้') && await p.evaluate(() => document.documentElement.lang) === 'th', 'the button: Thai');
    await p.click('#tongue');

    await p.focus('#monitor');
    await p.keyboard.press('v');
    check(await until(p, () => flow.state.look.voice && flow.state.look.outward), 'the key V: another look');
    const top = await p.evaluate(async () => { for (let y = -1; y !== scrollY; await new Promise(done => setTimeout(done, 200))) y = scrollY; return scrollY; });
    await p.keyboard.press(' ');
    const turned = await until(p, () => !flow.state.look.outward), down = await p.evaluate(() => scrollY) - top;
    check(turned && !down, `the space bar turns the bars, and does not scroll the page${turned && !down ? '' : `: turned ${turned}, ${down} pixels down`}`);
    await p.keyboard.press('h');
    check(await until(p, () => !flow.state.look.text), 'the key H: no text');
    await p.keyboard.press('h');
    await p.keyboard.down('Control');
    const lit = await until(p, () => flow.state.look.power);
    await p.keyboard.up('Control');
    check(lit && await until(p, () => !flow.state.look.power), 'Ctrl: flames as long as it is held');
    await p.keyboard.press('F1');
    await p.keyboard.type('gain 3');
    await p.keyboard.press('Enter');
    check(await until(p, () => flow.state.look.console && flow.state.mic.gain === 3), 'F1: the shell on the screen takes a command');
    if (PICTURES) await p.screenshot({path: `${PICTURES}/${kind}-shell.png`});
    await p.keyboard.type('gain 0\n');
    await p.keyboard.press('F1');
    await p.click('[data-key=F1]');
    await p.keyboard.type('gain 5\n');
    check(await until(p, () => flow.state.mic.gain === 5), 'its button: the keys go to the shell at once');
    await p.keyboard.type('gain 0\n');
    await p.keyboard.press('F1');
    await p.keyboard.press('v');
    await until(p, () => !flow.state.look.voice);
    await p.evaluate(() => {
        document.activeElement.blur();
        document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'อ', code: 'KeyV', bubbles: true, cancelable: true}));
    });
    check(await until(p, () => flow.state.look.voice), 'V without a click on the monitor, on a keyboard that is set to Thai');
    await p.keyboard.press('v');
    await until(p, () => !flow.state.look.voice);
    const box = await p.locator('#screen').boundingBox();
    await p.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
    check(await until(p, () => Math.abs(flow.state.pointer.x - 320) < 3 && Math.abs(flow.state.pointer.y - 360) < 3), 'the mouse');

    await p.fill('#typed', 'ls');
    await p.press('#typed', 'Enter');
    check(await until(p, () => /flow\.txt[^]*moon\.wav/.test(document.querySelector('#serial').textContent.split('flow> ls')[1])), 'the serial port: ls');

    await p.click('#example');
    await p.evaluate(() => scrollBy(0, document.querySelector('#monitor').getBoundingClientRect().bottom + 20));              // who reads the serial port does not see the monitor
    check(await until(p, () => flow.state.sound.level > .1 && flow.state.sound.voice > .1 && flow.state.mic.name === 'moon.wav'), `the example is heard, also with the monitor out of view: level ${(await now(p)).sound.level}, voice ${(await now(p)).sound.voice}`);
    if (PICTURES) await p.locator('#monitor').screenshot({path: `${PICTURES}/${kind}-orb.png`});
    check(await until(p, () => !flow.state.mic.there && document.querySelector('#example').innerText.trim() === 'Play the example', null, 20000), 'and ends by itself');
    s = await now(p);
    // At its end there are 1.5 s of silence. With slow pictures the sound comes later, and the end of that silence is not waited for
    check(Math.abs(s.mic.frames / 48000 - 9) < .3 + s.screen.ms * .012, `${(s.mic.frames / 48000).toFixed(1)} s of sound have arrived`);
    await p.setInputFiles('#file', path.join(root, 'moon.wav'));
    check(await about(p, 'Speech to text'), 'a sound file without a model: it says what to do first');

    if (MODEL) {
        await p.click('#learn');
        const from = Date.now();
        check(await until(p, () => flow.state.speech.ears === 'ready', null, 60000), `the model is ready after ${((Date.now() - from) / 1000).toFixed(1)} s`);
        await p.click('#example');
        check(await until(p, begins => document.querySelector('#texts q')?.textContent.startsWith(begins), begins, 40000), `the example as text: ${(await newest(p)).slice(0, 40)}…`);
        check(await until(p, () => flow.state.speech.written === 1 && !flow.state.speech.failed && !flow.state.speech.lost), `it took ${(await now(p)).speech.ms} ms`);
        if (PICTURES) await p.screenshot({path: `${PICTURES}/${kind}-text.png`});
        await until(p, () => !flow.state.mic.there);
        await p.setInputFiles('#file', {name: 'ทดสอบ my file.wav', mimeType: 'audio/wav', buffer: fs.readFileSync(path.join(root, 'moon.wav'))});
        check(await until(p, () => document.querySelectorAll('#texts q').length === 2, null, 40000) && (await newest(p)).includes(moon), `a sound file: ${await p.evaluate(() => document.querySelector('#files li:last-child').textContent)}`);
        await until(p, () => !document.querySelector('#about').textContent && !flow.state.speech.busy);
        await p.waitForTimeout(300);
        await p.evaluate(all => {                              // both at the same moment, so that the first one is still being read
            const input = document.querySelector('#file');
            for (const [name, bytes] of all) {
                const files = new DataTransfer();
                files.items.add(new File([Uint8Array.from(atob(bytes), c => c.charCodeAt())], name, {type: 'audio/wav'}));
                input.files = files.files;
                input.dispatchEvent(new Event('change', {bubbles: true}));
            }
        }, [['seven.wav', wav(1.5, 7)], ['another.wav', wav(1, 1)]].map(([name, bytes]) => [name, bytes.toString('base64')]));
        check(await about(p, 'One file after the other'), 'another one in the middle of it: the page says it');
        check(await until(p, moon => document.querySelector('#texts q').textContent.split(moon).length === 15, moon, 60000) && await p.locator('#texts q').count() === 3
            && /^seven\.wav: \d+\.\d s/.test(await p.innerText('#texts small')), `seven sentences in one file: one text (${await p.innerText('#texts small')})`);
        await p.waitForTimeout(700);
        await p.setInputFiles('#file', file('quiet.wav', wav(2, 0)));
        check(await about(p, 'No speech was found'), 'a file without speech: the page says it');
        await p.setInputFiles('#file', file('no.wav', Buffer.from('this is no sound')));
        check(await about(p, 'no sound in this file'), 'and so with one that is no sound');
        await p.setInputFiles('#file', file('long.wav', wav(601, 0)));
        check(await about(p, 'longer than 10 minutes'), 'and with one that is too long');
        await p.setInputFiles('#file', file('moon.wav', wav(1, 0)));
        await about(p, 'No speech');
    }

    // the microphone is that of the box's sound card, and there somebody says the sentence
    await p.click('#speak');
    if (await until(p, () => flow.state.mic.there, null, kind === 'webkit' ? 6000 : 15000)) {
        const texts = await p.locator('#texts q').count(), speaker = spawn('paplay', ['--device=room', path.join(root, 'moon.wav')]);
        check(await until(p, () => flow.state.sound.level > .02), `the microphone: ${(await now(p)).mic.name}, level ${(await now(p)).sound.level}`);
        if (MODEL) check(await until(p, n => document.querySelectorAll('#texts q').length > n, texts, 40000) && (await newest(p)).includes(moon), `what is said into it becomes text: ${(await newest(p)).slice(0, 40)}…`);
        speaker.kill();
        const a = await now(p);                                // each state has its own time: how late it gets here does not matter
        await p.waitForTimeout(4000);
        const b = await now(p), rate = (b.mic.frames - a.mic.frames) / (b.up - a.up);
        check(Math.abs(rate - 48000) < 4000, `${Math.round(rate)} samples a second`);
        for (let n = 1; n < 3; n++) {
            await p.fill('#typed', 'record 1 me.wav');
            await p.press('#typed', 'Enter');
            await until(p, n => document.querySelector('#serial').textContent.split('me.wav: 1.0 seconds').length > n, n);
        }
        check((await p.innerText('#serial')).split('me.wav: 1.0 seconds').length === 3, 'record: a second time under the same name');
        await p.click('#speak');
        check(await until(p, () => !flow.state.mic.there), 'and it can be stopped');
    } else check(kind === 'webkit' && await p.evaluate(() => document.querySelector('#trouble').textContent.length > 10 && document.querySelector('#speak').innerText.trim() === 'Use my microphone'),
        `no microphone, and the page says it: "${await p.innerText('#trouble')}"`);
    if (kind === 'chromium' && MODEL) {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await p.click('#texts button');
        check((await p.evaluate(() => navigator.clipboard.readText())).includes(moon), 'the copy button');
    }
    await p.click('#example');
    await until(p, () => flow.state.mic.name === 'moon.wav' && flow.state.mic.there);
    await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError')); });
    await p.click('#speak');
    check(await until(p, () => !flow.state.mic.there && /No microphone/.test(document.querySelector('#trouble').textContent)), 'no microphone in the middle of the example: then nothing is plugged in');

    for (const ends of [true, true, true, false]) {            // whoever leaves in the middle of that hears no complaint: see the end
        await p.click('#example');
        if (ends) await until(p, () => flow.state.mic.there);
        await p.evaluate(ends => { if (ends) document.querySelector('#example').click(); location.reload(); }, ends).catch(() => {});
        await p.waitForTimeout(300);
        await running(p);
    }

    await p.click('#pause');
    await until(p, () => document.querySelector('#pause').innerText.trim() === 'Play');
    const still = await seen();
    await p.waitForTimeout(300);
    check(await seen() === still, 'a paused picture stands still');
    await p.click('[data-key=v]');
    check(await until(p, () => flow.state.look.voice) && await seen() !== still, 'and still shows what a button does');
    await p.click('#pause');

    await p.fill('#settings', 'screen = 640x400\nlook = voice\ntext = off\n');
    await p.click('#save');
    const mine = () => flow.state.screen.width === 640 && flow.state.look.voice && !flow.state.look.text && flow.state.up > .5;
    check(await until(p, mine), 'other settings in flow.txt: it starts again with them');
    await p.reload();
    check(await until(p, mine, null, 30000), 'and has them after the page was closed');
    if (MODEL) {
        check(await until(p, () => flow.state.speech.ears === 'ready', null, 60000), 'the model is there again by itself');
        const n = asked.filter(a => a.endsWith('ears.bin')).length;
        check(n === 1, `it came over the network ${n === 1 ? 'only once' : `${n} times`}`);
    }
    await p.click('#original');
    check(await until(p, () => flow.state.screen.width !== 640 && !flow.state.look.voice), 'the original file again');

    await p.focus('#monitor');
    await p.keyboard.press('F1');                              // the shell on the screen is open when it happens
    await until(p, () => flow.state.look.console);
    await p.click('[data-line=crash]');
    check(await until(p, () => /crashed/.test(document.querySelector('#note').textContent)), 'a crash: the page says it');
    check(/stopped: /.test(await p.innerText('#serial')) && await until(p, () => document.querySelector('#screen').getBoundingClientRect().bottom > 200), 'its last words are at the serial port, and the monitor is in view');
    if (PICTURES) await p.screenshot({path: `${PICTURES}/${kind}-crash.png`});
    await p.click('#tongue');
    const thai = await p.innerText('#again');
    await p.click('#tongue');
    check(thai === 'เปิดเครื่องใหม่' && await p.innerText('#again') === 'Start again', 'the button for a new start is there in both languages');
    await p.click('#again');
    check(await until(p, () => !document.querySelector('#note').textContent && document.querySelector('#again').hidden && flow.state.up < 60 && flow.state.screen.frames > 10), 'and starts the system again');
    await p.keyboard.press('v');                               // the button has given the keyboard to the monitor
    check(await until(p, () => flow.state.look.voice), 'and the keys work as before');
    await p.keyboard.press('v');
    if (MODEL) check(await until(p, () => flow.state.speech.ears === 'ready'), 'the model has survived it');

    {
        const {p} = await open(window, {}, () => sessionStorage.setItem('flow-os/doing', 'model'));
        const light = await running(p) && await until(p, () => /while it loaded the speech model/.test(document.querySelector('#trouble').textContent));
        await p.waitForTimeout(700);
        const s = await now(p);
        check(light && s.screen.width === 800 && s.speech.ears === 'none', `a page that was ended while the model came: a small picture, and no model by itself (${s.screen.width}x${s.screen.height}, ${s.speech.ears})`);
        if (MODEL) {
            await p.click('#learn');
            check(await until(p, () => flow.state.speech.ears === 'ready', null, 60000), 'but with a click');
            await context.setOffline(true);
            await p.click('#example');
            check(await until(p, begins => document.querySelector('#texts q')?.textContent.startsWith(begins), begins, 40000), 'without a network from here on: the example becomes text');
            await context.setOffline(false);
        }
        await p.close();
    }

    check(!wrong.length, `nothing in the console${wrong.map(w => `\n         ${w.slice(0, 300)}`).join('')}`);
    const others = [...new Set(asked)].filter(a => !a.startsWith(`GET ${HOME}`));
    check(!others.length, `it only asked its own site for files, ${new Set(asked).size} of them${others.join(' ')}`);
    await context.close();

    // what goes wrong before anything works
    for (const name of ['flow.wasm', 'ears.js']) {
        spoiled = name;
        const {context, p} = await open(browser);
        check(await until(p, () => /could not be loaded/.test(document.querySelector('#note').textContent)), `${name} is lost on the way: the page says it`);
        spoiled = null;
        await context.close();
    }
    if (MODEL) for (const [how, words] of [['ears.bin', 'The model is not here'], ['bytes', 'not complete']]) {
        spoiled = how;
        const {context, p} = await open(browser);
        await running(p, 1);
        await p.click('#learn');
        const told = await until(p, w => document.querySelector('#trouble').textContent.includes(w), words, 60000);
        spoiled = null;
        await p.click('#learn');
        check(told && await until(p, () => flow.state.speech.ears === 'ready', null, 60000), `a model that ${how === 'bytes' ? 'arrives damaged' : 'is not there'}: the page says it, and the next try works`);
        await context.close();
    }
    if (MODEL) {                                               // a tab that nobody looks at gets no frames
        spoiled = 'frames';
        const {context, p} = await open(browser);
        await running(p);
        spoiled = null;
        await p.click('#learn');
        await until(p, () => flow.state.speech.ears === 'ready', null, 60000);
        await p.evaluate(() => { new BroadcastChannel('frames').postMessage(1); });
        const drawn = () => p.evaluate(async () => (await flow.ask('frames')).state.screen.frames);         // asked now: flow.state can be half a second old
        let n = await drawn();
        for (let last = -1, i = 0; last !== n && i < 25; n = await drawn(), i++) last = n, await p.waitForTimeout(200);
        await p.setInputFiles('#file', file('three.wav', wav(1.5, 3)));
        check(await until(p, moon => document.querySelector('#texts q')?.textContent.split(moon).length === 7, moon, 40000) && await drawn() === n, 'a hidden tab draws nothing, and goes on writing down a file');
        await context.close();
    }
    {
        const {context, p} = await open(browser);
        await running(p);
        const refused = [];
        for (const w of p.workers()) refused.push(await w.evaluate(() => new Promise(done => {
            addEventListener('securitypolicyviolation', e => done(e.effectiveDirective));
            fetch('http://127.0.0.1:9/').catch(() => setTimeout(done, 500, 'nobody'));
        })));
        check(refused.length === 2 && refused.every(r => r === 'connect-src'), `the browser lets neither worker send anything to somebody else (${refused.join(', ')})`);
        await context.close();
    }
    {
        const {context, p} = await open(browser, {viewport: {width: 390, height: 844}});
        await running(p);
        const wrong = [], right = async (width, height, picture) => {
            await p.setViewportSize({width, height});
            await p.locator('#screen').scrollIntoViewIfNeeded();             // out of view it hardly draws
            const there = await until(p, w => flow.state.screen.width === w && flow.state.screen.frames > 3, picture), box = await p.locator('#screen').boundingBox(), {screen} = await now(p);
            if (!there || Math.abs(box.width / box.height / (screen.width / screen.height) - 1) > .01) wrong.push(`${width}x${height}: ${screen.width}x${screen.height} in ${box.width}x${box.height}`);
        };
        for (const all of [[390, 844, 640], [844, 390, 1280], [390, 844, 640]]) await right(...all);
        await p.fill('#settings', 'screen = 800x600\n');
        await p.click('#save');
        for (const all of [[390, 844, 800], [844, 390, 800], [1280, 860, 800]]) await right(...all);
        check(!wrong.length, `a phone that gets turned, and 800x600 from flow.txt: the orb stays round ${wrong.join('; ')}`);
        await context.close();
    }
    if (kind === 'chromium') {                                 // a real crash of the whole tab. The test tool gives such a page up, so this goes past it
        const {context, p} = await open(browser);
        await running(p);
        const s = await context.newCDPSession(p), gone = new Promise(done => s.once('Inspector.targetCrashed', done));
        await s.send('Inspector.enable');
        s.send('Page.crash').catch(() => {});
        await gone;
        await s.send('Page.reload');
        let said = '';
        for (const end = Date.now() + 15000; Date.now() < end && !/drew/.test(said); await new Promise(done => setTimeout(done, 100)))
            said = await s.send('Runtime.evaluate', {expression: "`${flow.state.screen.width}: ${document.querySelector('#trouble').textContent}`", returnByValue: true}).then(r => String(r.result.value), () => '');
        check(/^800: .*while it drew/.test(said), `a tab that crashes and is loaded again: "${said.slice(0, 80)}…"`);
        await context.close().catch(() => {});
    }
    if (kind === 'firefox') {                                  // a computer without a loudspeaker
        const mute = await browsers.firefox.launch({...options, env: {...process.env, PULSE_SERVER: 'unix:/nowhere'}}), {context, p} = await open(mute);
        await running(p);
        await p.click('#example');
        const says = () => /has not started the sound/.test(document.querySelector('#trouble').textContent);
        const told = await until(p, says);
        await p.click('#example');                             // that ends it
        check(told && await until(p, () => !document.querySelector('#trouble').textContent), 'without a loudspeaker no sound begins: the page says it, until somebody stops it');
        await context.close();
        await mute.close();
    }
    for (const [what, script] of [['no OffscreenCanvas', () => { delete HTMLCanvasElement.prototype.transferControlToOffscreen; }], ['no WebAssembly', () => { delete globalThis.WebAssembly; }]]) {
        const {context, p} = await open(browser, {}, script);
        check(await until(p, () => /too old/.test(document.querySelector('#note').textContent)), `${what}: "${(await p.innerText('#note')).slice(0, 60)}…"`);
        await context.close();
    }
    {
        const {context, p} = await open(browser, {reducedMotion: 'reduce', locale: 'th-TH'});
        check(await until(p, () => globalThis.flow?.state && document.querySelector('#pause').innerText.trim() === 'เล่นภาพ') && (await p.innerText('h1')).startsWith('พูด')
            && (await p.innerText('#trouble')).includes('Reduce Motion'), 'who wants no motion gets a picture that stands still, and reads why; and Thai for a Thai browser');
        if (PICTURES) await p.screenshot({path: `${PICTURES}/${kind}-calm.png`});
        await p.click('#example');
        check(await until(p, () => flow.state.mic.there && flow.state.sound.level > 0 && flow.state.screen.frames > 10 && document.querySelector('#pause').innerText.trim() === 'หยุดภาพ'
            && !document.querySelector('#trouble').textContent), 'but a sound that somebody starts is seen: the orb moves');
        await context.close();
    }
    await layout(browser, kind);
    await browser.close();
}

async function layout(browser, kind) {
    const wrong = [];
    for (const locale of ['th-TH', 'en-US']) {
        for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
            const {context, p} = await open(browser, {viewport: {width, height: width < 700 ? 780 : 900}, locale});
            await running(p, 1);
            await p.evaluate(() => document.fonts.ready);
            const found = await p.evaluate(() => {
                const out = [], root = document.documentElement;
                if (root.scrollWidth > innerWidth) out.push(`the page is ${root.scrollWidth} wide`);
                const name = e => `${e.tagName.toLowerCase()}${e.id && `#${e.id}`}${typeof e.className === 'string' && e.className && `.${e.className}`} "${e.textContent.trim().slice(0, 20)}"`;
                for (const e of document.querySelectorAll('header *, main *, footer *')) {
                    if (e.closest('svg, canvas, pre, textarea, select, #progress, input[type=file]') || !e.getClientRects().length) continue;
                    const r = e.getBoundingClientRect();
                    if (r.right > innerWidth + 1 || r.left < -1) out.push(`${name(e)} lies outside`);
                    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !e.closest('.monitor, .way i') && !e.matches('.stage')) out.push(`${name(e)} is too narrow`);
                    if (e.matches('button, .file, select, input:not([type=file])') && r.height < 43.5) out.push(`${name(e)} is ${r.height.toFixed(0)} high`);
                }
                return [...new Set(out)];
            });
            wrong.push(...found.map(f => `${locale} ${width}: ${f}`));
            if (PICTURES && [390, 1440].includes(width)) await p.screenshot({path: `${PICTURES}/${kind}-${width}-${locale.slice(0, 2)}.png`, fullPage: true});
            if (kind === 'chromium' && [390, 1440].includes(width)) {
                await p.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
                const {violations} = await p.evaluate(() => axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']}));
                wrong.push(...violations.map(v => `${locale} ${width}: axe: ${v.id}: ${v.help}: ${v.nodes.map(n => n.target).slice(0, 4).join(' ')}`));
            }
            await context.close();
        }
    }
    check(!wrong.length, `seven widths, two languages: nothing sticks out, every button is large enough${kind === 'chromium' ? ', and axe finds nothing' : ''}${wrong.slice(0, 30).map(w => `\n         ${w}`).join('')}`);
}

for (const kind of process.argv.length > 2 ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'])
    try { await whole(kind); } catch (e) { check(false, `the test has stopped: ${e.message.split('\n').slice(0, 4).join(' ')}`); }
console.log(`${good} ok, ${failed} failed`);
server.close();
process.exit(failed ? 1 : 0);
