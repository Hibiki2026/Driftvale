import { generateChunk, idx, HEIGHT, key, div, mod } from './terrain.js';
import { buildMesh } from './mesh.js';
export function createGenerator() { const cache = new Map(); let lastSeed = null; function chunk(cx, cz, s) { const k = key(cx, cz); let a = cache.get(k); if (!a) {
    a = generateChunk(cx, cz, s);
    cache.set(k, a);
    if (cache.size > 100)
        cache.delete(cache.keys().next().value);
} return a; } return ({ cx, cz, seed, step, edits, job }) => { if (seed !== lastSeed) {
    cache.clear();
    lastSeed = seed;
} let local = new Map(); for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
        let k = key(cx + dx, cz + dz), a = chunk(cx + dx, cz + dz, seed), ed = edits[k];
        if (ed && Object.keys(ed).length) {
            a = a.slice();
            for (const i in ed)
                a[+i] = ed[i];
        }
        local.set(k, a);
    } const vox = local.get(key(cx, cz)).slice(); const mesh = buildMesh((x, y, z) => { if (y < 0)
    return 19; if (y >= HEIGHT)
    return 0; return local.get(key(cx + div(x), cz + div(z)))?.[idx(mod(x), y, mod(z))] || 0; }, step); return { cx, cz, step, job, vox, mesh }; }; }
