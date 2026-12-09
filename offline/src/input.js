export class Input {
    canvas;
    keys = new Set();
    lookX = 0;
    lookY = 0;
    drag = false;
    locked = false;
    startX = 0;
    startY = 0;
    lastX = 0;
    lastY = 0;
    pointer = -1;
    touch = false;
    active = () => false;
    onAction = (s) => { };
    constructor(canvas) {
        this.canvas = canvas;
        const prevent = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyC', 'KeyF', 'KeyG', 'KeyE', 'KeyP', 'Escape', 'ShiftLeft', 'ShiftRight'];
        const code = (e) => e.code || (/^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : /^[1-9]$/.test(e.key) ? 'Digit' + e.key : e.key === ' ' ? 'Space' : e.key);
        window.addEventListener('keydown', e => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
            return; let c = code(e); if (this.active() || ['Escape', 'KeyE', 'KeyP'].includes(c)) {
            if (prevent.includes(c) || /^Digit[1-9]$/.test(c))
                e.preventDefault();
            this.keys.add(c);
            if (!e.repeat)
                this.onAction(c);
        } });
        window.addEventListener('keyup', e => this.keys.delete(code(e)));
        window.addEventListener('blur', () => this.clear());
        document.addEventListener('visibilitychange', () => { if (document.hidden)
            this.clear(); });
        canvas.addEventListener('contextmenu', e => e.preventDefault());
        canvas.addEventListener('pointerdown', e => { if (!this.active())
            return; e.preventDefault(); canvas.focus({ preventScroll: true }); if (e.button === 2) {
            this.onAction('place');
            return;
        } if (e.button !== 0 || this.pointer >= 0)
            return; if (this.locked) {
            this.onAction('mine');
            return;
        } this.pointer = e.pointerId; this.touch = e.pointerType === 'touch'; this.startX = this.lastX = e.clientX; this.startY = this.lastY = e.clientY; this.drag = false; try {
            canvas.setPointerCapture(e.pointerId);
        }
        catch { } ; });
        canvas.addEventListener('pointermove', e => { if (!this.active())
            return; if (this.locked) {
            this.lookX += e.movementX;
            this.lookY += e.movementY;
            return;
        } if (e.pointerId !== this.pointer)
            return; let dx = e.clientX - this.lastX, dy = e.clientY - this.lastY; this.lastX = e.clientX; this.lastY = e.clientY; if (Math.hypot(e.clientX - this.startX, e.clientY - this.startY) > 4)
            this.drag = true; if (this.drag) {
            this.lookX += dx;
            this.lookY += dy;
        } });
        let up = (e) => { if (e.pointerId !== this.pointer)
            return; if (!this.drag && e.type === 'pointerup' && this.active() && !this.touch)
            this.onAction('mine'); this.pointer = -1; this.drag = false; };
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        canvas.addEventListener('dblclick', e => { if (!this.active() || !canvas.requestPointerLock || navigator.maxTouchPoints > 0)
            return; try {
            let p = canvas.requestPointerLock();
            if (p && typeof p.catch === 'function')
                p.catch(() => { });
        }
        catch { } });
        document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
        canvas.addEventListener('wheel', e => { if (this.active()) {
            e.preventDefault();
            this.onAction(e.deltaY > 0 ? 'next' : 'prev');
        } }, { passive: false });
        document.querySelectorAll('[data-key]').forEach(b => this.hold(b, b.dataset.key));
        this.hold(document.getElementById('jump'), 'Space');
        this.hold(document.getElementById('down'), 'KeyC');
        this.hold(document.getElementById('mine'), 'KeyF');
        this.hold(document.getElementById('place'), 'KeyG');
        for (let [id, act] of [['mine', 'mine'], ['place', 'place'], ['invBtn', 'KeyE']]) {
            document.getElementById(id).addEventListener('click', () => this.onAction(act));
        }
    }
    hold(el, key) { el.addEventListener('pointerdown', e => { e.preventDefault(); this.keys.add(key); try {
        el.setPointerCapture(e.pointerId);
    }
    catch { } }); let release = () => this.keys.delete(key); el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release); el.addEventListener('lostpointercapture', release); }
    clear() { this.keys.clear(); this.pointer = -1; this.drag = false; this.lookX = this.lookY = 0; if (document.pointerLockElement)
        document.exitPointerLock?.(); }
}
