// In the browser's sound thread: cuts what comes in into packets of 10 ms, two channels with 16 bits, 48,000 samples a second, and sends them
// straight to the system. The page has nothing to do with it, so it may be busy. The next message leaves when the system has taken the last one, and
// has all packets that are there by then: Firefox gives a worker one message between two pictures, and with slow pictures the sound would starve.
registerProcessor('packets', class extends AudioWorkletProcessor {
    constructor({processorOptions: {RATE, PACKET}}) {
        super();
        this.port.onmessage = ({data: {way, over}}) => {
            this.over ||= over;
            if (!way) return;
            this.way = way;
            way.onmessage = () => { this.busy = false; this.send(); };
        };
        this.ready = [];                                       // full packets that wait
        this.size = PACKET * 2;
        this.packet = new Int16Array(this.size);
        this.n = 0;
        this.step = sampleRate / RATE;                         // samples that come in for one that goes out
        if (this.step !== 1) this.prepare();
    }

    // Another sample rate: each new sample is made of the 48 around it (or more, to make the rate smaller), with the weights of a windowed sinc.
    // The weights are ready for 512 places between two samples; for a place between these, a straight line does.
    prepare() {
        const cut = this.step > 1 ? .95 / this.step : 1, reach = this.reach = Math.ceil(24 / cut), wide = 2 * reach;
        const bessel = x => { let sum = 1, part = 1; for (let k = 1; k < 30; k++) sum += part *= (x / 2 / k) ** 2; return sum; };
        this.weights = new Float32Array(513 * wide);
        for (let p = 0; p <= 512; p++) {
            const row = this.weights.subarray(p * wide, (p + 1) * wide);
            let sum = 0;
            for (let k = 0; k < wide; k++) {
                const u = k - reach + 1 - p / 512, v = Math.PI * cut * u, edge = 1 - (u / reach) ** 2;
                sum += row[k] = (v ? Math.sin(v) / v : 1) * (edge > 0 ? bessel(9 * Math.sqrt(edge)) : 0);
            }
            for (let k = 0; k < wide; k++) row[k] /= sum;
        }
        this.past = [new Float32Array(wide + 128), new Float32Array(wide + 128)];
        this.at = reach + 128;                                 // where in "past" the next sample belongs, before the first block has come
    }

    between(past) {
        const wide = 2 * this.reach, i = Math.floor(this.at), p = (this.at - i) * 512, row = Math.floor(p), part = p - row;
        const from = i - this.reach + 1, a = row * wide, b = a + wide, w = this.weights;
        let sum = 0;
        for (let k = 0; k < wide; k++) sum += past[from + k] * (w[a + k] + (w[b + k] - w[a + k]) * part);
        return sum;
    }

    put(left, right) {
        for (const v of [left, right]) {
            const whole = Math.round(v * 32768);
            this.packet[this.n++] = whole > 32767 ? 32767 : whole < -32768 ? -32768 : whole;
        }
        if (this.n < this.size) return;
        this.ready.push(this.packet);
        if (this.ready.length > 500) this.ready.shift();       // 5 seconds: nobody is there any more
        this.packet = new Int16Array(this.size);
        this.n = 0;
        this.send();
    }

    send() {
        if (this.busy || !this.way || !this.ready.length) return;
        const all = new Int16Array(this.ready.length * this.size);
        this.ready.forEach((packet, i) => all.set(packet, i * this.size));
        this.ready.length = 0;
        this.busy = true;
        this.way.postMessage(all.buffer, [all.buffer]);
    }

    process([[left, right = left]]) {                          // one channel: both ears get it
        if (!left) return !this.over;                          // nothing is plugged in at the moment
        if (this.step === 1) {
            for (let i = 0; i < left.length; i++) this.put(left[i], right[i]);
            return true;
        }
        const n = left.length, wide = 2 * this.reach;
        [left, right].forEach((block, c) => {
            this.past[c].copyWithin(0, n);
            this.past[c].set(block, wide);
        });
        for (this.at -= n; Math.floor(this.at) + this.reach < wide + n; this.at += this.step)
            this.put(this.between(this.past[0]), this.between(this.past[1]));
        return true;
    }
});
