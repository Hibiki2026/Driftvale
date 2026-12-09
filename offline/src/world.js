import { idx, mod, div, key, HEIGHT, column } from './terrain.js';
import { isSolid, B } from './blocks.js';
import { createGenerator } from './generator.js';
export class World {
    seed;
    renderer;
    chunks = new Map();
    edits = new Map();
    dirty = new Set();
    workers = [];
    fallback = createGenerator();
    fallbackBusy = false;
    disposed = false;
    wanted = new Map();
    pending = new Map();
    queue = [];
    seq = 0;
    last = '';
    radius = 3;
    fluid = [];
    fluidTick = 0;
    constructor(seed, renderer) {
        this.seed = seed;
        this.renderer = renderer;
        let count = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1));
        for (let i = 0; i < count; i++) {
            try {
                let w = new Worker(new URL('./world.worker.js', import.meta.url), { type: 'module' });
                let item = { w, busy: false };
                this.workers.push(item);
                w.onmessage = e => { item.busy = false; item.active = undefined; this.receive(e.data); this.dispatch(); };
                w.onerror = e => { console.warn('Worker unavailable; falling back', e.message); w.terminate(); this.workers = this.workers.filter(a => a !== item); if (item.active && this.wanted.get(key(item.active.cx, item.active.cz))?.id === item.active.id)
                    this.queue.unshift(item.active); this.dispatch(); };
            }
            catch (e) {
                console.warn('Worker unavailable', e);
            }
        }
    }
    receive(data) { if (this.disposed)
        return; let { cx, cz, step, job, vox, mesh } = data, k = key(cx, cz); if (this.pending.get(k) === job)
        this.pending.delete(k); if (this.wanted.get(k)?.id === job) {
        this.chunks.set(k, { cx, cz, step, vox });
        this.renderer.set(k, mesh, cx * 16, 0, cz * 16);
    } }
    nextJob() { while (this.queue.length) {
        let j = this.queue.shift();
        if (this.wanted.get(key(j.cx, j.cz))?.id === j.id)
            return j;
    } return undefined; }
    message(j) { let edits = {}; for (let z = -1; z <= 1; z++)
        for (let x = -1; x <= 1; x++) {
            let k = key(j.cx + x, j.cz + z), e = this.edits.get(k);
            if (e)
                edits[k] = e;
        } this.pending.set(key(j.cx, j.cz), j.id); return { cx: j.cx, cz: j.cz, seed: this.seed, step: j.step, job: j.id, edits }; }
    get(x, y, z) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (y < 0)
        return B.BEDROCK; if (y >= HEIGHT)
        return 0; let k = key(div(x), div(z)), i = idx(mod(x), y, mod(z)), e = this.edits.get(k); if (e && i in e)
        return e[i]; let c = this.chunks.get(k); if (c)
        return c.vox[i]; let h = column(x, z, this.seed).h; return y <= h ? (y === h ? 2 : 3) : y <= 21 ? 7 : 0; }
    solid(x, y, z) { return isSolid(this.get(x, y, z)); }
    request(cx, cz, step) { let k = key(cx, cz), job = { cx, cz, step, id: ++this.seq }; this.wanted.set(k, job); this.queue.push(job); }
    update(x, z, radius) { let cx = div(x), cz = div(z), k = key(cx, cz) + ':' + radius; this.radius = radius; if (k !== this.last) {
        this.last = k;
        let next = new Map();
        let jobs = [];
        for (let dz = -radius; dz <= radius; dz++)
            for (let dx = -radius; dx <= radius; dx++) {
                let d = Math.max(Math.abs(dx), Math.abs(dz));
                if (d > radius || Math.hypot(dx, dz) > radius + .65)
                    continue;
                let k = key(cx + dx, cz + dz), step = d <= 1 ? 1 : 2;
                next.set(k, step);
                if (this.wanted.get(k)?.step !== step)
                    jobs.push({ cx: cx + dx, cz: cz + dz, step, d: Math.hypot(dx, dz) });
            }
        for (let k of this.wanted.keys())
            if (!next.has(k)) {
                this.wanted.delete(k);
                this.renderer.remove(k);
                this.chunks.delete(k);
            }
        this.queue = this.queue.filter(j => this.wanted.get(key(j.cx, j.cz))?.id === j.id);
        jobs.sort((a, b) => a.d - b.d).forEach(j => this.request(j.cx, j.cz, j.step));
        this.queue.sort((a, b) => Math.hypot(a.cx - cx, a.cz - cz) - Math.hypot(b.cx - cx, b.cz - cz));
    } this.dispatch(); }
    dispatch() { if (this.disposed)
        return; if (!this.workers.length) {
        if (this.fallbackBusy)
            return;
        let j = this.nextJob();
        if (!j)
            return;
        this.fallbackBusy = true;
        setTimeout(() => { if (this.disposed)
            return; try {
            if (this.wanted.get(key(j.cx, j.cz))?.id === j.id)
                this.receive(this.fallback(this.message(j)));
        }
        catch (e) {
            console.error('Generation failed', e);
        }
        finally {
            this.fallbackBusy = false;
            this.dispatch();
        } }, 8);
        return;
    } for (let w of this.workers) {
        if (w.busy)
            continue;
        let j = this.nextJob();
        if (!j)
            return;
        w.busy = true;
        w.active = j;
        w.w.postMessage(this.message(j));
    } }
    set(x, y, z, id, flow = true) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (y <= 0 || y >= HEIGHT || this.get(x, y, z) === id)
        return false; let cx = div(x), cz = div(z), k = key(cx, cz), i = idx(mod(x), y, mod(z)), e = this.edits.get(k) || {}; e[i] = id; this.edits.set(k, e); this.dirty.add(k); let c = this.chunks.get(k); if (c)
        c.vox[i] = id; for (let [dx, dz] of [[0, 0], ...(mod(x) === 0 ? [[-1, 0]] : []), ...(mod(x) === 15 ? [[1, 0]] : []), ...(mod(z) === 0 ? [[0, -1]] : []), ...(mod(z) === 15 ? [[0, 1]] : [])]) {
        let q = this.wanted.get(key(cx + dx, cz + dz));
        if (q)
            this.request(q.cx, q.cz, q.step);
    } if (flow && (id === 7 || id === 8))
        this.fluid.push({ x, y, z, id, depth: 0 }); if (flow && id === 0) {
        for (let [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) {
            let a = this.get(x + dx, y + dy, z + dz);
            if (a === 7 || a === 8)
                this.fluid.push({ x: x + dx, y: y + dy, z: z + dz, id: a, depth: 0 });
        }
    } this.dispatch(); return true; }
    flow(dt) { this.fluidTick += dt; if (this.fluidTick < .35)
        return; this.fluidTick = 0; for (let n = 0; n < 5 && this.fluid.length; n++) {
        let p = this.fluid.shift();
        if (p.depth >= 4 || this.get(p.x, p.y, p.z) !== p.id)
            continue;
        let dirs = this.get(p.x, p.y - 1, p.z) === 0 ? [[0, -1, 0]] : [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
        for (let [dx, dy, dz] of dirs) {
            let x = p.x + dx, y = p.y + dy, z = p.z + dz;
            if (this.get(x, y, z) === 0 && this.set(x, y, z, p.id, false))
                this.fluid.push({ x, y, z, id: p.id, depth: p.depth + 1 });
            else if (this.get(x, y, z) === (p.id === 7 ? 8 : 7))
                this.set(x, y, z, 3, false);
        }
    } if (this.fluid.length > 200)
        this.fluid.length = 200; }
    ready(x, z) { return this.chunks.get(key(div(x), div(z)))?.step === 1; }
    dispose() { this.disposed = true; for (let w of this.workers)
        w.w.terminate(); for (let k of this.chunks.keys())
        this.renderer.remove(k); this.chunks.clear(); this.queue = []; this.wanted.clear(); }
}
