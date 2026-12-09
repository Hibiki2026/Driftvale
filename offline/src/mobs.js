import { boxMesh } from './mesh.js';
import { column, SEA } from './terrain.js';
export const SPEC = [{ name: '綿角獣', hp: 10, speed: 1.0, damage: 0, skin: 38, loot: [56, 58], size: .65 }, { name: '潮尾鳥', hp: 6, speed: 1.5, damage: 0, skin: 25, loot: [56, 59], size: .45 }, { name: '霜丸獣', hp: 12, speed: .8, damage: 0, skin: 14, loot: [58, 59], size: .75 }, { name: '蜜羽兎', hp: 5, speed: 2.0, damage: 0, skin: 39, loot: [21, 55], size: .4 }, { name: '暮れ歩き', hp: 13, speed: 1.8, damage: 2, skin: 18, loot: [50, 59], size: .65 }, { name: '洞紋蟲', hp: 9, speed: 2.6, damage: 2, skin: 26, loot: [50, 60], size: .5 }, { name: '霧喰い', hp: 18, speed: 1.3, damage: 3, skin: 43, loot: [52, 60], size: .85 }, { name: '影角', hp: 23, speed: 2, damage: 3, skin: 48, loot: [53, 60], size: .9 }, { name: '焔殻', hp: 26, speed: 1.1, damage: 4, skin: 17, loot: [54, 60], size: 1.0 }, { name: '夜冠の巨影', hp: 125, speed: 1.5, damage: 7, skin: 48, loot: [62, 61, 54], size: 1.8 }];
export class Mobs {
    world;
    renderer;
    damage;
    loot;
    toast;
    list = [];
    spawnT = 0;
    renderT = 0;
    constructor(world, renderer, damage, loot, toast) {
        this.world = world;
        this.renderer = renderer;
        this.damage = damage;
        this.loot = loot;
        this.toast = toast;
    }
    spawn(type, x, y, z) { let a = SPEC[type]; this.list.push({ type, x, y, z, hp: a.hp, state: 'idle', timer: 0, heading: Math.random() * Math.PI * 2, cool: 0, vy: 0 }); }
    update(dt, p, day, creative) {
        this.spawnT += dt;
        this.renderT += dt;
        if (this.spawnT > 2.5) {
            this.spawnT = 0;
            let night = day < .45, cave = p.y < column(Math.floor(p.x), Math.floor(p.z), this.world.seed).h - 5;
            if (this.list.length < 20) {
                let angle = Math.random() * Math.PI * 2, r = 9 + Math.random() * 18, x = Math.floor(p.x + Math.cos(angle) * r) + .5, z = Math.floor(p.z + Math.sin(angle) * r) + .5;
                if (this.world.ready(x, z)) {
                    let y = cave ? Math.floor(p.y) : column(Math.floor(x), Math.floor(z), this.world.seed).h + 1;
                    for (let i = 0; i < 5 && this.world.solid(x, y, z); i++)
                        y++;
                    if (y > 0 && (cave || y > SEA) && this.world.get(x, y, z) === 0 && this.world.solid(x, y - 1, z)) {
                        let hostile = night || cave;
                        let type = hostile ? 4 + Math.floor(Math.random() * 5) : Math.floor(Math.random() * 4);
                        this.spawn(type, x, y, z);
                    }
                }
            }
        }
        this.list = this.list.filter(m => m.hp > 0 && (m.type === 9 || Math.hypot(m.x - p.x, m.z - p.z) < 55));
        for (let m of this.list) {
            let a = SPEC[m.type], dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), near = d < 1.5 * a.size + .9 && Math.abs(p.y - m.y) < 2.1;
            let hostile = a.damage > 0 && !creative;
            m.timer -= dt;
            m.cool -= dt;
            if (hostile && near)
                m.state = 'attack';
            else if (hostile && d < 16 && Math.abs(p.y - m.y) < 8) {
                m.state = 'chase';
                m.heading = Math.atan2(dx, dz);
            }
            else if (m.state === 'flee' && m.timer > 0) {
                m.heading = Math.atan2(-dx, -dz);
            }
            else if (m.timer <= 0 || m.state === 'chase' || m.state === 'attack') {
                m.state = Math.random() < .25 ? 'idle' : 'wander';
                m.heading = Math.random() * Math.PI * 2;
                m.timer = 1 + Math.random() * 4;
            }
            if (m.state === 'attack') {
                if (m.cool <= 0) {
                    this.damage(a.damage);
                    m.cool = 1.3;
                }
            }
            else if (m.state !== 'idle') {
                let v = a.speed * dt * (m.state === 'flee' ? 1.4 : 1), x = m.x + Math.sin(m.heading) * v, z = m.z + Math.cos(m.heading) * v;
                if (this.world.ready(x, z)) {
                    if (!this.world.solid(x, m.y + .2, z)) {
                        m.x = x;
                        m.z = z;
                    }
                    else if (!this.world.solid(x, m.y + 1.2, z) && this.world.solid(m.x, m.y - .1, m.z)) {
                        m.y += 1;
                    }
                    else {
                        m.heading += 1.4;
                        m.timer = .8;
                    }
                }
            }
            if (!this.world.solid(m.x, m.y - .08, m.z)) {
                m.vy = Math.max(-12, m.vy - 18 * dt);
                let next = m.y + m.vy * dt;
                if (this.world.solid(m.x, next, m.z)) {
                    m.y = Math.floor(next) + 1;
                    m.vy = 0;
                }
                else
                    m.y = next;
            }
            else
                m.vy = 0;
            if (m.y < 1)
                m.hp = 0;
        }
        if (this.renderT > .08) {
            this.renderT = 0;
            let parts = [];
            for (let m of this.list) {
                let a = SPEC[m.type], s = a.size, leg = .3 * s;
                parts.push({ x: m.x - s * .48, y: m.y + leg, z: m.z - s * .58, w: s * .96, h: s * .63, d: s * 1.15, id: a.skin }, { x: m.x - s * .32, y: m.y + leg + s * .5, z: m.z - s * .52, w: s * .64, h: s * .5, d: s * .6, id: a.skin });
                for (let dx of [-.37, .18])
                    for (let dz of [-.42, .2])
                        parts.push({ x: m.x + dx * s, y: m.y, z: m.z + dz * s, w: s * .19, h: leg, d: s * .2, id: m.type >= 4 ? 18 : 5 });
                for (let dx of [-.20, .11])
                    parts.push({ x: m.x + dx * s, y: m.y + leg + s * .78, z: m.z - s * .54, w: s * .10, h: s * .10, d: .03, id: m.type >= 4 ? 29 : 18 });
                if (m.type === 9)
                    parts.push({ x: m.x - s * .48, y: m.y + leg + s, z: m.z - s * .43, w: s * .96, h: s * .22, d: s * .22, id: 29 });
            }
            this.renderer.set('mobs', boxMesh(parts), 0, 0, 0);
        }
    }
    ray(p, d, max) { let best = null, t = max; for (let m of this.list) {
        let a = SPEC[m.type], v = [m.x - p.x, m.y + a.size * .75 - p.y, m.z - p.z];
        let dist = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        if (dist > 0 && dist < t && Math.hypot(v[0] - dist * d[0], v[1] - dist * d[1], v[2] - dist * d[2]) < a.size * .8) {
            best = m;
            t = dist;
        }
    } return best ? { m: best, t } : null; }
    hit(m, n) { m.hp -= n; m.state = 'flee'; m.timer = 3; this.toast(`${SPEC[m.type].name} ${Math.max(0, m.hp)}/${SPEC[m.type].hp}`); if (m.hp <= 0) {
        for (let id of SPEC[m.type].loot)
            this.loot(id, m.type === 9 ? 3 : 1);
        this.toast(SPEC[m.type].name + ' を倒した');
    } }
    clear() { this.list = []; this.renderer.remove('mobs'); }
}
