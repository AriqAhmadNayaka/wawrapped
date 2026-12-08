# WhatsApp Wrapped — "Dua tahun, satu grup"

Website ala Spotify Wrapped untuk export chat grup WhatsApp
**penyepong asli tedi ❤️ wowok** (26 Nov 2024 – 8 Des 2026).

Live: <https://ariqahmadnayaka.github.io/wawrapped/>

## Cara buka

- Online: `https://ariqahmadnayaka.github.io/wawrapped/`
- Lokal: double-click `index.html`, atau `node tools/serve.js 4173` lalu buka <http://localhost:4173>
- Laragon: `http://localhost/Wrapped%20Group%20WA/`

Navigasi: scroll / swipe, klik titik di kanan, atau pakai `↑ ↓ ← →`.

## Isi

13 slide:

| # | Slide | Isi |
|---|-------|-----|
| 1 | Cover | nama grup, rentang waktu, total pesan |
| 2 | Hitungan | 39.130 pesan, 172.216 kata, 5.522 media |
| 3 | Grafik | aktivitas 26 bulan (Juli–Agustus selalu mati) |
| 4 | Peringkat | siapa paling banyak ngobrol |
| 5 | Jam | jam 19.00 paling ramai, 699 pesan lewat tengah malam |
| 6 | Rekor harian | 433 pesan di Jumat, 13 Maret 2026 |
| 7 | Streak | 139 hari berturut-turut, lalu hilang 6,7 hari |
| 8 | Bahasa | emoji teratas + word cloud ("ji" 1.113×) |
| 9 | Kata andalan | satu kata khas per orang |
| 10 | Duo | Azhfar × Pauzi, 3.717 balasan |
| 11 | Pesan terpanjang | 47.030 karakter transkrip kelas dari Fedro |
| 12 | Kamu | statistik Ariq |
| 13 | Penutup | riwayat 4 nama grup |

## Struktur

```
index.html          halaman (static, tanpa build step)
styles.css          styling (palet WhatsApp dark + Bricolage Grotesque)
app.js              render chart, count-up, navigasi
data.js             data hasil analisis (satu-satunya data yang dipakai halaman)
doodle.svg          wallpaper doodle
fonts/              font lokal, jadi tetap rapi saat offline
tools/analyze.js    parser export WA -> data.js
tools/serve.js      static server buat preview lokal
raw/                export WhatsApp asli (gitignored, TIDAK ikut ke GitHub)
```

## Regenerate data

Export chat-nya lagi dari WhatsApp, taruh sebagai `raw/chat.txt`, lalu:

```bash
node tools/analyze.js
```

`analyze.js` menangani format export Indonesia (`dd/mm/yy hh.mm - Nama: pesan`),
pesan multi-baris, media, pesan dihapus, mention, dan pesan yang diedit.
Hasilnya menimpa `data.js` (dan `data.json` untuk inspeksi, gitignored).

## Deploy

Static site, tanpa build. GitHub Pages: **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)`**.
Setiap `git push` ke `main` langsung ter-publish ke
<https://ariqahmadnayaka.github.io/wawrapped/>.
