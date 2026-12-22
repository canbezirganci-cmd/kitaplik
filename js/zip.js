// EPUB ve yedek için küçük zip okuyucu/yazıcı.
const u8 = b => b instanceof Uint8Array ? b : new Uint8Array(b);
export class Zip {
  constructor(buf) {
    this.b = u8(buf); this.v = new DataView(this.b.buffer, this.b.byteOffset, this.b.byteLength); this.files = new Map();
    const v = this.v, n = this.b.length; let e = n - 22;
    while (e >= 0 && e > n - 65600 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw new Error('Dosya bozuk ya da zip değil');
    let o = v.getUint32(e + 16, true); const cnt = v.getUint16(e + 10, true), td = new TextDecoder();
    for (let i = 0; i < cnt && o + 46 <= n && v.getUint32(o, true) === 0x02014b50; i++) {
      const nl = v.getUint16(o + 28, true), xl = v.getUint16(o + 30, true), cl = v.getUint16(o + 32, true);
      const name = td.decode(this.b.subarray(o + 46, o + 46 + nl));
      this.files.set(name, { m: v.getUint16(o + 10, true), c: v.getUint32(o + 20, true), off: v.getUint32(o + 42, true) });
      o += 46 + nl + xl + cl;
    }
    this.lower = new Map([...this.files.keys()].map(k => [k.toLowerCase(), k]));
  }
  find(name) {
    if (this.files.has(name)) return name;
    let d = name; try { d = decodeURIComponent(name); } catch { /* olduğu gibi */ }
    return this.files.has(d) ? d : this.lower.get(d.toLowerCase());
  }
  async bytes(name) {
    const k = this.find(name), f = k && this.files.get(k);
    if (!f) return null;
    const s = f.off + 30 + this.v.getUint16(f.off + 26, true) + this.v.getUint16(f.off + 28, true);
    const raw = this.b.subarray(s, s + f.c);
    if (f.m === 0) return raw;
    if (f.m !== 8) throw new Error('Desteklenmeyen sıkıştırma');
    return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  async text(name) {
    const b = await this.bytes(name); if (!b) return null;
    let enc = 'utf-8';
    if (b[0] === 0xff && b[1] === 0xfe) enc = 'utf-16le'; else if (b[0] === 0xfe && b[1] === 0xff) enc = 'utf-16be';
    else { const m = /encoding=["']([\w-]+)["']/i.exec(new TextDecoder('latin1').decode(b.subarray(0, 200))); if (m) enc = m[1]; }
    try { return new TextDecoder(enc).decode(b); } catch { return new TextDecoder().decode(b); }
  }
}
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export class ZipWriter {
  parts = []; dir = []; off = 0;
  add(name, data) {
    const n = new TextEncoder().encode(name), b = typeof data === 'string' ? new TextEncoder().encode(data) : u8(data), c = crc(b);
    const mk = (sig, len, central) => {
      const d = new DataView(new ArrayBuffer(len)); let o = 0;
      const w = (v, s) => { s === 4 ? d.setUint32(o, v, true) : d.setUint16(o, v, true); o += s; };
      w(sig, 4); if (central) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(0, 2); w(0x21, 2);
      w(c, 4); w(b.length, 4); w(b.length, 4); w(n.length, 2); w(0, 2);
      if (central) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(this.off, 4); }
      return new Uint8Array(d.buffer);
    };
    this.dir.push(mk(0x02014b50, 46, true), n);
    this.parts.push(mk(0x04034b50, 30, false), n, new Blob([b]));
    this.off += 30 + n.length + b.length; this.n = (this.n || 0) + 1;
  }
  blob(type = 'application/zip') {
    const size = this.dir.reduce((a, x) => a + x.length, 0), d = new DataView(new ArrayBuffer(22));
    d.setUint32(0, 0x06054b50, true); d.setUint16(8, this.n, true); d.setUint16(10, this.n, true);
    d.setUint32(12, size, true); d.setUint32(16, this.off, true);
    return new Blob([...this.parts, ...this.dir, new Uint8Array(d.buffer)], { type });
  }
}
