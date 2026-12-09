import { isBlock, opaque } from './blocks.js';
import { HEIGHT, SIZE } from './terrain.js';
const special = new Set([20, 21, 27, 28, 29, 33, 34, 68]);
export function buildMesh(read, step = 1) { const p = [], uv = [], tile = [], light = [], indices = []; const dims = [SIZE / step, HEIGHT / step, SIZE / step]; const coord = [0, 0, 0]; let mask = new Int32Array(HEIGHT * SIZE); const block = (x, y, z) => read(x * step, y * step, z * step); for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3;
    for (let slice = -1; slice < dims[d]; slice++) {
        let n = 0;
        for (let j = 0; j < dims[v]; j++)
            for (let i = 0; i < dims[u]; i++) {
                coord[d] = slice;
                coord[u] = i;
                coord[v] = j;
                let a = block(coord[0], coord[1], coord[2]);
                coord[d]++;
                let b = block(coord[0], coord[1], coord[2]);
                let val = 0;
                if (slice >= 0 && isBlock(a) && !special.has(a) && a !== b && (!opaque(b) || special.has(b) || !isBlock(b)))
                    val = a;
                else if (slice + 1 < dims[d] && isBlock(b) && !special.has(b) && b !== a && (!opaque(a) || special.has(a) || !isBlock(a)))
                    val = -b;
                mask[n++] = val;
            }
        n = 0;
        for (let j = 0; j < dims[v]; j++)
            for (let i = 0; i < dims[u];) {
                const val = mask[n];
                if (!val) {
                    i++;
                    n++;
                    continue;
                }
                let w = 1, h = 1;
                while (i + w < dims[u] && mask[n + w] === val)
                    w++;
                outer: while (j + h < dims[v]) {
                    for (let k = 0; k < w; k++)
                        if (mask[n + k + h * dims[u]] !== val)
                            break outer;
                    h++;
                }
                let q = [0, 0, 0], du = [0, 0, 0], dv = [0, 0, 0];
                q[d] = (slice + 1) * step;
                q[u] = i * step;
                q[v] = j * step;
                du[u] = w * step;
                dv[v] = h * step;
                const id = Math.abs(val), start = p.length / 3;
                const vertices = [q, q.map((a, k) => a + du[k]), q.map((a, k) => a + du[k] + dv[k]), q.map((a, k) => a + dv[k])];
                for (let k = 0; k < 4; k++) {
                    p.push(...vertices[k]);
                    uv.push(...[[0, 0], [w * step, 0], [w * step, h * step], [0, h * step]][k]);
                    tile.push(id + (id === 2 && d === 1 && val > 0 ? 0 : 0));
                    let shade = d === 1 ? (val > 0 ? 1 : .53) : d === 0 ? .76 : .86;
                    let y = vertices[k][1];
                    light.push((id === 29 || id === 36 || id === 8) ? 1.65 : shade * Math.max(.45, Math.min(1, (y + 10) / 29)));
                }
                if (val > 0)
                    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
                else
                    indices.push(start, start + 2, start + 1, start, start + 3, start + 2);
                for (let l = 0; l < h; l++)
                    for (let k = 0; k < w; k++)
                        mask[n + k + l * dims[u]] = 0;
                i += w;
                n += w;
            }
    }
} if (step === 1) {
    let parts = [];
    for (let y = 1; y < HEIGHT; y++)
        for (let z = 0; z < SIZE; z++)
            for (let x = 0; x < SIZE; x++) {
                let id = read(x, y, z);
                if (!special.has(id))
                    continue;
                let add = (a, b, c, w, h, d) => parts.push({ x: x + a, y: y + b, z: z + c, w, h, d, id });
                if (id === 28)
                    add(0, 0, .43, 1, 1, .14);
                else if (id === 68)
                    add(.05, 0, 0, .14, 1, 1);
                else if (id === 27) {
                    add(.12, 0, .1, .12, 1, .12);
                    add(.76, 0, .1, .12, 1, .12);
                    for (let i = 0; i < 4; i++)
                        add(.17, .12 + i * .23, .1, .66, .08, .12);
                }
                else if (id === 29) {
                    add(.43, 0, .43, .14, .64, .14);
                    add(.36, .55, .36, .28, .2, .28);
                }
                else if (id === 33)
                    add(.02, .02, .43, .96, .04, .14);
                else if (id === 34) {
                    add(.25, 0, .25, .5, .1, .5);
                    add(.44, .1, .44, .12, .47, .12);
                }
                else {
                    add(.45, 0, .44, .1, .65, .12);
                    add(.24, .2, .24, .52, .12, .52);
                    if (id === 21)
                        add(.28, .52, .28, .44, .27, .44);
                }
            }
    let m = boxMesh(parts), base = p.length / 3;
    for (let a of m.positions)
        p.push(a);
    for (let a of m.uv)
        uv.push(a);
    for (let a of m.tiles)
        tile.push(a);
    for (let i = 0; i < m.light.length; i++)
        light.push(m.tiles[i] === 29 ? 1.65 : m.light[i]);
    for (let i of m.indices)
        indices.push(i + base);
} return { positions: new Float32Array(p), uv: new Float32Array(uv), tiles: new Float32Array(tile), light: new Float32Array(light), indices: new Uint32Array(indices) }; }
// Small boxes for living creatures and selection outlines share the same atlas.
export function boxMesh(parts) { let p = [], uv = [], tiles = [], light = [], indices = []; for (let b of parts) {
    const x = b.x, y = b.y, z = b.z, X = x + b.w, Y = y + b.h, Z = z + b.d;
    const faces = [[[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [[X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z]], [[x, y, Z], [x, y, z], [X, y, z], [X, y, Z]], [[x, Y, z], [x, Y, Z], [X, Y, Z], [X, Y, z]], [[X, y, z], [x, y, z], [x, Y, z], [X, Y, z]], [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]]];
    faces.forEach((f, i) => { let n = p.length / 3; f.forEach((v, j) => { p.push(...v); uv.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][j]); tiles.push(b.id); light.push([.7, .7, .5, 1, .8, .85][i]); }); indices.push(n, n + 1, n + 2, n, n + 2, n + 3); });
} return { positions: new Float32Array(p), uv: new Float32Array(uv), tiles: new Float32Array(tiles), light: new Float32Array(light), indices: new Uint32Array(indices) }; }
