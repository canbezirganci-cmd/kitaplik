// node tools/build.mjs — önbellek listesini ve sürümü sw.js içine yazar, rehber.epub üretir.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const { ZipWriter } = await import('../js/zip.js');

// ---- rehber
const page = (t, b) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="tr"><head><title>${t}</title></head><body><h1>${t}</h1>${b}</body></html>`;
const src = readFileSync('tools/rehber.txt', 'utf8').trim().split(/^# /m).filter(Boolean).map(s => { const [t, ...r] = s.split('\n'); return { t: t.trim(), b: r.join('\n').trim().split(/\n\s*\n/).map(p => `<p>${p.trim().replace(/\n/g, ' ').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[(\d)\]/g, '<a epub:type="noteref" href="not.xhtml#n$1"><sup>$1</sup></a>')}</p>`).join('\n') }; });
const z = new ZipWriter();
z.add('mimetype', 'application/epub+zip');
z.add('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="k/kitap.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
src.forEach((s, i) => z.add(`k/b${i}.xhtml`, page(s.t, s.b)));
z.add('k/not.xhtml', page('Dipnotlar', '<aside id="n1"><p>Dipnotlar böyle açılır, okuduğun sayfadan ayrılmazsın.</p></aside>'));
z.add('k/nav.xhtml', page('İçindekiler', `<nav epub:type="toc"><ol>${src.map((s, i) => `<li><a href="b${i}.xhtml">${s.t}</a></li>`).join('')}</ol></nav>`));
z.add('k/kitap.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">kitaplik-rehber</dc:identifier><dc:title>Kısa Rehber</dc:title><dc:creator>Kitaplık</dc:creator><dc:language>tr</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${src.map((_, i) => `<item id="b${i}" href="b${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}<item id="not" href="not.xhtml" media-type="application/xhtml+xml"/></manifest><spine>${src.map((_, i) => `<itemref idref="b${i}"/>`).join('')}<itemref idref="not"/></spine></package>`);
writeFileSync('rehber.epub', Buffer.from(await z.blob().arrayBuffer()));

// ---- çevrimdışı önbellek
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const list = ['index.html', 'manifest.webmanifest', 'rehber.epub', ...['css', 'js', 'fonts', 'icons'].flatMap(walk), 'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs'].filter(f => existsSync(f) && !/LICENSE|acilis-/.test(f)).map(f => f.replaceAll('\\', '/')).sort();
const hash = createHash('sha256'); for (const f of list) hash.update(f).update(readFileSync(f)); hash.update(readFileSync('tools/sw.src.js'));
writeFileSync('sw.js', readFileSync('tools/sw.src.js', 'utf8').replace('__V__', hash.digest('hex').slice(0, 10)).replace('__LIST__', JSON.stringify(['./', ...list])));
console.log(list.length + ' dosya');
