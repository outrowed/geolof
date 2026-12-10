# Development guide

Panduan singkat untuk menjalankan dan mengembangkan Lost and Found Website di mesin lokal.

## Prasyarat

- Node.js 22 atau lebih baru
- pnpm 12
- Docker (opsional; hanya bila memakai database container)

## Setup pertama kali

```bash
cp .env.example .env   # siapkan konfigurasi lebih dulu
pnpm install            # sekaligus menjalankan prisma generate
```

`.env` dibuat sebelum `pnpm install` karena `postinstall` menjalankan `prisma generate`, yang membaca `DATABASE_URL` dari `.env`. Nilai bawaan dari `.env.example` sudah cukup untuk mulai; sesuaikan bila port atau kredensialnya berbeda.

Lalu pilih salah satu database:

### Database sekali pakai (Prisma dev server)

```bash
pnpm dev:db      # jalankan server; cetak DATABASE_URL-nya
pnpm db:deploy   # terapkan migration
pnpm db:seed
```

Server ini dikelola Prisma dan terpisah sepenuhnya dari database container, jadi database produksi tidak pernah tersentuh. `prisma dev` selalu memakai port `51214`; perintah `-p` diabaikan.

`pnpm dev:db:stop` hanya mematikan server; datanya tetap ada dan dipakai lagi saat dijalankan ulang. Untuk membuang seluruh data dan mulai dari nol:

```bash
pnpm dev:db:reset   # hapus server beserta datanya
pnpm dev:db         # server baru, masih kosong
pnpm db:deploy && pnpm db:seed
```

### Database container (data tersimpan)

```bash
docker compose -f db/compose.yml up -d
pnpm db:migrate
pnpm db:seed
```

Pakai ini bila perlu data yang bertahan setelah restart, misalnya untuk menguji pagination pada data yang banyak.

`pnpm install` menjalankan `prisma generate` secara otomatis lewat `postinstall`.

## Menjalankan saat pengembangan

```bash
pnpm dev
```

Dua proses berjalan bersamaan:

| Proses | Alamat |
| --- | --- |
| API Express | `http://localhost:3100/api/v1` |
| Frontend Vite | `http://localhost:5273` |

Vite mem-proxy `/api/v1` ke API, jadi frontend cukup memanggil path relatif tanpa konfigurasi CORS tambahan.

Port `3100`, `5273`, dan `55432` dipilih karena `3000`, `5173`, dan `5432` sudah dipakai layanan lain di host pengembangan. Ubah lewat `.env` bila perlu.

## Struktur direktori

```text
core/          Express API (config, routes, validation, Prisma repository)
src/           React frontend (halaman, komponen, helper API dan validasi)
preview/       Server preview: menyajikan build statis dan mem-proxy /api/v1
prisma/        Schema, migration, dan seed
tests/         Vitest: tests/api, tests/client, dan tests/mock (fixture kontrak)
db/            docker compose untuk PostgreSQL lokal
docs/          Kontrak REST API dan desain database
```

## Frontend

Frontend adalah aplikasi React yang memanggil API sungguhan; tidak ada lagi penyimpanan lokal.

| Halaman | Route | Sumber data |
| --- | --- | --- |
| Beranda | `/` | Statis |
| Peta | `/map` | OpenStreetMap melalui OpenFreeMap; `GET /reports?hasCoordinates=true` |
| Daftar barang hilang | `/reports` | `GET /reports?type=LOST` dengan pencarian, filter kategori/lokasi, dan pagination |
| Detail laporan | `/report/:id` | `GET /reports/:id` |
| Masuk / akun | `/account` | SSO UI CAS; sesi disimpan di API |
| Buat laporan publik | `/new` | `POST /reports`; memerlukan sesi SSO; pin peta opsional |
| Design system | `/design` | Katalog komponen; hanya di server dev |

Kategori diambil dari `GET /categories`; area lokasi dan detail sublokasi diisi bebas pada formulir. `GET /locations` dipertahankan untuk laporan lama.

`src/lib/api.ts` adalah satu-satunya lapisan yang menyentuh jaringan. Base URL relatif (`/api/v1`), sehingga browser, Vite, dan preview semuanya bekerja tanpa konfigurasi CORS.

Styling memakai CSS Modules (`*.module.css`); `src/styles/tokens.css` mendefinisikan token semantik, dan `src/styles/global.css` memuat reset serta gaya dasar. Lihat [panduan design system](design-system.md).

## Autentikasi

Laporan publik memakai SSO UI (CAS) sebagai satu-satunya identitas. Peta dan direktori tetap publik; buat laporan publik di `/new` setelah masuk. Semua akun SSO UI diterima, bukan hanya Fasilkom. Konfigurasi `AUTH_PUBLIC_ORIGIN` dan `CAS_BASE` dijelaskan di [panduan autentikasi](authentication.md).

Terapkan migration akun dan session sebelum menjalankan API:

```bash
pnpm db:deploy
pnpm db:seed
```

## Perintah berguna

| Perintah | Fungsi |
| --- | --- |
| `pnpm dev` | API dan frontend sekaligus |
| `pnpm check` | Biome + seluruh test |
| `pnpm test` | Vitest sekali jalan |
| `pnpm build` | Typecheck, lalu build API ke `dist/core` dan frontend ke `dist/client` |
| `pnpm start` | Jalankan API hasil build |
| `pnpm preview:serve` | Sajikan `dist/client` dan proxy `/api/v1` ke API |
| `pnpm db:migrate` | Buat dan terapkan migration baru |
| `pnpm db:seed` | Isi database dari `tests/mock/reports.seed.json` |
| `pnpm dev:db` | Jalankan Prisma dev server sekali pakai |
| `pnpm dev:db:stop` | Hentikan Prisma dev server (data tetap ada) |
| `pnpm dev:db:reset` | Hapus Prisma dev server beserta datanya |
| `pnpm dev:db:url` | Tampilkan status dan URL Prisma dev server |
| `pnpm db:studio` | Buka Prisma Studio |

## Menyajikan build statis

Build produksi memisahkan dua hal: berkas statis dan API.

```bash
pnpm build
pnpm start          # API di :3100
pnpm preview:serve  # berkas statis di :8080, /api/v1 diproxy ke :3100
```

`preview/server.ts` menyajikan `dist/client` dan meneruskan `/api/v1` ke `API_TARGET` (default `http://127.0.0.1:3100`), sehingga browser hanya melihat satu origin. Express sendiri tetap API saja dan tidak menyajikan berkas statis, jadi reverse proxy produksi cukup mengarahkan `/` ke berkas statis dan `/api/v1` ke Express.

Aset ber-hash di `dist/client/assets` bersifat immutable; path lain jatuh ke `index.html` supaya route React Router tetap bekerja saat di-refresh.

## Catatan implementasi

- Proyek memakai TypeScript untuk API, frontend, dan test.
- Semua styling frontend memakai CSS Modules (`*.module.css`).
- Validasi request memakai Zod di `core/validation.ts`; aturan yang bergantung pada data (`other` untuk kategori dan lokasi) diperiksa di `core/routes.ts` setelah lookup database.
- Test API berjalan terhadap database sungguhan, bukan mock. Jalankan `pnpm db:deploy` dan `pnpm db:seed` lebih dulu.
- File test berjalan satu per satu (`fileParallelism: false`) karena suite API berbagi satu database; menjalankannya paralel membuat dua proses berebut koneksi yang sama.
- `prisma dev` kompatibel dengan seluruh test suite. Perintah `-p` diabaikan; server selalu memakai port `51214`. `stop` tidak menghapus data; gunakan `dev:db:reset` untuk itu.
- `tests/client` menguji helper dan validasi frontend tanpa jaringan; `tests/api/client-contract.test.ts` memastikan bentuk respons API sesuai yang dibaca frontend.


## Penyimpanan foto laporan

`REPORT_PHOTO_DIR` menunjuk direktori tulis backend. Default: `./data/report-photos`, relatif terhadap direktori kerja API. Folder dibuat saat unggahan pertama. Jangan letakkan foto di `public/`, `dist/`, atau di direktori yang disajikan langsung oleh reverse proxy. API memeriksa visibilitas laporan sebelum mengirim foto.

Container menggunakan `/app/data/report-photos`. Mount volume persisten (mis. `geolof-photos:/app/data/report-photos`) yang dapat ditulis oleh pengguna `node`. Mount ini tetap diperlukan bila root filesystem container read-only. Cadangkan direktori foto bersama database; backup database sendiri hanya menyimpan referensi file.

Jalankan `pnpm db:deploy` sebelum menjalankan versi API ini. Foto baru dan penggantian foto memakai penyimpanan lokal tanpa kredensial eksternal. Referensi eksternal lama dipertahankan untuk kompatibilitas dan tidak disalin otomatis; mengganti foto lama melalui formulir edit akan mengalihkan laporan itu ke penyimpanan lokal.

## Data demo

`pnpm db:seed` selalu mengisi kategori dan lokasi. Sembilan laporan contoh (satu per titik kampus: Fasilkom Gedung Baru, Musholla FMIPA, Indomaret FMIPA, Pusgiwa, Kantin Spirit PNJ, Taman FEB, Kopi Janji Jiwa FISIP, parkiran Gedung Lama Fasilkom, dan Stasiun UI) hanya dibuat saat `NODE_ENV` bukan `production`. Untuk menyertakannya di produksi, set `SEED_DEMO_REPORTS=true`. Seed ulang menghapus lalu membuat ulang baris demo berdasarkan id tetap, sehingga perubahan pada fixture selalu menggantikan data lama.
