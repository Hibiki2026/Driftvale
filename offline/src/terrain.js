import { B } from './blocks.js';
export const SIZE = 16, HEIGHT = 64, SEA = 21;
export const idx = (x, y, z) => x + 16 * (z + 16 * y);
export const div = (n) => Math.floor(n / 16);
export const mod = (n) => ((n % 16) + 16) % 16;
export const key = (x, z) => `${x},${z}`;
export function hash(x, y, z, s) { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ s; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
export function seedHash(s) { let n = 2166136261; for (const c of s)
    n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n | 0; }
const lerp = (a, b, t) => a + (b - a) * t;
const fade = (t) => t * t * (3 - 2 * t);
export function noise(x, z, s) { let i = Math.floor(x), j = Math.floor(z), u = fade(x - i), v = fade(z - j); return lerp(lerp(hash(i, 0, j, s), hash(i + 1, 0, j, s), u), lerp(hash(i, 0, j + 1, s), hash(i + 1, 0, j + 1, s), u), v); }
function noise3(x, y, z, s) { let a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = fade(x - a), v = fade(y - b), w = fade(z - c); let p = (k) => lerp(lerp(hash(a, b + k, c, s), hash(a + 1, b + k, c, s), u), lerp(hash(a, b + k, c + 1, s), hash(a + 1, b + k, c + 1, s), u), w); return lerp(p(0), p(1), v); }
export const BIOMES = ['翠綿の草原', '銀枝の森', '霜鈴の高地', '赤珊の荒野', '潮霧の海岸', '蒼嶺の山岳'];
export function column(x, z, s) { let broad = noise(x / 90, z / 90, s), wet = noise(x / 72, z / 72, s + 7), temp = noise(x / 110, z / 110, s + 32), river = Math.abs(noise(x / 65, z / 65, s + 55) - .5), hill = noise(x / 24, z / 24, s + 91); let h = 20 + (broad - .42) * 29 + (hill - .5) * 8; let biome = wet > .56 ? 1 : 0; if (temp < .33) {
    biome = 2;
    h += 6;
}
else if (temp > .68) {
    biome = 3;
    h += 3;
} if (broad > .72) {
    biome = 5;
    h += 13 + (hill - .5) * 14;
} if (river < .035)
    h = Math.min(h, SEA - 2 + river * 30); if (h <= SEA + 1)
    biome = 4; return { h: Math.max(8, Math.min(54, Math.floor(h))), biome }; }
function village(x, z, s) { const gx = Math.floor(x / 112), gz = Math.floor(z / 112); if (hash(gx, 1, gz, s + 19) > .35)
    return 0; const cx = gx * 112 + 40 + Math.floor(hash(gx, 2, gz, s) * 28), cz = gz * 112 + 40 + Math.floor(hash(gx, 3, gz, s) * 28); if (Math.abs(x - cx) > 13 || Math.abs(z - cz) > 13)
    return 0; const p = column(cx, cz, s); if (p.h < SEA + 3 || p.biome === 5)
    return 0; return [cx, cz, p.h]; }
export function generateChunk(cx, cz, s) {
    const a = new Uint8Array(SIZE * SIZE * HEIGHT);
    const ox = cx * 16, oz = cz * 16;
    for (let z = 0; z < 16; z++)
        for (let x = 0; x < 16; x++) {
            let X = ox + x, Z = oz + z, { h, biome } = column(X, Z, s);
            for (let y = 0; y < HEIGHT; y++) {
                let b = 0;
                if (y === 0)
                    b = B.BEDROCK;
                else if (y <= h) {
                    b = y === h ? (biome === 4 ? B.SAND : biome === 2 ? B.SNOW : biome === 3 ? B.RED : biome === 5 ? B.STONE : B.GRASS) : y >= h - 3 ? (biome === 4 ? B.SAND : biome === 3 ? B.RED : B.SOIL) : y < 11 ? B.DEEP : B.STONE;
                    if (y > 2 && y < h - 4 && noise3(X / 11, y / 8, Z / 11, s + 221) > .69)
                        b = y < 5 ? B.LAVA : 0;
                    else if (b === B.STONE || b === B.DEEP) {
                        let r = hash(X, y, Z, s + 333);
                        if (y < 10 && r < .003)
                            b = B.STAR;
                        else if (y < 19 && r < .009)
                            b = B.CRYSTAL;
                        else if (y < 30 && r < .02)
                            b = B.STEEL;
                        else if (r < .04)
                            b = B.COPPER;
                        else if (r < .075)
                            b = B.COAL;
                    }
                }
                else if (y <= SEA)
                    b = B.WATER;
                a[idx(x, y, z)] = b;
            }
            const v = village(X, Z, s);
            if (v) {
                const [vx, vz, vy] = v, dx = X - vx, dz = Z - vz;
                const hx = Math.round(dx / 10) * 10, hz = Math.round(dz / 10) * 10;
                let lx = dx - hx, lz = dz - hz;
                if (Math.abs(dx) <= 12 && Math.abs(dz) <= 12) {
                    for (let y = Math.min(h, vy); y <= vy; y++)
                        a[idx(x, y, z)] = 42;
                    for (let y = vy + 1; y < Math.min(HEIGHT, h + 9); y++)
                        a[idx(x, y, z)] = 0;
                    if ((hx !== 0 || hz !== 0) && Math.abs(lx) <= 3 && Math.abs(lz) <= 3) {
                        for (let y = 1; y <= 4; y++) {
                            let b = 0;
                            if (y === 4)
                                b = 22;
                            else if (Math.abs(lx) === 3 || Math.abs(lz) === 3)
                                b = (lz === 3 && lx === 0 && y < 3) ? 0 : y === 2 && Math.abs(lx) === 3 && lz === 0 ? 37 : 5;
                            else if (y === 1 && lx === 1 && lz === 0)
                                b = 30;
                            a[idx(x, vy + y, z)] = b;
                        }
                    }
                    else if (dx === 0 && dz === 0)
                        a[idx(x, vy + 1, z)] = 79;
                }
            }
            if (!v && h > SEA && h < 54 && a[idx(x, h, z)] === B.GRASS && hash(X, 0, Z, s + 15) < .055)
                a[idx(x, h + 1, z)] = hash(X, 1, Z, s) < .3 ? B.BERRY : B.HERB;
            // Underground stone chambers; deterministic across chunk edges.
            let gx = Math.floor(X / 64), gz = Math.floor(Z / 64), rx = gx * 64 + 32, rz = gz * 64 + 32;
            if (hash(gx, 5, gz, s + 71) < .24 && Math.abs(X - rx) <= 5 && Math.abs(Z - rz) <= 5 && h > 19) {
                for (let y = 7; y <= 12; y++) {
                    let wall = y === 7 || y === 12 || Math.abs(X - rx) === 5 || Math.abs(Z - rz) === 5;
                    a[idx(x, y, z)] = wall ? 44 : 0;
                }
                if (X === rx && Z === rz)
                    a[idx(x, 8, z)] = 79;
                if (Math.abs(X - rx) === 3 && Z === rz)
                    a[idx(x, 8, z)] = 29;
                if (X === rx && Z === rz + 5) {
                    a[idx(x, 8, z)] = 0;
                    a[idx(x, 9, z)] = 0;
                }
            }
        }
    // Trees include roots outside the chunk, so canopies match at chunk edges.
    for (let Z = oz - 2; Z < oz + 18; Z++)
        for (let X = ox - 2; X < ox + 18; X++) {
            let { h, biome } = column(X, Z, s);
            if (h <= SEA + 1 || h > 54 || village(X, Z, s) || ![0, 1, 2].includes(biome) || hash(X, 3, Z, s + 90) > (biome === 1 ? .035 : .008))
                continue;
            let ht = 3 + Math.floor(hash(X, 4, Z, s) * 3), wood = biome === 2 ? 15 : 5, leaf = biome === 2 ? 16 : 6;
            for (let dy = 1; dy <= ht + 2; dy++)
                for (let dz = -2; dz <= 2; dz++)
                    for (let dx = -2; dx <= 2; dx++) {
                        let x = X + dx - ox, z = Z + dz - oz, y = h + dy;
                        if (x < 0 || x >= 16 || z < 0 || z >= 16 || y >= 64)
                            continue;
                        let i = idx(x, y, z);
                        if (dx === 0 && dz === 0 && dy <= ht)
                            a[i] = wood;
                        else if (dy >= ht - 1 && Math.abs(dx) + Math.abs(dz) + (dy === ht + 2 ? 2 : 0) <= 3 && a[i] === 0)
                            a[i] = leaf;
                    }
        }
    return a;
}
