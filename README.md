# Kitaplık

iPhone için kişisel EPUB ve PDF okuyucu. Ana ekrana eklenen bir web uygulamasıdır, internetsiz çalışır.

**Adres:** https://canbezirganci-cmd.github.io/kitaplik/

## Kurulum
1. Adresi iPhone’da Safari ile aç.
2. Paylaş → Ana Ekrana Ekle.
3. Ana ekrandaki simgeden aç, **+** ile kitaplarını seç.

Kitaplar, notlar ve kaldığın yer cihazda (IndexedDB) durur; istersen Ayarlar’dan kişisel bulut yedeği açılır. Bu depoya kitap dosyası koyma, depo herkese açık.

## Geliştirme
Derleme adımı yok, düz HTML/CSS/JS. Bir dosyayı değiştirdikten sonra çevrimdışı önbelleği yenile:

```bash
node tools/build.mjs
```

- `js/epub.js` EPUB okuma, `js/pdf.js` PDF çizimi ve metne çevirme
- `js/liquid.js` sıvı cam sekmeler, sürgüler ve düğmeler, `js/motion.js` açılış ve kapak animasyonları
- `js/pil.js` okuma pili: kalan okuma süresi tahmini. Yüzde Kestirmeler’den (Worker `/pil`) ya da elle gelir
- `js/yil.js` okuma yılı: kitap hedefi ve yıl özeti (ayrı veri tutmaz). Günün alıntısı `library.js` içinde
- Nottan ya da alıntıdan açılan yer “göz atma”dır (`reader.js`, `peek`): kaldığın yer değişmez
- `js/bulut.js` bulut yedeği, `bulut/worker.js` onun Cloudflare tarafı (Worker `kitaplik-yedek`, özel R2 deposu `kitaplik-yedek`; bağlar dosyanın başında yazar). Şifre ve kurulum kodu depoya yazılmaz
- `js/kis.js` kış temalarının motoru (aralık-şubat kendiliğinden açık, Ayarlar’dan seçilir ya da kapanır), `js/tema/` temalar: `kar`, `bugu`, `somine`, `istanbul`, `kuzey`; `ortak.js` alt çubuğun silinen yüzeyi, `havai.js` yılbaşı gösterisi. Yeni tema: `js/tema`ya dosya, `settings.js` içindeki `WINTERS` listesine satır, `app.css`e `.t-…` renkleri
- `js/select.js` kelime seçimi, `js/covers.js` kapak ve bitirme kartı
- `js/paper.js` kâğıt dokusu ve eğim ışığı (telefonda üretilir, resim dosyası yok)
- `js/assistant.js` asistan paneli, `js/ai.js` DeepSeek bağlantısı, `js/bookctx.js` gönderilen kitap parçaları. API anahtarı koda yazılmaz, kullanıcı uygulamada girer ve yalnız cihazda durur
- `js/gallery.js` resim ızgarası, `js/figrefs.js` “Şekil 3.2” bağlantıları, `js/wiki.js` Vikipedi (yalnız istenince, yalnız seçilen kelime gönderilir)
- `js/viewer.js` resim büyütücü ve sabit resim, `js/terms.js` “Bu neydi?” araması
- `js/harita.js` okuma haritası: bölüm bölüm vakit yoğunluğu, altı çizililer, son seanslar; veri kitap kaydında (`hm`, `se`) durur ve yedeğe girer
- `js/seans.js` okuma seansı: süreli odak, 20 dakikada bir göz molası, seans sonunda özet
- `js/pager.js` sayfa geçişleri, `js/views.js` sayfalama
- `js/reader.js` okuma ekranı, `js/library.js` kitaplık, `js/settings.js` tema ve ışık

Üçüncü taraf: [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0), [Literata](https://github.com/googlefonts/literata) (OFL-1.1).
