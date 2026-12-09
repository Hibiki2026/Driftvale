import { ITEMS } from './blocks.js';
import { hash } from './terrain.js';
export const ATLAS_TILES = 16, TILE = 16;
export function atlas() { let c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d'); let icons = []; for (const it of ITEMS) {
    const x = it.id % 16 * 16, y = Math.floor(it.id / 16) * 16;
    let base = parseInt(it.color.slice(1), 16), r = base >> 16, g = (base >> 8) & 255, b = base & 255;
    for (let py = 0; py < 16; py++)
        for (let px = 0; px < 16; px++) {
            let n = Math.floor((hash(px, py, it.id, 212) - .5) * 32);
            if ([5, 15, 22, 23, 77, 78].includes(it.id))
                n += (px % 5 === 0 ? -28 : py % 7 === 0 ? 13 : 0);
            if ([24, 25, 26, 42, 44, 45].includes(it.id))
                n += (py % 5 === 0 || (px + (Math.floor(py / 5) % 2) * 4) % 8 === 0 ? -30 : 0);
            if (it.kind === 'ore' && hash(Math.floor(px / 2), Math.floor(py / 2), it.id, 11) > .79)
                n += 45;
            else if (it.kind === 'ore')
                n -= 35;
            if (it.kind === 'liquid')
                n += Math.sin(px * .7 + py * .4) * 12;
            if (it.id === 2 && py < 3)
                n += 16;
            ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + n))},${Math.max(0, Math.min(255, g + n))},${Math.max(0, Math.min(255, b + n))})`;
            ctx.fillRect(x + px, y + py, 1, 1);
        }
    if (it.kind === 'door' || it.kind === 'openDoor') {
        ctx.fillStyle = '#493b30';
        ctx.fillRect(x + 11, y + 8, 2, 2);
        ctx.strokeStyle = '#d9b580';
        ctx.strokeRect(x + 2.5, y + 1.5, 11, 13);
    }
    if (it.kind === 'bench') {
        ctx.strokeStyle = '#5a4532';
        ctx.strokeRect(x + 2.5, y + 2.5, 11, 11);
        ctx.fillRect(x + 7, y + 2, 1, 12);
        ctx.fillRect(x + 2, y + 7, 12, 1);
    }
    if (['pick', 'axe', 'shovel', 'sword', 'head', 'body', 'feet', 'food', 'material', 'bucket'].includes(it.kind)) {
        ctx.clearRect(x, y, 16, 16);
        ctx.fillStyle = '#44382e';
        ctx.fillRect(x + 6, y + 6, 3, 9);
        ctx.fillStyle = it.color;
        if (['pick', 'axe', 'shovel', 'sword'].includes(it.kind)) {
            ctx.fillRect(x + 2, y + 2, 12, 4);
            ctx.fillRect(x + 9, y + 5, 4, it.kind === 'sword' ? 7 : 3);
        }
        else {
            ctx.fillRect(x + 3, y + 3, 10, 10);
            ctx.fillStyle = '#ffffff40';
            ctx.fillRect(x + 4, y + 4, 3, 3);
        }
    }
    let icon = document.createElement('canvas');
    icon.width = icon.height = 16;
    icon.getContext('2d').drawImage(c, x, y, 16, 16, 0, 0, 16, 16);
    icons[it.id] = icon.toDataURL();
} return { canvas: c, icons }; }
