const vertex = `attribute vec3 position;attribute vec2 uv;attribute float aTile;attribute float aLight;uniform mat4 uVP;uniform vec3 uOffset;uniform vec3 uEye;varying vec2 vUV;varying float vTile;varying float vLight;varying float vDist;varying float vNear;void main(){vec3 p=position+uOffset;vUV=uv;vTile=aTile;vLight=aLight;vDist=length(p-uEye);vNear=vDist;gl_Position=uVP*vec4(p,1.0);}`;
export const fragBody = `precision highp float;uniform sampler2D uAtlas;uniform float uDay;uniform float uDistance;uniform float uTorch;uniform vec3 uFog;varying vec2 vUV;varying float vTile;varying float vLight;varying float vDist;varying float vNear;void main(){float t=floor(vTile+0.5);vec2 cell=vec2(mod(t,16.0),floor(t/16.0));vec2 tex=(cell*16.0+vec2(0.5)+fract(vUV)*15.0)/256.0;vec4 color=texture2D(uAtlas,tex);if(color.a<0.1)discard;float glow=clamp(1.0-vNear/9.0,0.0,1.0)*uTorch;float shade=max(0.14,max(uDay*vLight,glow));if(vLight>1.2)shade=1.1;float fog=smoothstep(uDistance*0.60,uDistance,vDist);gl_FragColor=vec4(mix(color.rgb*shade,uFog,fog),1.0);}`;
function mul(a, b) { let o = new Float32Array(16); for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++)
        for (let k = 0; k < 4; k++)
            o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; }
function vp(c, aspect, far) { let f = 1 / Math.tan(Math.PI / 6), n = .08; let p = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + n) / (n - far), -1, 0, 0, 2 * far * n / (n - far), 0]); let cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); let r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp], b = [-sy * cp, -sp, cy * cp]; let v = new Float32Array([r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, -r[0] * c.x - r[2] * c.z, -u[0] * c.x - u[1] * c.y - u[2] * c.z, -b[0] * c.x - b[1] * c.y - b[2] * c.z, 1]); return mul(p, v); }
export class NativeRenderer {
    canvas;
    backend = 'WebGL 2';
    gl;
    program;
    objs = new Map();
    tex;
    uniforms = {};
    constructor(canvas, atlas) {
        this.canvas = canvas;
        const g = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
        if (!g)
            throw Error('WebGL 2を利用できません。');
        this.gl = g;
        let compile = (type, src) => { let s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS))
            throw Error(g.getShaderInfoLog(s) || 'shader'); return s; };
        let vs = '#version 300 es\n' + vertex.replace(/attribute /g, 'in ').replace(/varying /g, 'out ');
        let fs = '#version 300 es\nout highp vec4 outColor;\n' + fragBody.replace(/varying /g, 'in ').replace(/texture2D/g, 'texture').replace(/gl_FragColor/g, 'outColor');
        let p = g.createProgram();
        g.attachShader(p, compile(g.VERTEX_SHADER, vs));
        g.attachShader(p, compile(g.FRAGMENT_SHADER, fs));
        g.linkProgram(p);
        if (!g.getProgramParameter(p, g.LINK_STATUS))
            throw Error(g.getProgramInfoLog(p) || 'link');
        this.program = p;
        g.useProgram(p);
        for (let k of ['uVP', 'uOffset', 'uEye', 'uAtlas', 'uDay', 'uDistance', 'uTorch', 'uFog'])
            this.uniforms[k] = g.getUniformLocation(p, k);
        this.tex = g.createTexture();
        g.bindTexture(g.TEXTURE_2D, this.tex);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, atlas);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
        g.enable(g.DEPTH_TEST);
        g.enable(g.CULL_FACE);
        g.clearColor(0, 0, 0, 0);
    }
    set(k, m, x, y, z) { this.remove(k); let g = this.gl, vao = g.createVertexArray(); g.bindVertexArray(vao); let buf = []; for (let [name, data, size] of [['position', m.positions, 3], ['uv', m.uv, 2], ['aTile', m.tiles, 1], ['aLight', m.light, 1]]) {
        let b = g.createBuffer();
        buf.push(b);
        g.bindBuffer(g.ARRAY_BUFFER, b);
        g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
        let a = g.getAttribLocation(this.program, name);
        if (a >= 0) {
            g.enableVertexAttribArray(a);
            g.vertexAttribPointer(a, size, g.FLOAT, false, 0, 0);
        }
    } let b = g.createBuffer(); buf.push(b); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, b); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.indices, g.STATIC_DRAW); g.bindVertexArray(null); this.objs.set(k, { vao, buf, count: m.indices.length, offset: [x, y, z] }); }
    remove(k) { let o = this.objs.get(k); if (!o)
        return; for (let b of o.buf)
        this.gl.deleteBuffer(b); this.gl.deleteVertexArray(o.vao); this.objs.delete(k); }
    frame(c, l) { let g = this.gl, dpr = Math.min(devicePixelRatio || 1, 1.25), w = Math.floor(this.canvas.clientWidth * dpr), h = Math.floor(this.canvas.clientHeight * dpr); if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
    } g.viewport(0, 0, w, h); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(this.program); let u = this.uniforms; g.uniformMatrix4fv(u.uVP, false, vp(c, w / Math.max(1, h), l.distance + 40)); g.uniform3f(u.uEye, c.x, c.y, c.z); g.uniform1f(u.uDay, l.day); g.uniform1f(u.uDistance, l.distance); g.uniform1f(u.uTorch, l.torch); g.uniform3fv(u.uFog, l.fog); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(u.uAtlas, 0); for (let o of this.objs.values()) {
        if (o.count === 0)
            continue;
        let dx = o.offset[0] + 8 - c.x, dz = o.offset[2] + 8 - c.z;
        if (o.offset[0] !== 0 || o.offset[2] !== 0) {
            if (Math.hypot(dx, dz) > l.distance + 25)
                continue;
        }
        g.uniform3fv(u.uOffset, o.offset);
        g.bindVertexArray(o.vao);
        g.drawElements(g.TRIANGLES, o.count, g.UNSIGNED_INT, 0);
    } g.bindVertexArray(null); }
    dispose() { for (let k of [...this.objs.keys()])
        this.remove(k); this.gl.deleteTexture(this.tex); this.gl.deleteProgram(this.program); }
}
