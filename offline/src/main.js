import { ITEMS, B, isBlock, isSolid, drop } from './blocks.js';
import { atlas } from './atlas.js';
import { NativeRenderer } from './render.js';
import { World } from './world.js';
import { column, BIOMES, seedHash, SEA, HEIGHT } from './terrain.js';
import { Storage } from './storage.js';
import { Inventory, stack } from './craft.js';
import { Mobs, SPEC } from './mobs.js';
import { Input } from './input.js';
import { sound } from './audio.js';
const $ = (id) => document.getElementById(id);
const hide = (id, val) => $(id).hidden = val;
const val = (id) => $(id).value;
const canvas = $('view');
const tex = atlas();
const storage = new Storage();
const input = new Input(canvas);
let renderer, world, mobs, inv;
let p = { x: .5, y: 30, z: .5, yaw: 0, pitch: -.20, vy: 0, health: 20, hunger: 20, ground: false };
let mode = 'survival', screen = 'menu', name = '', seed = 0, id = '', time = .30, weather = 0, weatherT = 0, spawn = { x: .5, y: 30, z: .5 }, radius = 3, sensitivity = 1, last = performance.now(), fps = 60, saveT = 0, toastT = 0, statT = 0, foodT = 0, damageT = 0, hitT = 0, groundY = 30, swimming = false, selectedTarget = null, breakT = 0, breakKey = '', startToken = 0, ready = false, autosaveBusy = false, worldLoaded = false;
const creative = () => mode === 'creative';
const live = () => screen === 'game' && ready;
function toast(s) { $('toast').textContent = s; $('toast').style.opacity = '1'; toastT = 2.5; }
function screenTo(s) { screen = s; hide('menu', s !== 'menu'); hide('hud', s === 'menu'); hide('inventory', s !== 'inventory'); hide('pause', s !== 'pause'); hide('dead', s !== 'dead'); input.clear(); if (s === 'game')
    canvas.focus({ preventScroll: true }); }
async function init() { try {
    if (new URLSearchParams(location.search).has('native'))
        throw Error('native selected');
    throw Error('offline build');
}
catch (e) {
    console.info('Native renderer fallback', e);
    renderer = new NativeRenderer(canvas, tex.canvas);
} inv = new Inventory(tex.icons, () => { }); inv.notify = s => { toast(s); if (s.includes('作った'))
    sound('craft'); }; await Promise.all([storage.init(), inv.init()]); const old = await storage.get('meta', 'last').catch(() => null); if (old)
    hide('resume', false); $('menuError').textContent = storage.db ? '' : '保存機能を利用できないブラウザ設定です。'; $('stats').textContent = renderer.backend; requestAnimationFrame(loop); }
function findSpawn() { for (let d = 0; d < 100; d += 5)
    for (let a = 0; a < 8; a++) {
        let x = Math.round(Math.cos(a * Math.PI / 4) * d), z = Math.round(Math.sin(a * Math.PI / 4) * d), h = column(x, z, seed);
        if (h.h > SEA + 2 && h.h < 44)
            return { x: x + .5, y: h.h + 1.01, z: z + .5 };
    } let h = column(0, 0, seed).h; return { x: .5, y: Math.max(h, SEA) + 2, z: .5 }; }
async function start(m, resume = false) { if (!renderer || !inv || !inv.recipes.length)
    return; let token = ++startToken; try {
    ready = false;
    worldLoaded = false;
    $('menuError').textContent = '世界を生成中…';
    if (world) {
        world.dispose();
        mobs.clear();
    }
    let meta = null;
    if (resume) {
        let old = await storage.get('meta', 'last');
        if (old)
            meta = await storage.get('meta', old);
        if (!meta)
            throw Error('前回のデータが見つかりません');
    }
    mode = meta?.mode || m;
    name = meta?.name || val('worldName').trim() || '風待ちの谷';
    seed = meta?.seed ?? seedHash(val('seed') || 'driftvale');
    id = meta?.id || `${Date.now()}-${seed}`;
    world = new World(seed, renderer);
    inv.reset(creative());
    spawn = meta?.spawn || findSpawn();
    p = { ...spawn, yaw: 0, pitch: -.20, vy: 0, health: 20, hunger: 20, ground: false, ...meta?.p };
    time = meta?.time ?? .30;
    weather = meta?.weather || 0;
    radius = meta?.radius || 3;
    sensitivity = meta?.sensitivity || 1;
    $('distance').value = String(radius);
    $('sensitivity').value = String(sensitivity);
    if (meta) {
        world.edits = await storage.edits(id);
        inv.pack = meta.pack || inv.pack;
        inv.armor = meta.armor || inv.armor;
        inv.grid = meta.grid || inv.grid;
        inv.size = meta.gridSize || 2;
        inv.held = meta.held || null;
        inv.selected = meta.selected || 0;
    }
    if (token !== startToken)
        return;
    inv.drawHot();
    mobs = new Mobs(world, renderer, damage, (id, n) => { if (!inv.give(id, n))
        toast('持ち物がいっぱい'); }, toast);
    world.update(p.x, p.z, radius);
    screenTo('game');
    toast('地形を読み込み中…');
    worldLoaded = true;
    saveT = 0;
    foodT = 0;
    hitT = 0;
    ready = false;
    groundY = p.y;
    breakKey = '';
    $('menuError').textContent = '';
}
catch (e) {
    $('menuError').textContent = String(e);
    screenTo('menu');
} }
async function save(manual = false) { if (!world || !worldLoaded || autosaveBusy)
    return; autosaveBusy = true; let snapshot = new Set(world.dirty); let w = world; try {
    const data = { id, name, mode, seed, p: { ...p }, time, weather, spawn, radius, sensitivity, pack: inv.pack, armor: inv.armor, grid: inv.grid, gridSize: inv.size, held: inv.held, selected: inv.selected };
    w.dirty.clear();
    await storage.save(id, data, w.edits, snapshot);
    hide('resume', false);
    if (manual)
        toast('ワールドを保存した');
}
catch (e) {
    for (let k of snapshot)
        w.dirty.add(k);
    if (manual)
        toast('保存失敗：ブラウザの保存設定を確認');
}
finally {
    autosaveBusy = false;
} }
function openInventory(size = 2) { if (!live())
    return; inv.open(size); screenTo('inventory'); }
function closeInventory() { if (inv.close())
    screenTo('game'); }
function pause() { if (screen === 'game')
    screenTo('pause');
else if (screen === 'pause')
    screenTo('game');
else if (screen === 'inventory')
    closeInventory(); }
function damage(n) { if (creative() || p.health <= 0)
    return; const armor = inv.armor.reduce((s, a) => s + (a ? ITEMS[a.id].rank : 0), 0); n = Math.max(.5, n * (1 - Math.min(.65, armor * .055))); for (let i = 0; i < 3; i++) {
    let a = inv.armor[i];
    if (a?.dur) {
        a.dur--;
        if (a.dur <= 0)
            inv.armor[i] = null;
    }
} p.health = Math.max(0, p.health - n); sound('hurt'); if (p.health <= 0) {
    screenTo('dead');
    void save();
} }
function dir() { return [Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)]; }
function eye() { return { x: p.x, y: p.y + 1.62, z: p.z }; }
// Exact voxel DDA ray traversal, including negative coordinates.
function ray() { let e = eye(), d = dir(), v = [Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)], pos = [e.x, e.y, e.z], step = d.map(a => a >= 0 ? 1 : -1), delta = d.map(a => a === 0 ? Infinity : Math.abs(1 / a)), tmax = d.map((a, i) => a === 0 ? Infinity : ((v[i] + (step[i] > 0 ? 1 : 0)) - pos[i]) / a), last = [...v], t = 0; for (let i = 0; i < 35 && t < 6.1; i++) {
    let id = world.get(v[0], v[1], v[2]);
    if (id && id !== B.WATER && id !== B.LAVA)
        return { x: v[0], y: v[1], z: v[2], prev: last, id, t };
    last = [...v];
    let axis = tmax[0] < tmax[1] ? (tmax[0] < tmax[2] ? 0 : 2) : (tmax[1] < tmax[2] ? 1 : 2);
    t = tmax[axis];
    v[axis] += step[axis];
    tmax[axis] += delta[axis];
} return null; }
function collision(x, y, z) { for (let ix = Math.floor(x - .28); ix <= Math.floor(x + .28); ix++)
    for (let iy = Math.floor(y + .001); iy <= Math.floor(y + 1.75 - .001); iy++)
        for (let iz = Math.floor(z - .28); iz <= Math.floor(z + .28); iz++)
            if (world.solid(ix, iy, iz))
                return true; return false; }
function overlaps(x, y, z) { return p.x + .28 > x && p.x - .28 < x + 1 && p.y + 1.75 > y && p.y < y + 1 && p.z + .28 > z && p.z - .28 < z + 1; }
function toolRank(id) { return ITEMS[id]?.kind === 'pick' ? ITEMS[id].rank : 0; }
function mine() { if (!live() || hitT > 0)
    return; let e = eye(), d = dir(), r = ray(), mob = mobs.ray(e, d, r?.t ?? 5); if (mob) {
    let item = ITEMS[inv.current?.id || 0], n = item.kind === 'sword' ? 3 + item.rank * 2 : item.dur ? 2 + item.rank : 2;
    mobs.hit(mob.m, n);
    inv.wear();
    hitT = .35;
    sound('dig');
    return;
} if (!r)
    return; let item = ITEMS[inv.current?.id || 0], block = ITEMS[r.id]; if (r.id === 19) {
    toast('星核床は壊せない');
    return;
} let rank = toolRank(item.id), needed = block.kind === 'ore' ? block.rank : 0; if (!creative() && needed > rank) {
    toast(`採掘にはランク${needed}以上の穿つ牙が必要`);
    hitT = .3;
    return;
} let k = `${r.x},${r.y},${r.z}`; if (k !== breakKey) {
    breakKey = k;
    breakT = 0;
} let speed = 1; if (item.kind === 'pick' && (block.kind === 'ore' || block.hard >= 2))
    speed = 2 + item.rank * 1.5; if (item.kind === 'axe' && [5, 15, 22, 23, 28, 30, 77, 78].includes(r.id))
    speed = 2 + item.rank * 2; if (item.kind === 'shovel' && [1, 2, 4, 14, 17, 69].includes(r.id))
    speed = 2 + item.rank * 2; breakT += creative() ? 999 : speed; hitT = .13; if (breakT < block.hard * 1.7 && !creative()) {
    toast(`${block.name} ${Math.floor(breakT / (block.hard * 1.7) * 100)}%`);
    sound('dig');
    return;
} if (!creative() && !inv.give(drop(r.id), 1)) {
    toast('持ち物がいっぱい');
    return;
} if (world.set(r.x, r.y, r.z, 0)) {
    if (!creative() && item.dur)
        inv.wear();
    breakT = 0;
    breakKey = '';
    sound('dig');
} }
function circuit(x, y, z) { let q = [[x, y, z, 0]], seen = new Set(), lamps = []; let on = world.get(x, y, z) === 34; for (let n = 0; n < 100 && q.length; n++) {
    let [a, b, c, d] = q.shift(), k = `${a},${b},${c}`;
    if (seen.has(k) || d > 12)
        continue;
    seen.add(k);
    for (let [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        let X = a + dx, Y = b + dy, Z = c + dz, id = world.get(X, Y, Z);
        if (id === 33)
            q.push([X, Y, Z, d + 1]);
        if (id === 35 || id === 36)
            lamps.push([X, Y, Z, id]);
    }
} for (let [a, b, c, id] of lamps)
    world.set(a, b, c, on ? (id === 35 ? 36 : 35) : 35); toast('脈動信号を送った'); }
function place() { if (!live() || hitT > 0)
    return; let r = ray(), a = inv.current, it = ITEMS[a?.id || 0]; if (r && r.id === 30) {
    openInventory(3);
    return;
} if (r && r.id === 31) {
    openInventory(3);
    toast('炉心窯：素材と煤星粒を組み合わせる');
    return;
} if (r && r.id === 32) {
    spawn = { x: p.x, y: p.y, z: p.z };
    if (time < .25 || time > .72) {
        time = .29;
        hitT = .5;
        p.health = Math.min(20, p.health + 3);
        toast('朝まで眠った');
    }
    else {
        toast('復活地点を設定した');
        hitT = .5;
    }
    return;
} if (r && (r.id === 28 || r.id === 68)) {
    if (r.id === 68 && overlaps(r.x, r.y, r.z)) {
        toast('扉から離れてね');
        return;
    }
    world.set(r.x, r.y, r.z, r.id === 28 ? 68 : 28);
    sound('place');
    hitT = .35;
    return;
} if (r && r.id === 34) {
    circuit(r.x, r.y, r.z);
    hitT = .35;
    return;
} if (r && r.id === 79 && it.id === 67) {
    if (mobs.list.some(m => m.type === 9)) {
        toast('夜冠の巨影は既に出現中');
        return;
    }
    mobs.spawn(9, p.x + 4, p.y, p.z);
    inv.use();
    toast('夜冠の巨影が目を覚ました！');
    return;
} if (it.food) {
    if (p.hunger >= 20 && !creative()) {
        toast('空腹ではない');
        return;
    }
    p.hunger = Math.min(20, p.hunger + it.food);
    inv.use();
    sound('eat');
    hitT = .35;
    return;
} if (!a) {
    toast('ホットバーから素材を選択');
    return;
} if (it.id === 63) {
    let e = eye(), d = dir();
    for (let t = .3; t <= 6; t += .15) {
        let x = Math.floor(e.x + d[0] * t), y = Math.floor(e.y + d[1] * t), z = Math.floor(e.z + d[2] * t), b = world.get(x, y, z);
        if (b === 7 || b === 8) {
            world.set(x, y, z, 0, false);
            inv.pack[inv.selected] = stack(b === 7 ? 64 : 65);
            inv.drawHot();
            return;
        }
        if (isSolid(b))
            break;
    }
    return;
} if (!r)
    return; let [x, y, z] = r.prev, block = it.id === 64 ? 7 : it.id === 65 ? 8 : it.id; if (!isBlock(block) || block === 19 || world.get(x, y, z) !== 0 || !world.ready(x, z))
    return; if (isSolid(block) && overlaps(x, y, z)) {
    toast('自分のいる場所には置けない');
    return;
} if (world.set(x, y, z, block)) {
    if (it.id === 64 || it.id === 65) {
        if (!creative())
            inv.pack[inv.selected] = stack(63);
        inv.drawHot();
    }
    else
        inv.use();
    sound('place');
    hitT = .12;
} }
input.active = live;
input.onAction = s => { if (s === 'Escape' || s === 'KeyP') {
    pause();
    return;
} if (s === 'KeyE') {
    if (screen === 'inventory')
        closeInventory();
    else if (live())
        openInventory();
    return;
} if (!live())
    return; if (/^Digit[1-9]$/.test(s))
    inv.select(+s.slice(5) - 1);
else if (s === 'mine' || s === 'KeyF')
    mine();
else if (s === 'place' || s === 'KeyG')
    place();
else if (s === 'next')
    inv.select(inv.selected + 1);
else if (s === 'prev')
    inv.select(inv.selected - 1); };
function move(dt) { let k = input.keys, rot = 1.7 * dt * sensitivity; p.yaw += (input.lookX * .003 + (k.has('ArrowRight') ? rot : 0) - (k.has('ArrowLeft') ? rot : 0)) * sensitivity; p.pitch += -input.lookY * .003 * sensitivity + (k.has('ArrowUp') ? rot : 0) - (k.has('ArrowDown') ? rot : 0); p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch)); p.yaw = ((p.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; input.lookX = input.lookY = 0; let forward = Number(k.has('KeyW')) - Number(k.has('KeyS')), side = Number(k.has('KeyD')) - Number(k.has('KeyA')); let mag = Math.max(1, Math.hypot(forward, side)), sprint = k.has('ShiftLeft') || k.has('ShiftRight'), liquid = world.get(p.x, p.y + .3, p.z); swimming = liquid === 7 || liquid === 8; let ladder = world.get(p.x, p.y + .6, p.z) === 27; let speed = creative() ? 8 : swimming ? 2.6 : sprint ? 5.8 : 4.1; if (!creative() && p.hunger < 3)
    speed = Math.min(speed, 3.5); let vx = (Math.sin(p.yaw) * forward + Math.cos(p.yaw) * side) * speed / mag, vz = (-Math.cos(p.yaw) * forward + Math.sin(p.yaw) * side) * speed / mag; if (world.ready(p.x + vx * dt, p.z) && !collision(p.x + vx * dt, p.y, p.z))
    p.x += vx * dt; if (world.ready(p.x, p.z + vz * dt) && !collision(p.x, p.y, p.z + vz * dt))
    p.z += vz * dt; let up = k.has('Space'), down = k.has('KeyC'); if (creative()) {
    p.vy = (Number(up) - Number(down)) * 6;
}
else if (swimming) {
    p.vy = up ? 3 : down ? -3 : Math.max(-1.2, p.vy - 3 * dt);
}
else if (ladder) {
    p.vy = up || forward > 0 ? 3 : down ? -3 : 0;
}
else {
    if (up && p.ground) {
        p.vy = 7.5;
        p.ground = false;
        groundY = p.y;
    }
    p.vy = Math.max(-22, p.vy - 21 * dt);
} let target = p.y + p.vy * dt; if (target > HEIGHT + 24) {
    p.y = HEIGHT + 24;
    p.vy = 0;
}
else if (collision(p.x, target, p.z)) {
    if (p.vy < 0) {
        let old = p.y;
        p.y = Math.floor(target + .001) + 1;
        if (collision(p.x, p.y, p.z))
            p.y = old;
        if (!p.ground && groundY - p.y > 4 && !swimming)
            damage(Math.floor(groundY - p.y - 3));
        p.ground = true;
        groundY = p.y;
    }
    else if (p.vy > 0) {
        p.y = Math.min(p.y, Math.ceil(target + 1.75) - 1.75 - .001);
    }
    p.vy = 0;
}
else {
    p.y = target;
    if (p.ground) {
        groundY = p.y;
        p.ground = false;
    }
} if (p.y < 1) {
    p.y = 1;
    damage(20);
} if (k.has('KeyF'))
    mine(); if (k.has('KeyG'))
    place(); if (!creative()) {
    foodT += dt * (forward || side ? (sprint ? 2 : 1) : .35);
    if (foodT > 18) {
        p.hunger = Math.max(0, p.hunger - 1);
        foodT = 0;
    }
    damageT += dt;
    if (damageT > 2) {
        damageT = 0;
        if (liquid === 8)
            damage(5);
        else if (p.hunger === 0)
            damage(1);
        else if (p.hunger >= 17 && p.health < 20)
            p.health = Math.min(20, p.health + 1);
    }
} }
function updateHud(day) { let pos = column(Math.floor(p.x), Math.floor(p.z), seed); $('where').textContent = `${name} · ${BIOMES[pos.biome]} · ${Math.floor(p.x)} / ${Math.floor(p.y)} / ${Math.floor(p.z)}`; $('stats').textContent = `${Math.round(fps)} fps · ${world.chunks.size}区画 · ${Math.floor(time * 24).toString().padStart(2, '0')}:${Math.floor(time * 1440 % 60).toString().padStart(2, '0')} · ${weather ? '雨' : '晴'} · ${renderer.backend}`; $('health').textContent = creative() ? 'クリエイティブ' : `♥ 体力 ${Math.ceil(p.health)}/20`; $('hunger').textContent = creative() ? '飛行：Space / C' : `◆ 空腹 ${p.hunger}/20`; let r = ray(); let e = eye(), m = mobs.ray(e, dir(), r?.t ?? 5); $('target').textContent = m ? SPEC[m.m.type].name + ` ${Math.ceil(m.m.hp)}/${SPEC[m.m.type].hp}` : r ? ITEMS[r.id].name : ''; let sky = $('sky'); let mix = (a, b) => Math.round(a + (b - a) * day); sky.style.background = `linear-gradient(rgb(${mix(8, 82)},${mix(15, 151)},${mix(36, 185)}),rgb(${mix(32, 185)},${mix(39, 215)},${mix(65, 191)}))`; $('sun').style.left = (50 + Math.cos(time * Math.PI * 2) * 38) + '%'; $('sun').style.top = (60 - Math.sin(time * Math.PI * 2) * 53) + '%'; $('sun').style.opacity = String(day > .35 ? 1 : 0); $('moon').style.opacity = String(day < .5 ? 1 : 0); $('moon').style.left = (50 - Math.cos(time * Math.PI * 2) * 38) + '%'; $('moon').style.top = (60 + Math.sin(time * Math.PI * 2) * 53) + '%'; $('rain').style.opacity = weather ? '.55' : '0'; }
function loop(now) { requestAnimationFrame(loop); let dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; fps = fps * .93 + Math.min(240, 1 / dt) * .07; if (!world || !worldLoaded || screen === 'menu')
    return; if (screen === 'game') {
    world.update(p.x, p.z, radius);
    if (!ready && world.ready(p.x, p.z)) {
        ready = true;
        let n = 0;
        while (collision(p.x, p.y, p.z) && p.y < HEIGHT && n++ < 64)
            p.y += 1;
        toast('世界の準備ができた');
    }
    if (ready) {
        hitT = Math.max(0, hitT - dt);
        move(dt);
        time = (time + dt / 720) % 1;
        weatherT += dt;
        if (weatherT > 90) {
            weather = Math.random() < .32 ? 1 : 0;
            weatherT = 0;
        }
        world.flow(dt);
        let sunlight = Math.max(.12, Math.min(1, .18 + Math.sin(time * Math.PI * 2) * 1.0));
        mobs.update(dt, p, sunlight, creative());
        saveT += dt;
        if (saveT > 20) {
            saveT = 0;
            void save();
        }
    }
} let day = Math.max(.14, Math.min(1, .18 + Math.sin(time * Math.PI * 2))); if (weather)
    day *= .7; statT += dt; if (statT > .22) {
    statT = 0;
    updateHud(day);
} if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0)
        $('toast').style.opacity = '0';
} let torch = 0; for (let dy = -2; dy <= 2 && !torch; dy++)
    for (let dz = -3; dz <= 3 && !torch; dz++)
        for (let dx = -3; dx <= 3 && !torch; dx++) {
            let b = world.get(p.x + dx, p.y + dy, p.z + dz);
            if (b === 29 || b === 36)
                torch = .9;
        } if (inv.current?.id === 29)
    torch = .9; let fog = [.12 + .54 * day, .15 + .61 * day, .23 + .46 * day]; renderer.frame({ ...eye(), yaw: p.yaw, pitch: p.pitch }, { day, fog, distance: radius * 16 + 14, torch }); }
$('survival').onclick = () => void start('survival');
$('creative').onclick = () => void start('creative');
$('resume').onclick = () => void start('survival', true);
$('pauseBtn').onclick = pause;
$('continue').onclick = () => screenTo('game');
$('closeInv').onclick = closeInventory;
$('save').onclick = () => void save(true);
$('quit').onclick = async () => { await save(true); worldLoaded = false; world.dispose(); mobs.clear(); screenTo('menu'); };
$('respawn').onclick = () => { Object.assign(p, spawn, { vy: 0, health: 20, hunger: 20, ground: false }); groundY = p.y; ready = false; mobs.clear(); screenTo('game'); };
$('distance').onchange = () => { radius = +val('distance'); };
$('sensitivity').oninput = () => { sensitivity = +val('sensitivity'); };
const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches;
$('touchMode').checked = touch;
$('touch').classList.toggle('show', touch);
$('touchMode').onchange = () => { $('touch').classList.toggle('show', $('touchMode').checked); };
$('singleMode').onclick = () => { inv.single = !inv.single; $('singleMode').textContent = '1個置き：' + (inv.single ? 'ON' : 'OFF'); };
$('clearCraft').onclick = () => { inv.clear(); inv.draw(); };
$('recipeSearch').oninput = () => { inv.search = val('recipeSearch'); inv.draw(); };
window.addEventListener('pagehide', () => { if (worldLoaded)
    void save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && worldLoaded)
    void save(); });
init().catch(e => { $('menuError').textContent = '初期化できません：' + e.message; console.error(e); });
