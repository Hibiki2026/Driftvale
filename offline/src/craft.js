import { ITEMS } from './blocks.js';
export function stack(id, n = 1) { return { id, n, ...(ITEMS[id]?.dur ? { dur: ITEMS[id].dur } : {}) }; }
export const limit = (id) => ITEMS[id]?.dur || ITEMS[id]?.kind === 'bucket' ? 1 : 64;
export function addItem(pack, id, n = 1) { let max = limit(id); for (let a of pack)
    if (a && a.id === id && a.n < max && max > 1) {
        let m = Math.min(n, max - a.n);
        a.n += m;
        n -= m;
        if (!n)
            return 0;
    } for (let i = 0; i < pack.length; i++)
    if (!pack[i]) {
        let m = Math.min(n, max);
        pack[i] = stack(id, m);
        n -= m;
        if (!n)
            return 0;
    } return n; }
export function normalized(grid, size) { let minX = size, minY = size, maxX = -1, maxY = -1; for (let i = 0; i < grid.length; i++)
    if (grid[i]) {
        let x = i % size, y = Math.floor(i / size);
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
    } let a = []; for (let y = minY; y <= maxY; y++) {
    let row = [];
    for (let x = minX; x <= maxX; x++)
        row.push(grid[y * size + x]?.id || 0);
    a.push(row);
} return a; }
export function match(grid, size, recipes) { let a = normalized(grid, size), s = JSON.stringify(a), r = JSON.stringify(a.map(row => [...row].reverse())); return recipes.find(p => JSON.stringify(p.pattern) === s || JSON.stringify(p.pattern) === r); }
export class Inventory {
    icons;
    onChange;
    pack = Array(36).fill(null);
    armor = Array(3).fill(null);
    grid = Array(4).fill(null);
    size = 2;
    held = null;
    selected = 0;
    creative = false;
    single = false;
    recipes = [];
    search = '';
    dragSource = null;
    notify = (s) => { };
    constructor(icons, onChange) {
        this.icons = icons;
        this.onChange = onChange;
    }
    async init() { this.recipes = await fetch(new URL('./data/recipes.json', import.meta.url)).then(r => { if (!r.ok)
        throw Error('recipe data'); return r.json(); }); }
    reset(creative) { this.creative = creative; this.pack = Array(36).fill(null); this.armor = Array(3).fill(null); this.grid = Array(4).fill(null); this.held = null; this.size = 2; this.selected = 0; if (creative)
        [1, 3, 5, 22, 29, 30, 7, 28, 37].forEach((id, i) => this.pack[i] = stack(id, 64)); this.drawHot(); }
    get current() { return this.pack[this.selected]; }
    give(id, n = 1) { const rest = addItem(this.pack, id, n); this.drawHot(); return n - rest; }
    use(n = 1) { if (this.creative)
        return; let a = this.current; if (!a)
        return; a.n -= n; if (a.n <= 0)
        this.pack[this.selected] = null; this.drawHot(); }
    wear(n = 1) { if (this.creative)
        return; let a = this.current; if (!a?.dur)
        return; a.dur -= n; if (a.dur <= 0) {
        this.pack[this.selected] = null;
        this.notify('道具が壊れた');
    } this.drawHot(); }
    select(i) { this.selected = (i + 9) % 9; this.drawHot(); this.onChange(); }
    button(s, num) { let b = document.createElement('button'); b.className = 'slot'; b.title = s ? ITEMS[s.id].name : ''; b.setAttribute('aria-label', s ? `${ITEMS[s.id].name} ${s.n}` : '空きマス'); if (s) {
        let icon = document.createElement('span');
        icon.className = 'pixel';
        icon.style.backgroundImage = `url(${this.icons[s.id]})`;
        b.append(icon);
        let qty = document.createElement('span');
        qty.className = 'qty';
        qty.textContent = s.n > 1 ? String(s.n) : '';
        b.append(qty);
        if (s.dur) {
            let d = document.createElement('span');
            d.className = 'dur';
            d.style.width = Math.max(3, 80 * s.dur / ITEMS[s.id].dur) + '%';
            b.append(d);
        }
    } if (num !== undefined) {
        let a = document.createElement('span');
        a.className = 'num';
        a.textContent = String(num);
        b.append(a);
    } return b; }
    drawHot() { let el = document.getElementById('hotbar'); el.replaceChildren(); for (let i = 0; i < 9; i++) {
        let b = this.button(this.pack[i], i + 1);
        if (i === this.selected)
            b.classList.add('active');
        b.onclick = () => this.select(i);
        el.append(b);
    } }
    returnHeld() { let a = this.held; if (!a)
        return true; if (a.dur) {
        let i = this.pack.indexOf(null);
        if (i < 0)
            return false;
        this.pack[i] = a;
        this.held = null;
        return true;
    } let n = addItem(this.pack, a.id, a.n); if (n) {
        a.n = n;
        return false;
    } this.held = null; return true; }
    clear() { for (let i = 0; i < this.grid.length; i++) {
        let a = this.grid[i];
        if (a) {
            let n = addItem(this.pack, a.id, a.n);
            if (n)
                a.n = n;
            else
                this.grid[i] = null;
        }
    } return this.grid.every(a => !a); }
    open(size) { if (this.size !== size) {
        if (!this.clear()) {
            this.notify('持ち物がいっぱい');
            return;
        }
        this.size = size;
        this.grid = Array(size * size).fill(null);
    } this.draw(); }
    close() { if (!this.returnHeld()) {
        this.notify('持ち物がいっぱい。素材を置いてね');
        return false;
    } this.drawHot(); return true; }
    click(arr, i, right = false) { let slot = arr[i], h = this.held, one = right || this.single; if (!h) {
        if (!slot)
            return;
        if (one && slot.n > 1) {
            let n = Math.ceil(slot.n / 2);
            this.held = { ...slot, n };
            slot.n -= n;
        }
        else {
            this.held = slot;
            arr[i] = null;
        }
    }
    else if (arr === this.armor && !['head', 'body', 'feet'].includes(ITEMS[h.id].kind) || arr === this.armor && ITEMS[h.id].kind !== ['head', 'body', 'feet'][i]) {
        this.notify('対応する装備を選んでね');
        return;
    }
    else if (!slot) {
        let n = one ? 1 : h.n;
        arr[i] = { ...h, n };
        h.n -= n;
        if (!h.n)
            this.held = null;
    }
    else if (slot.id === h.id && limit(h.id) > 1) {
        let n = Math.min(one ? 1 : h.n, limit(h.id) - slot.n);
        slot.n += n;
        h.n -= n;
        if (!h.n)
            this.held = null;
    }
    else if (!one) {
        arr[i] = h;
        this.held = slot;
    } this.draw(); }
    wire(b, arr, i) { b.onclick = () => this.click(arr, i); b.oncontextmenu = e => { e.preventDefault(); this.click(arr, i, true); }; b.draggable = !!arr[i] && !this.held; b.ondragstart = e => { if (!arr[i] || this.held) {
        e.preventDefault();
        return;
    } this.dragSource = { arr, i }; e.dataTransfer?.setData('text/plain', 'driftvale-stack'); }; b.ondragover = e => { if (this.dragSource)
        e.preventDefault(); }; b.ondrop = e => { e.preventDefault(); let from = this.dragSource; this.dragSource = null; if (!from || from.arr === arr && from.i === i)
        return; this.click(from.arr, from.i); if (this.held)
        this.click(arr, i); }; b.ondragend = () => { this.dragSource = null; }; }
    craft() { let r = match(this.grid, this.size, this.recipes); if (!r)
        return; if (this.held && (this.held.id !== r.out || this.held.n + r.count > limit(r.out))) {
        this.notify('手に持った素材を先に置いてね');
        return;
    } if (!this.held)
        this.held = stack(r.out, r.count);
    else
        this.held.n += r.count; for (let i = 0; i < this.grid.length; i++) {
        let a = this.grid[i];
        if (a && --a.n <= 0)
            this.grid[i] = null;
    } this.notify(ITEMS[r.out].name + ' を作った'); this.draw(); }
    canFill(r) { if (r.pattern.length > this.size || r.pattern[0].length > this.size)
        return false; let counts = new Map(); for (let a of [...this.pack, ...this.grid])
        if (a)
            counts.set(a.id, (counts.get(a.id) || 0) + a.n); for (let id of r.pattern.flat())
        if (id) {
            let n = counts.get(id) || 0;
            if (!n)
                return false;
            counts.set(id, n - 1);
        } return true; }
    fill(r) { if (!this.canFill(r) || !this.clear())
        return; for (let y = 0; y < r.pattern.length; y++)
        for (let x = 0; x < r.pattern[y].length; x++) {
            let id = r.pattern[y][x];
            if (!id)
                continue;
            let i = this.pack.findIndex(a => a?.id === id);
            if (i < 0)
                continue;
            let a = this.pack[i];
            this.grid[y * this.size + x] = { ...a, n: 1 };
            if (--a.n <= 0)
                this.pack[i] = null;
        } this.draw(); }
    draw() { this.drawHot(); let pack = document.getElementById('pack'), grid = document.getElementById('craftGrid'), armor = document.getElementById('armor'); pack.replaceChildren(); grid.replaceChildren(); armor.replaceChildren(); grid.style.gridTemplateColumns = `repeat(${this.size},auto)`; document.getElementById('gridLabel').textContent = `${this.size}×${this.size}`; document.getElementById('invTitle').textContent = this.size === 3 ? '調律台' : '持ち物'; document.getElementById('packLabel').textContent = this.creative ? '無限素材（選択でホットバーへ）' : 'バックパック（上段：ホットバー）'; if (this.creative) {
        for (let it of ITEMS) {
            if (!it.id || it.id === 19 || it.id === 36 || it.id === 68 || !it.name.includes(this.search))
                continue;
            let b = this.button(stack(it.id, 1));
            b.onclick = () => { this.pack[this.selected] = stack(it.id, limit(it.id)); this.draw(); };
            pack.append(b);
        }
    }
    else
        this.pack.forEach((s, i) => { let b = this.button(s, i < 9 ? i + 1 : undefined); this.wire(b, this.pack, i); pack.append(b); }); this.grid.forEach((s, i) => { let b = this.button(s); this.wire(b, this.grid, i); grid.append(b); }); this.armor.forEach((s, i) => { let b = this.button(s); if (!s)
        b.textContent = ['頭', '胴', '足'][i]; this.wire(b, this.armor, i); armor.append(b); }); let r = match(this.grid, this.size, this.recipes), old = document.getElementById('craftOutput'), b = this.button(r ? stack(r.out, r.count) : null); b.classList.add('output'); b.id = 'craftOutput'; b.onclick = () => this.craft(); old.replaceWith(b); document.getElementById('held').textContent = this.held ? `手に持っている：${ITEMS[this.held.id].name} ×${this.held.n}` : '素材を選んでマスへ移動'; let list = document.getElementById('recipes'); list.replaceChildren(); for (let r of this.recipes) {
        if (!ITEMS[r.out].name.includes(this.search))
            continue;
        let b = document.createElement('button');
        let left = document.createElement('span');
        left.textContent = ITEMS[r.out].name + ' ×' + r.count;
        let right = document.createElement('span');
        right.textContent = r.pattern[0].length + '×' + r.pattern.length;
        let counts = new Map();
        for (let id of r.pattern.flat())
            if (id)
                counts.set(id, (counts.get(id) || 0) + 1);
        b.title = [...counts].map(([id, n]) => `${ITEMS[id].name} ×${n}`).join(' / ');
        b.append(left, right);
        b.disabled = !this.canFill(r);
        b.onclick = () => this.fill(r);
        list.append(b);
    } }
}
