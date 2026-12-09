import { createGenerator } from './generator.js';
const generate = createGenerator();
self.onmessage = (e) => { const data = generate(e.data), { vox, mesh } = data; const transfers = [vox.buffer, mesh.positions.buffer, mesh.uv.buffer, mesh.tiles.buffer, mesh.light.buffer, mesh.indices.buffer]; self.postMessage(data, transfers); };
