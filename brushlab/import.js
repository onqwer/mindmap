'use strict';
/* ================= Procreate 브러시 가져오기 =================
   .brush / .brushset 은 zip 파일이다. 안에 브러시마다
   Brush.archive(설정, 애플 이진 plist) · Shape.png(붓 끝 모양) · Grain.png(종이 질감) · QuickLook/Thumbnail.png 가 들어 있다.
   모양·질감 이미지는 그대로 쓰고, 설정은 공식 문서가 없어 항목 이름을 보고 비슷하게 맞춘다. */

/* ---------- zip 읽기 ---------- */
async function unzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('브러시 파일(압축 파일)이 아닙니다');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const files = new Map(), td = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loff = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/') || name.includes('__MACOSX')) continue;
    const start = loff + 30 + dv.getUint16(loff + 26, true) + dv.getUint16(loff + 28, true);
    files.set(name, {method, data: u8.subarray(start, start + csize)});
  }
  return {
    names: [...files.keys()],
    async get(name) {
      const f = files.get(name); if (!f) return null;
      if (f.method === 0) return f.data;
      if (f.method === 8) return new Uint8Array(await new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      throw new Error('지원하지 않는 압축 방식');
    },
  };
}

/* ---------- 애플 이진 plist ---------- */
function bplist(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (String.fromCharCode(...u8.subarray(0, 6)) !== 'bplist') throw new Error('설정 파일 형식이 다릅니다');
  const T = u8.length - 32, osz = u8[T + 6], rsz = u8[T + 7];
  const num = Number(dv.getBigUint64(T + 8)), top = Number(dv.getBigUint64(T + 16)), otab = Number(dv.getBigUint64(T + 24));
  const rd = (off, sz) => { let v = 0; for (let i = 0; i < sz; i++) v = v * 256 + u8[off + i]; return v; };
  const offs = []; for (let i = 0; i < num; i++) offs.push(rd(otab + i * osz, osz));
  const cache = new Map();
  function parse(i) {
    if (cache.has(i)) return cache.get(i);
    const o = offs[i], m = u8[o], t = m >> 4, info = m & 15;
    const count = () => { if (info !== 15) return [info, o + 1]; const isz = 1 << (u8[o + 1] & 15); return [rd(o + 2, isz), o + 2 + isz]; };
    let v = null;
    switch (t) {
      case 0x0: v = info === 8 ? false : info === 9 ? true : null; break;
      case 0x1: { const sz = 1 << info; v = sz === 8 ? Number(dv.getBigInt64(o + 1)) : rd(o + 1, sz); break; }
      case 0x2: v = info === 2 ? dv.getFloat32(o + 1) : dv.getFloat64(o + 1); break;
      case 0x3: v = dv.getFloat64(o + 1); break;
      case 0x4: { const [n, s] = count(); v = u8.subarray(s, s + n); break; }
      case 0x5: { const [n, s] = count(); v = String.fromCharCode(...u8.subarray(s, s + n)); break; }
      case 0x6: { const [n, s] = count(); let str = ''; for (let k = 0; k < n; k++) str += String.fromCharCode(dv.getUint16(s + k * 2)); v = str; break; }
      case 0x8: v = {$uid: rd(o + 1, info + 1)}; break;
      case 0xA: { const [n, s] = count(); v = []; cache.set(i, v); for (let k = 0; k < n; k++) v.push(parse(rd(s + k * rsz, rsz))); return v; }
      case 0xD: { const [n, s] = count(); v = {}; cache.set(i, v); for (let k = 0; k < n; k++) v[parse(rd(s + k * rsz, rsz))] = parse(rd(s + (n + k) * rsz, rsz)); return v; }
    }
    cache.set(i, v); return v;
  }
  return parse(top);
}
function unarchive(pl) { // NSKeyedArchiver 풀기
  if (!pl || !pl.$objects) return pl;
  const objs = pl.$objects, seen = new Map();
  const res = (v, d) => (v && typeof v === 'object' && '$uid' in v) ? deref(v.$uid, d) : v;
  function deref(i, d) {
    if (d > 24) return null;
    if (seen.has(i)) return seen.get(i);
    const o = objs[i];
    if (o === '$null') return null;
    if (o && typeof o === 'object' && !(o instanceof Uint8Array) && !Array.isArray(o)) {
      if ('NS.keys' in o) { const r = {}; seen.set(i, r); o['NS.keys'].forEach((k, j) => { r[res(k, d + 1)] = res(o['NS.objects'][j], d + 1); }); return r; }
      if ('NS.objects' in o) { const r = []; seen.set(i, r); o['NS.objects'].forEach(x => r.push(res(x, d + 1))); return r; }
      if ('NS.string' in o) return o['NS.string'];
      const r = {}; seen.set(i, r); for (const k in o) if (k !== '$class') r[k] = res(o[k], d + 1); return r;
    }
    return o;
  }
  const top = pl.$top || {}; return res(top.root || Object.values(top)[0], 0);
}
function flatten(o, pre = '', out = {}, depth = 0) { // 숫자·글자·참거짓 값만 "경로: 값"으로
  if (depth > 6 || o == null) return out;
  for (const [k, v] of Object.entries(o)) {
    const key = pre ? pre + '.' + k : k;
    if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length < 120)) out[key] = v;
    else if (v && typeof v === 'object' && !(v instanceof Uint8Array)) flatten(v, key, out, depth + 1);
  }
  return out;
}

/* ---------- 설정 맞추기 (항목 이름을 보고 추정) ---------- */
function mapParams(flat) {
  const ents = Object.entries(flat);
  const num = (...res) => { for (const re of res) for (const [k, v] of ents) if (re.test(k.split('.').pop()) && typeof v === 'number' && isFinite(v)) return v; return undefined; };
  const bool = re => { for (const [k, v] of ents) if (re.test(k.split('.').pop()) && typeof v === 'boolean') return v; return undefined; };
  const c01 = v => clamp(v);
  const p = {};
  const name = flat.name || flat['name'] || ents.find(([k, v]) => /(^|\.)name$/i.test(k) && typeof v === 'string')?.[1];
  if (name) p.name = String(name).slice(0, 30);
  let v;
  if ((v = num(/^plotspacing$/i, /spacing/i)) !== undefined) p.spacing = clamp(v, 0.01, 0.6);
  if ((v = num(/streamline/i, /^plotsmoothing$/i, /smoothing/i)) !== undefined) p.streamline = c01(v);
  if ((v = num(/^plotjitter$/i, /jitterlateral/i)) !== undefined) p.scatter = c01(v) * 0.6;
  if ((v = num(/shaperandom/i, /shapescatter/i, /rotationjitter/i)) !== undefined) p.rotJ = c01(v) * Math.PI;
  if ((v = num(/pressure.*size|size.*pressure/i)) !== undefined) p.sizeP = c01(Math.abs(v));
  if ((v = num(/pressure.*opac|opac.*pressure/i)) !== undefined) p.opP = c01(Math.abs(v));
  if ((v = num(/tilt.*size|size.*tilt/i)) !== undefined) p.tiltSize = clamp(Math.abs(v) * 2, 0, 3);
  if ((v = num(/tilt.*opac|opac.*tilt/i)) !== undefined) p.tiltOp = c01(Math.abs(v));
  if ((v = num(/jitter.*size|size.*jitter/i)) !== undefined) p.jitter = c01(v) * 0.6;
  if ((v = num(/^maxsize$/i, /paintsize/i, /^size$/i)) !== undefined) p.size = v <= 1 ? Math.round(8 + v * 160) : clamp(v, 2, 400);
  if ((v = num(/roundness/i)) !== undefined) p.aspect = clamp(v, 0.05, 1);
  if ((v = num(/^shaperotation$/i, /shapeangle/i)) !== undefined) p.angleV = v <= 1 ? v * 360 : v;
  if (bool(/azimuth/i)) p.angle = 'azimuth';
  if ((v = num(/grainscale|texturescale|grainzoom/i)) !== undefined) p.grainScale = clamp(0.25 + v * 2, 0.1, 4);
  if ((v = num(/graindepth|texturedepth|grainstrength/i)) !== undefined) p.grain = c01(v);
  if ((v = num(/wetedge/i)) !== undefined) p.wet = c01(v);
  if ((v = num(/taperstart|pressuretaper|taperlength/i)) !== undefined) p.taper = Math.round(c01(v) * 60);
  if ((v = num(/^maxopacity$/i, /paintopacity/i)) !== undefined) p.opacity = clamp(v, 0.02, 1);
  if ((v = num(/^flow$/i, /glazedflow/i)) !== undefined) p.flow = clamp(v, 0.02, 1);
  return p;
}

/* ---------- 이미지 → 흑백 질감 ---------- */
async function toMask(bytes, kind) {
  const bmp = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
  const M = kind === 'shape' ? 256 : 512, k = Math.min(1, M / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', {willReadFrequently: true}); ctx.drawImage(bmp, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  let transparent = false; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { transparent = true; break; }
  let lumSum = 0;
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
    out[j] = transparent ? Math.round(px[i + 3] * (lum > 20 ? lum / 255 : 1)) : Math.round(lum); lumSum += out[j];
  }
  let invert = false;
  if (kind === 'shape') { // 가장자리가 밝으면 반전된 모양으로 봄
    let edge = 0, cnt = 0;
    for (let x = 0; x < w; x++) { edge += out[x] + out[(h - 1) * w + x]; cnt += 2; }
    for (let y = 0; y < h; y++) { edge += out[y * w] + out[y * w + w - 1]; cnt += 2; }
    invert = edge / cnt > 128;
  }
  return {data: out, w, h, invert, mean: lumSum / out.length / 255};
}
const invMask = m => ({...m, data: m.data.map(v => 255 - v)});

/* ---------- 파일 하나 가져오기 ---------- */
async function importBrushFile(file) {
  const z = await unzip(await file.arrayBuffer());
  const archives = z.names.filter(n => /(^|\/)Brush\.archive$/i.test(n));
  if (!archives.length) throw new Error('브러시 설정(Brush.archive)을 찾지 못했습니다');
  const out = [];
  for (const a of archives) {
    const dir = a.slice(0, a.length - 'Brush.archive'.length);
    const pick = async re => { const n = z.names.find(x => x.startsWith(dir) && re.test(x.slice(dir.length))); return n ? z.get(n) : null; };
    let flat = {};
    try { flat = flatten(unarchive(bplist(await z.get(a)))); } catch (e) { flat = {_오류: e.message}; }
    const shapeB = await pick(/^Shape\.png$/i), grainB = await pick(/^Grain\.png$/i), thumbB = await pick(/^QuickLook\/Thumbnail\.png$/i);
    const shape = shapeB ? await toMask(shapeB, 'shape') : null, grain = grainB ? await toMask(grainB, 'grain') : null;
    const mapped = mapParams(flat);
    const base = {min: 1, max: 400, size: 30, opacity: 1, flow: 1, spacing: 0.1, hard: 0.8, mode: 'build', streamline: 0.2, sizeP: 0.5, opP: 0.5, tiltSize: 0, tiltOp: 0, angle: 'dir', angleV: 0, aspect: 1, jitter: 0, rotJ: 0, scatter: 0, taper: 0, grain: grain ? 0.6 : 0, grainScale: 1, wet: 0};
    const params = {...base, ...mapped};
    params.name ||= file.name.replace(/\.(brush|brushset|zip)$/i, '') + (archives.length > 1 ? ` ${out.length + 1}` : '');
    params.shapeInv = !!shape?.invert; params.grainInv = false;
    out.push({id: 'imp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), src: file.name, params, defaults: {...params}, shape, grain,
      thumb: thumbB ? new Blob([thumbB], {type: 'image/png'}) : null, keys: flat, missing: [!shape && '모양', !grain && '질감'].filter(Boolean)});
  }
  return out;
}
