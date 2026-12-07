# LAPORAN BUILD — SOLSTICE CUP (Best Soccer Game $100)

**Bounty:** Make the best soccer game — `best-soccer-game-20261207-1600`, $100, GRATIS
**Deadline:** 9 Des 2026 00:00 WITA (2026-12-08T16:00:00Z)
**Status:** BUILD SELESAI, diuji lokal. **Belum submit, belum buat repo GitHub, belum bayar apa pun.**
**Entry:** `~/workspace/makefun/best-soccer-game-20261207-1600/entry/`
**Dibangun:** 8 Des 2026 ~00:30–01:00 WITA

---

## 1. Analisis juara 1/2/3 (acuan wajib — INSTRUKSI HARIAN WAJIB)

Sumber: `winner-analysis-top3-20261206.md` (Pola 5 — Game) + `champion-reference-20261207.md` bagian 2.

| Bounty | Juara 1 | Juara 2 | Juara 3 | Pelajaran |
|---|---|---|---|---|
| Arcade | LONGTHROW 898.300 | 879.873 | 873.166 (skor internal tertinggi, kalah karena dossier monokrom) | Judul = sensus sistem; skor internal tinggi tidak menjamin menang |
| Gardening | Jadewater 898.304 | 864.207 | 856.175 (sensus terbesar, komposisi datar) | Sistem harus TERLIHAT berinteraksi dalam satu frame |
| Racing | 882.030 | 870.513 | 863.911 | Footer sensus: "20 CIRCUITS × 2 WAYS = 40 LAYOUTS · 12 CARS · 123 CORNERS…" |
| Survival | 888.877 | 885.188 | 883.636 | Ancaman bernama + jarak ("LONGSHANK 11 m STALKING YOU") |

**Grammar dossier pemenang (diterapkan semua di entry ini):**
1. Angka progresi besar di header → skor + menit pertandingan + babak (mis. `FAL 3 — 0 FOX · 84′ 2ND HALF`).
2. 4–6 panel informasi yang semuanya berisi angka → Match Stats (possession, shots, on target, passes, fouls, corners, saves), Player Card (SPD/SHO/DEF + stamina + gol/assist), Event Feed, Match Leaders/Cup Top Scorers.
3. Satu banner event/ancaman bernama → 5 banner berotasi per menit (`STORM FRONT IN 10′ — WIND GUSTS +18 KM/H`, `LATE DRAMA — 15′ LEFT`, `GOLDEN BOOT RACE — … TIED AT THE TOP`, …).
4. Satu aturan dalam satu baris → `PASS WIDE = SPACE OPENS · SHOOT LOW = BEAT THE KEEPER`.
5. Footer "sensus sistem" → `8 TEAMS × 128 PLAYERS · 4 FORMATIONS · 4 WEATHERS · 3 STADIUMS · 384 SKILL RATINGS · 3 TROPHIES · 3 MEDALS · 2 MODES · 6 SOUNDS`.
6. Warna & kejelasan visual menentukan → 8 warna tim berbeda, rumput bergaris, hujan/badai/salju, confetti, penonton melompat. Bukan monokrom.

**Bar lampaui:** skor > 898.300 (Arcade LONGTHROW) / 898.304 (Gardening Jadewater). Kita belum pernah podium di final mana pun (cek langsung 6 Des: Fried Rice rank 38/2.693) — lihat §6 soal peluang jujur.

---

## 2. Keputusan desain

**Nama:** SOLSTICE CUP — nama orisinal (bukan tiruan game komersial; "Ember" dihindari karena sudah dipakai entry Arcade kita, EMBERFALL).

**Format:** game statis di bawah `game/` (index.html + 8 modul ES, tanpa build step, tanpa library, tanpa network). `main.ts` menyalin `game/` + `screenshots/` ke `/output` dan menulis `dossier.json` via `vendor/makefun-game.ts` dari kit (disalin tanpa perubahan, sha256 cocok dengan `kit.json`).

**Arsitektur (mengikuti pola starter kit + Arcade yang terbukti lolos):**
- `game/src/config.js` — semua angka/data: 8 tim, formasi, cuaca, stadion, trofi, sensus.
- `game/src/random.js` — RNG seeded (mulberry32); seed sama → frame sama.
- `game/src/world.js` — simulasi pertandingan: dribel, oper, tembak, tekel, pelanggaran + kartu kuning/merah, throw-in, corner, goal kick, pergantian pemain, stamina, cuaca, jam 2×45 menit + stoppage, half-time, full-time.
- `game/src/render.js` — Canvas 2D: lapangan bergaris, 2 gawang + jaring, 22 pemain bernomor, bola + jejak, bayangan, penonton, partikel cuaca, confetti, HUD padat, 8 layar.
- `game/src/input.js` — keyboard (WASD/panah, Space shoot, X pass, C sub, P pause, M mute) + mouse (klik rekan = oper, klik gawang lawan = tembak, klik lapangan = lari ke titik, klik semua menu).
- `game/src/audio.js` — 6 suara sintetis WebAudio (whistle, kick, pass, goal, save, click); tanpa file audio.
- `game/src/shots.js` — staging `?shot=cover|select|goal|final&seed=N` dari simulasi nyata (bukan mockup).
- `game/src/main.js` — loop 1/60 dtk, layar title/select/play/paused/half/over/bracket/help, turnamen cup 8 tim, `?demo=1` (AI-vs-AI).

**Gameplay yang benar-benar dimainkan (bukan angka di README):** setiap angka sensus ada di kode dan terlihat di screenshot — 8 tim bisa dipilih, 4 cuaca mengubah gesekan bola/kecepatan pemain/angin, 3 stadion mengubah kapasitas penonton & warna lapangan, formasi mengubah posisi 11 pemain, skill SPD/SHO/DEF mengubah kecepatan/tembakan/tekel, 3 trofi bisa dimenangkan di turnamen.

---

## 3. Sensus sistem lengkap (semua angka terhitung dari kode)

| Sistem | Jumlah | Bukti di kode |
|---|---|---|
| Tim | **8** | `TEAMS` di config.js (Ember Foxes, Harbour Gulls, Mountain Wolves, Solar Falcons, Coral Sharks, Ivory Elephants, Crimson Comets, Azure Dolphins) |
| Pemain | **128** = 8 × 16 (11 starter + 5 cadangan) | 88 starter ditulis eksplisit (nama + posisi + nomor + SPD/SHO/DEF) + 40 cadangan digambar deterministik dari pool nama |
| Formasi | **4** | 4-4-2, 4-3-3, 3-5-2, 5-3-2 — masing-masing 11 slot posisi |
| Cuaca | **4** | Sunny, Rain, Storm, Snow — masing-masing mengubah gesekan bola, kecepatan pemain, error oper, angin + visual |
| Stadion | **3** | Ember Park (18.400), Harbour Lights Arena (32.750), Mountain Bowl (48.120) |
| Skill rating | **384** = 128 × 3 | SPD/SHO/DEF per pemain (60–96) |
| Trofi | **3** | Solstice Cup, Golden Boot, Fair Play Shield (tersimpan di localStorage) |
| Medali | **3** | Gold, Silver, Bronze |
| Mode | **2** | Kick-off (1 laga) + Cup Tournament (QF → SF → Final) |
| Suara | **6** | whistle, kick, pass, goal, save, click — semua sintetis WebAudio |
| Layar | **8** | title, select, play, paused, half-time, full-time, bracket, help |
| Jenis statistik laga | **7** | possession, shots, on target, passes, fouls, corners, saves |
| Jenis event | **9** | goal, assist, foul, yellow card, red card, corner, save, substitution, throw-in/goal kick |
| Durasi laga | **2 × 45 menit + stoppage** | 1 detik nyata = 1 menit laga; laga berakhir (full-time) |
| Pergantian | **3 per tim per laga** | otomatis di half-time + tombol C + auto-sub saat stamina rendah |
| Banner event bernama | **5** | Derby Night (10′), Storm Front (25′), Golden Boot Race (40′), Tired Legs (60′), Late Drama (75′) |

**Contoh laga nyata (seed 7, cover):** FAL 3 — 0 FOX di menit 84′; shots 17 — 11; on target 13 — 5; passes 22 — 14; fouls 1 — 0; corners 4 — 1; saves 9 — 13; pencetak gol tercatat semua (Corona 2, Stellan 1 + assist).

---

## 4. Cara screenshot diambil

- Server lokal: `node serve-game.mjs` (port 8321, hanya melayani `entry/game/`).
- Chrome headless: `/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, 1280×720, via CDP (WebSocket bawaan Node 24) — skrip `take-shots.mjs`.
- Tiap shot: navigasi ke `?shot=<nama>&seed=7`, tunggu `window.__shotReady`, tangkap JPEG kualitas 85.
- **Semua 4 screenshot adalah render asli dari kode game** (simulasi AI-vs-AI dimainkan maju dari seed yang sama — skor, jam, kartu, pencetak gol di gambar semuanya benar-benar terjadi di simulasi itu).

| File | Isi | Dimensi | Ukuran |
|---|---|---|---|
| `1-cover.jpg` (cover) | Laga 84′, FAL 3—0 FOX, semua panel + banner + footer sensus | 1280×720 | 115.289 byte |
| `2-select.jpg` | Pilih tim/stadion/cuaca, kartu pemain, tombol START | 1280×720 | 136.809 byte |
| `3-goal.jpg` | Momen GOAL! Rico Stellan 40′ + confetti | 1280×720 | 117.765 byte |
| `4-final.jpg` | Full-time FAL 3—0 FOX, pencetak gol, MOTM, trofi | 1280×720 | 128.033 byte |

Semua ≤ 256 KiB, sisi panjang 1280, sisi pendek 720 (≥ 480). ✅

---

## 5. Hasil uji lokal

**Simulasi headless (Node, tanpa browser) — `sim-test.mjs`, 5 laga AI-vs-AI + 1 laga user + determinisme:**
- Semua 5 laga mencapai full-time (92–93 menit incl. stoppage), 3–8 gol per laga, semua gol tercatat pencetaknya, MOTM ada, event feed 29–40 entri, pemain tidak pernah keluar lapangan.
- Laga user (steer + shoot + pass + sub) mencapai full-time tanpa error; controlled player ada; subs terpakai.
- Determinisme: seed sama → skor & menit sama persis (2× dijalankan).
- **Semua tes lolos.**

**Tes main nyata via CDP (`test-play.mjs`, 15 checks) — SEMUA LOLOS:**
- Title → klik KICK-OFF → select; klik kartu tim (GUL), klik stadion (Mountain Bowl), klik START MATCH → laga jalan; status mengumumkan "Kick-off".
- Keyboard: Space (shoot), W (gerak), X (pass), C (sub), P (pause → resume) — semua berfungsi.
- Jam berjalan: menit 2,3 → 4,8 dalam 2,5 detik.
- Klik di lapangan tidak crash; demo mode (`?demo=1`) jalan AI-vs-AI 2× (menit 5,9 setelah 3 detik).
- **Tidak ada console error/exception; tidak ada request non-localhost (semua request hanya ke 127.0.0.1:8321).**

**Determinisme main.ts (2×):** `MAKEFUN_OUTPUT_DIR=out1 node main.ts` vs `out2` → `diff -r` kosong, byte-identik. ✅

**Batas (semua lolos):**
- `game/`: 9 file, 111.236 byte (batas 993 file / 48 MiB).
- `index.html`: 884 byte (batas 1 MiB).
- `dossier.json`: 780.053 byte (batas 1,5 MiB), dibuat `buildDossier` tanpa penolakan.
- `/output` total: 1.388.512 byte (batas 64 MiB / 1000 entri).

**Bug yang ditemukan & diperbaiki selama uji:**
1. `shots.js` mengimpor `STEP` dari `world.js` (seharusnya `config.js`) → shot gagal.
2. `BALL_R` dipakai di `render.js` tapi didefinisikan di `world.js` → ReferenceError.
3. Gol tanpa pencetak (oper yang menggelinding masuk gawang) → `doGoal` kini mengkredit shooter → passer → pemain terdekat.
4. Penyelamatan dihitung untuk operan di dekat gawang (SAVES 23—27 per laga, feed banjir) → save hanya untuk tembakan (`lastShooter` ada); saves kini 9—13 per laga, realistis.
5. Jam menimpa skor di top bar → jam dipindah ke baris sendiri di atas skor.
6. Teks feed & footer tabel terpotong di tepi panel → nama dipendekkan ke nama belakang, footer jadi `GOLDEN BOOT RACE`.
7. Klik menu juga memicu confirm (klik kartu tim langsung start) → klik tidak lagi menaikkan `ACTION_CONFIRM`.
8. MOTM selalu kiper → saves dihitung 0,5 gol.

**Catatan jujur — batasan yang diketahui:**
- **Tidak bisa dibuka via `file://`**: Chrome memblokir ES module dari origin `null` (CORS). Ini sama dengan starter kit (yang memakai `serve.ts` + modul ES). Cara main yang benar: sajikan lewat HTTP lokal (`cd game && python3 -m http.server 8080`, seperti di README) atau hosting makefun.gg. Semua referensi di `index.html`/modul adalah file lokal/data: URI — gate `references` lolos.
- **Belum diuji sebagai user 65534 (nobody)** — itu tugas koordinator (simulasi grader). Uji lokal 2× + Chrome sudah dilakukan.
- Suara WebAudio belum terdengar langsung oleh telinga manusia di run ini (tidak ada speaker di VM); kode suara dijalankan tanpa error di Chrome headless (tidak ada exception; AudioContext dibuat saat interaksi pengguna).

---

## 6. Peluang jujur (tidak digelembungkan)

- **Fakta:** 1.750 submit saat cek (8 Des 00:28 WITA); 50 tempat dibayar; bar juara game > 898.300; kita belum pernah podium di final mana pun; juri AI membandingkan pairwise lewat 1 contact sheet + outline source.
- **Yang kuat dari entry ini:** dossier termasuk yang terpadat yang pernah kita bangun — 6 panel berangka + banner bernama + footer sensus + 4 screenshot yang semuanya menampilkan sistem yang benar-benar dimainkan; warna dan hierarki visual sudah diperbaiki dari pelajaran Arcade r3 (monokrom) dan Gardening r3 (komposisi datar).
- **Yang melemahkan:** 1.750 kompetitor berarti banyak entry kuat; skor 3—8 gol per laga membuat laga terasa arcade (bukan simulasi ketat) — juri bisa menilai itu kurang "serius"; dan varians juri pairwise tinggi.
- **Perkiraan jujur (bukan janji):** peluang masuk **top 50 sekitar 5–15%**; peluang **top 3 di bawah 2%**. Entry ini layak dikirim — ia bersaing di papan atas dossier — tapi bukan favorit juara 1.

---

## 7. Daftar file entry + ukuran

```
entry/
  main.ts                    9.851 byte   (hand-in, Node 22 stdlib only)
  README.md                  4.676 byte   (template how_to_submit + 3 badge)
  LICENSE                    1.101 byte   (SPDX: MIT, baris 1)
  REPORT.md                  (file ini)
  .makefun/owner.json           57 byte   {"wallet":"89GQMN3um5umT25c76ym9YU2rkMLTK7Dnr2xgzqpMwXT"}
  vendor/makefun-game.ts    56.282 byte   (dari kit, tanpa perubahan; sha256 dc671875…)
  game/index.html              884 byte
  game/src/config.js        12.143 byte
  game/src/random.js           792 byte
  game/src/audio.js          3.255 byte
  game/src/input.js          3.595 byte
  game/src/world.js         30.921 byte
  game/src/render.js        33.436 byte
  game/src/shots.js          2.934 byte
  game/src/main.js          23.276 byte
  screenshots/1-cover.jpg  115.289 byte   1280×720
  screenshots/2-select.jpg 136.809 byte   1280×720
  screenshots/3-goal.jpg   117.765 byte   1280×720
  screenshots/4-final.jpg  128.033 byte   1280×720
```

**Yang BELUM dilakukan (sesuai tugas — jangan dilakukan di run ini):** submit, buat repo GitHub, bundle transkrip, bayar apa pun.
**Tidak ada blocker.** Entry siap untuk repo + submit oleh koordinator (deadline 9 Des 00:00 WITA).
