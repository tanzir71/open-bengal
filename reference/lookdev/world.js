// Reads the baked world. Same bytes feed rendering and simulation.
const gunzip = async (url) => new Uint8Array(await new Response((await fetch(url)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
export async function openWorld(base) {
  const man = await (await fetch(base + 'manifest.json')).json();
  const rw = man.regionFile.width, rh = man.regionFile.height, raw = await gunzip(base + man.regionFile.file), n = rw * rh;
  const region = {}; man.regionFile.planes.forEach((k, i) => (region[k] = raw.subarray(i * n, (i + 1) * n)));
  const cache = new Map();
  const chunk = async (cx, cz) => {
    const k = cx + '_' + cz; if (cache.has(k)) return cache.get(k);
    const row = man.chunkMap[cz]; let c;
    if (!row || !row[cx] || row[cx] === 's') { c = { sea: true }; }
    else { const b = await gunzip(`${base}chunks/${k}.rvc`), m = 258 * 258; c = { R: b.subarray(0, m), G: b.subarray(m, 2 * m), B: b.subarray(2 * m) }; }
    cache.set(k, c); return c;
  };
  // window of cells centred on game position x,z : returns Float32 sdf (m), Uint8 G, Uint8 B. CS = metres per cell
  const CS = man.scale.cellGameM, PX = man.regionFile.pixelGameM;
  const window_ = async (x, z, cells) => {
    const c0 = Math.round(x / CS) - (cells >> 1), r0 = Math.round(z / CS) - (cells >> 1);
    const S = new Float32Array(cells * cells), G = new Uint8Array(cells * cells), B = new Uint8Array(cells * cells);
    const need = new Set(); for (let r = r0; r < r0 + cells; r += 255) for (let c = c0; c < c0 + cells; c += 255) need.add(`${c >> 8}_${r >> 8}`);
    need.add(`${(c0 + cells - 1) >> 8}_${(r0 + cells - 1) >> 8}`); need.add(`${c0 >> 8}_${(r0 + cells - 1) >> 8}`); need.add(`${(c0 + cells - 1) >> 8}_${r0 >> 8}`);
    const C = {}; await Promise.all([...need].map(async (k) => { const [a, b] = k.split('_').map(Number); C[k] = await chunk(a, b); }));
    for (let r = 0; r < cells; r++) for (let c = 0; c < cells; c++) {
      const X = c0 + c, Y = r0 + r, t = C[`${X >> 8}_${Y >> 8}`], i = r * cells + c;
      if (!t || t.sea) { S[i] = 63.5; G[i] = 250; B[i] = 8; continue; }
      const j = ((Y & 255) + 1) * 258 + (X & 255) + 1; S[i] = (t.R[j] - 128) / 2; G[i] = t.G[j]; B[i] = t.B[j];
    }
    return { S, G, B, cells, x0: c0 * CS, z0: r0 * CS, CS };
  };
  const reg = (k, x, z) => region[k][Math.min(rh - 1, Math.max(0, z / PX | 0)) * rw + Math.min(rw - 1, Math.max(0, x / PX | 0))];
  return { man, region, rw, rh, window: window_, reg };
}
