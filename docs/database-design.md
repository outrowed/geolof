# Database Design

Dokumen ini mendeskripsikan desain database PostgreSQL untuk Lost and Found Website. Desain ini menjadi acuan Prisma schema dan migration pada Checkpoint 3. Visual database akan dibuat terpisah di DrawDB; dokumen ini sengaja berfokus pada schema, constraint, dan relasi.

## Ruang lingkup dan keputusan desain

- Akun memakai SSO UI sebagai identitas utama. Tabel `users`, `external_identities`, dan `sessions` menyimpan akun internal, tautan identitas eksternal, dan sesi yang dapat dicabut.
- Setiap laporan memiliki tepat satu kontak publik yang dipilih pelapor. Aplikasi tidak menyimpan metode kontak tambahan yang tidak dipilih untuk ditampilkan.
- Status laporan memakai enum `report_status` (`ACTIVE`, `COMPLETED`, `RETRACTED`). Alasan penarikan privat disimpan hanya untuk ditampilkan pada endpoint manage terautentikasi.
- Setiap laporan dapat memiliki nol atau satu foto. Foto baru disimpan di filesystem backend; PostgreSQL hanya menyimpan referensinya.
- Kategori disimpan sebagai tabel referensi. Area lokasi disimpan sebagai teks bebas pada `reports.location_area` (misalnya gedung, fakultas, atau jalan); detail ruangan/sublokasi opsional disimpan di `reports.location_detail`. Tabel `locations` dipertahankan untuk laporan lama dan filter legacy.
- Nama tabel menggunakan bentuk jamak `snake_case`; nama kolom juga memakai `snake_case`. Prisma dapat memetakan nama model dan field `camelCase` memakai `@@map` dan `@map`.
- Primary key memakai UUID. Prisma akan menghasilkan UUID melalui `@default(uuid())`; di PostgreSQL kolomnya menggunakan tipe `uuid`.
- Semua waktu menggunakan `timestamp with time zone` (`timestamptz`) dan disimpan dalam UTC.

## Entity relationship summary

- Satu `category` dapat dipakai oleh banyak `reports`; setiap `report` wajib mempunyai satu kategori.
- Laporan baru menggunakan `location_area` sebagai deskripsi area. Relasi `location_id` bersifat opsional dan hanya dipertahankan untuk laporan lama; laporan baru tidak wajib memilih baris `locations`.
- Satu `user` dapat memiliki banyak `reports`, tetapi laporan lama boleh tidak memiliki pemilik. Laporan baru yang dibuat melalui API mengambil `owner_id` dari sesi, bukan dari body request.
- `latitude` dan `longitude` adalah pasangan opsional pada `reports`. Keduanya harus `NULL` atau sama-sama terisi dalam rentang yang valid; tidak ada tabel laporan terpisah untuk laporan peta.
- Satu `report` wajib memiliki tepat satu `report_contact`. Constraint unik pada `report_contacts.report_id` memastikan satu laporan tidak bisa memiliki lebih dari satu kontak publik.
- Foto bukan entity terpisah karena kebutuhan hanya mengizinkan satu foto opsional per laporan. Kunci file lokal atau referensi eksternal lama disimpan langsung pada `reports`.

## Enum PostgreSQL

Enum membuat nilai penting konsisten dan mudah dimapping ke Prisma.

| Enum | Nilai | Digunakan oleh |
| --- | --- | --- |
| `report_type` | `LOST`, `FOUND` | `reports.report_type` |
| `report_status` | `ACTIVE`, `COMPLETED`, `RETRACTED` | Siklus hidup laporan |
| `contact_method` | `EMAIL`, `PHONE`, `WHATSAPP` | `report_contacts.method` |

`LOST` berarti pemilik sedang mencari barangnya; `FOUND` berarti seseorang melaporkan barang yang telah ditemukan.

## Tabel `categories`

Menyimpan pilihan kategori untuk form dan filter laporan. Kategori `other` dipakai bila barang tidak cocok dengan pilihan yang tersedia; nama kategori spesifiknya kemudian disimpan di `reports.category_other`.

| Kolom | Tipe PostgreSQL | Null | Constraint / default | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | Tidak | Primary key; Prisma `uuid()` | ID kategori. |
| `slug` | `varchar(50)` | Tidak | Unique | Identifier stabil untuk query API, misalnya `electronics` atau `other`. |
| `name` | `varchar(100)` | Tidak | Unique | Nama kategori yang ditampilkan, misalnya `Elektronik`. |
| `created_at` | `timestamptz` | Tidak | Default `now()` | Waktu kategori dibuat. |
| `updated_at` | `timestamptz` | Tidak | Diperbarui Prisma dengan `@updatedAt` | Waktu kategori terakhir diubah. |

Contoh data awal: `electronics`, `id-card`, `keys`, `bottle`, `bag`, `clothing`, `stationery`, dan `other`.

## Tabel `locations`

Menyimpan lokasi umum yang dapat dipilih pada form dan filter, termasuk satu baris ber-slug `other` untuk lokasi di luar daftar. Tabel ini hanya berisi lokasi yang dikelola aplikasi; nilai kustom dari pengguna tidak membuat baris baru. Rincian seperti nomor ruangan tidak dibuat menjadi tabel terpisah karena dapat beragam dan bersifat opsional; rincian itu disimpan di `reports.location_detail`. Jika lokasi ber-slug `other` dipilih, `location_detail` menyimpan nama lokasi kustom.

| Kolom | Tipe PostgreSQL | Null | Constraint / default | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | Tidak | Primary key; Prisma `uuid()` | ID lokasi. |
| `slug` | `varchar(80)` | Tidak | Unique | Identifier stabil untuk query API, misalnya `fasilkom-a-building`. |
| `name` | `varchar(150)` | Tidak | Unique | Nama lokasi yang ditampilkan. |
| `created_at` | `timestamptz` | Tidak | Default `now()` | Waktu lokasi dibuat. |
| `updated_at` | `timestamptz` | Tidak | Diperbarui Prisma dengan `@updatedAt` | Waktu lokasi terakhir diubah. |

Contoh data awal: `fasilkom-a-building`, `fasilkom-b-building`, `fasilkom-library`, `fasilkom-canteen`, `fasilkom-parking`, dan `other`. Baris `other` memiliki nama tampilan `Lokasi lainnya`.

## Tabel `reports`

Tabel utama untuk laporan barang hilang atau ditemukan. Tabel ini tidak menyimpan semua informasi kontak secara langsung agar kontak publik memiliki batas yang jelas melalui relasi ke `report_contacts`.

| Kolom | Tipe PostgreSQL | Null | Constraint / default | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | Tidak | Primary key; Prisma `uuid()` | ID laporan yang dipakai di URL API. |
| `location_area` | `varchar(200)` | Ya untuk data legacy; wajib untuk laporan baru | - | Deskripsi area bebas, misalnya `Gedung A Fasilkom UI`, `Fakultas Teknik`, atau `Jalan Akses UI`. |
| `owner_id` | `uuid` | Ya | Foreign key ke `users.id`; `ON DELETE RESTRICT` | Akun yang membuat laporan. `NULL` untuk laporan lama atau seed. |
| `report_type` | `report_type` | Tidak | - | Jenis laporan: `LOST` atau `FOUND`. |
| `status` | `report_status` | Tidak | Default `ACTIVE` | Hanya status aktif/selesai muncul di direktori; status ditarik tersembunyi dari publik. |
| `retraction_reason` | `varchar(500)` | Ya | - | Alasan privat yang hanya dikirim kepada pemilik melalui endpoint `/manage`. |
| `item_name` | `varchar(100)` | Tidak | - | Nama singkat barang untuk daftar dan pencarian. |
| `category_id` | `uuid` | Tidak | Foreign key ke `categories.id` | Kategori laporan. |
| `category_other` | `varchar(100)` | Ya | - | Nama kategori buatan pelapor jika kategori ber-slug `other`; selain itu `NULL`. |
| `description` | `text` | Tidak | - | Ciri, keadaan, atau konteks barang. |
| `location_id` | `uuid` | Ya | Foreign key legacy ke `locations.id` | Dipertahankan untuk laporan lama; laporan baru memakai `location_area`. |
| `location_detail` | `varchar(200)` | Ya | - | Detail ruangan/sublokasi opsional, misalnya `Ruang A206`, `Kantin lantai 1`, `taman`, atau `dekat lift`. |
| `latitude` | `double precision` | Ya | -90 sampai 90 jika terisi | Lintang titik laporan pada peta. Harus berpasangan dengan `longitude`. |
| `longitude` | `double precision` | Ya | -180 sampai 180 jika terisi | Bujur titik laporan pada peta. Harus berpasangan dengan `latitude`. |
| `occurred_at` | `timestamptz` | Ya | - | Perkiraan waktu barang hilang atau ditemukan. |
| `image_key` | `varchar(41)` | Ya | Unique | Nama file lokal (UUID dan ekstensi tervalidasi). |
| `image_url` | `text` | Ya | - | URL eksternal untuk foto lama; `NULL` untuk foto lokal. |
| `image_public_id` | `varchar(255)` | Ya | Unique | ID aset eksternal lama; tidak dikirim ke API publik. |
| `created_at` | `timestamptz` | Tidak | Default `now()` | Waktu laporan dibuat. |
| `updated_at` | `timestamptz` | Tidak | Diperbarui Prisma dengan `@updatedAt` | Waktu laporan terakhir diubah. |

Validasi aplikasi sebelum insert atau update:

- `item_name` harus 3 sampai 100 karakter setelah trim.
- `description` harus 10 sampai 2.000 karakter.
- `category_other` harus diisi 3 sampai 100 karakter jika kategori ber-slug `other`, dan harus `NULL` untuk kategori lain.
- `location_area` wajib 3 sampai 200 karakter setelah trim untuk laporan baru.
- `location_detail`, jika diisi, maksimal 200 karakter. Field ini tidak wajib dan hanya menjelaskan sublokasi di dalam area.
- `latitude` dan `longitude` harus dikirim bersama atau sama-sama `NULL`. Latitude berada pada rentang -90 sampai 90 dan longitude -180 sampai 180.
- `occurred_at`, jika diisi, tidak boleh lebih baru daripada waktu request.
- `image_key` tidak dapat digunakan bersama referensi eksternal. Untuk foto eksternal lama, `image_url` dan `image_public_id` tetap harus kosong atau terisi bersama.

Service Express harus memuat lokasi yang dipilih dan memvalidasi aturan `other` sebelum membuat laporan. Aturan ini tidak dapat dibuat sebagai `CHECK` constraint biasa karena bergantung pada `locations.slug`; gunakan trigger PostgreSQL hanya jika validasi database-level diperlukan di masa depan. Pasangan `image_url` dan `image_public_id` sebaiknya ditambahkan sebagai `CHECK` constraint SQL pada migration Prisma:

```sql
ALTER TABLE reports
  ADD CONSTRAINT reports_image_reference_check CHECK (
    (image_url IS NULL AND image_public_id IS NULL)
    OR (image_url IS NOT NULL AND image_public_id IS NOT NULL)
  );

ALTER TABLE reports
  ADD CONSTRAINT reports_coordinates_pair_check CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (
      latitude BETWEEN -90 AND 90
      AND longitude BETWEEN -180 AND 180
    )
  );
```

## Tabel `report_contacts`

Menyimpan tepat satu metode kontak yang secara eksplisit dipilih pelapor untuk ditampilkan pada detail laporan. Pemisahan ini memudahkan backend memilih hanya data yang memang boleh dipublikasikan.

| Kolom | Tipe PostgreSQL | Null | Constraint / default | Keterangan |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | Tidak | Primary key; Prisma `uuid()` | ID kontak. |
| `report_id` | `uuid` | Tidak | Unique; foreign key ke `reports.id` | Menghubungkan kontak ke satu laporan. |
| `method` | `contact_method` | Tidak | - | `EMAIL`, `PHONE`, atau `WHATSAPP`. |
| `value` | `varchar(255)` | Tidak | - | Nilai kontak yang akan diekspos API sebagai `publicContact.value`. |
| `created_at` | `timestamptz` | Tidak | Default `now()` | Waktu kontak dibuat. |
| `updated_at` | `timestamptz` | Tidak | Diperbarui Prisma dengan `@updatedAt` | Waktu kontak terakhir diubah. |

Validasi aplikasi untuk `value` bergantung pada `method`:

- `EMAIL` harus berupa alamat email yang valid.
- `PHONE` dan `WHATSAPP` harus merupakan nomor telepon internasional yang dinormalisasi ke format E.164, misalnya `+6281234567890`.

## Tabel `users`, `external_identities`, dan `sessions`

Autentikasi SSO UI menyimpan identitas eksternal secara terpisah dari akun internal. `reports.owner_id` mengarah ke `users.id`, bukan ke username SSO.

| Tabel | Kolom penting | Keterangan |
| --- | --- | --- |
| `users` | `id`, `display_name`, `disabled_at`, `created_at` | Akun Geolof internal. `disabled_at` mencabut akses tanpa mengubah identitas SSO. |
| `external_identities` | `provider`, `subject`, `user_id` | Primary key gabungan `(provider, subject)`; saat ini provider `ui-cas2` dan subject berasal dari `cas:user`. |
| `sessions` | `token_hash`, `user_id`, `expires_at` | Menyimpan SHA-256 dari token sesi acak, bukan token mentah. Sesi dapat dicabut dengan menghapus baris. |

`external_identities.user_id` dan `sessions.user_id` memakai `ON DELETE CASCADE`. `reports.owner_id` memakai `ON DELETE RESTRICT` agar laporan tidak kehilangan pemilik secara diam-diam.

## Foreign key dan kebijakan penghapusan

| Child table dan kolom | Parent table | Aturan | Alasan |
| --- | --- | --- | --- |
| `reports.category_id` | `categories.id` | `ON DELETE RESTRICT` | Kategori yang masih dipakai tidak boleh terhapus. |
| `reports.location_id` | `locations.id` | `ON DELETE RESTRICT` | Lokasi legacy yang masih dipakai tidak boleh terhapus. |
| `reports.owner_id` | `users.id` | `ON DELETE RESTRICT` | Akun yang memiliki laporan tidak boleh terhapus selama laporan masih ada. |
| `report_contacts.report_id` | `reports.id` | `ON DELETE CASCADE` | Kontak tidak boleh tetap ada setelah laporan yang memilikinya dihapus pada proses administratif masa depan. |

Tidak ada endpoint publik untuk menghapus laporan. Kebijakan di atas hanya melindungi integritas referensial jika maintenance administratif ditambahkan kelak.

## Index dan kebutuhan query

Index primary key dan unique untuk `slug`, `name`, serta `report_contacts.report_id` dibuat otomatis oleh primary key atau unique constraint. Tambahkan index berikut pada `reports`:

| Index | Kolom | Mendukung |
| --- | --- | --- |
| `reports_created_at_idx` | `created_at DESC` | Urutan daftar laporan terbaru. |
| `reports_type_created_at_idx` | `report_type, created_at DESC` | Filter `type` lalu urut terbaru. |
| `reports_category_created_at_idx` | `category_id, created_at DESC` | Filter kategori lalu urut terbaru. |
| `reports_location_created_at_idx` | `location_id, created_at DESC` | Filter legacy berdasarkan relasi lokasi lama. |
| `reports_coordinates_idx` | `latitude, longitude` | Filter laporan yang memiliki titik peta (`hasCoordinates=true`). |

Pada ukuran data kecil, pencarian `item_name ILIKE '%query%'` dapat berjalan tanpa index khusus. Jika data atau traffic meningkat, aktifkan extension PostgreSQL `pg_trgm` dan buat GIN index berikut melalui migration SQL:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX reports_item_name_trgm_idx
  ON reports USING gin (item_name gin_trgm_ops);
```

Index trigram adalah optimasi opsional, bukan prasyarat Checkpoint 3.

## Rencana mapping Prisma

Berikut gambaran schema Prisma yang konsisten dengan desain ini. Ini adalah rencana untuk Checkpoint 1, bukan migration yang harus langsung dibuat sekarang.

```prisma
enum ReportType {
  LOST
  FOUND
}

enum ContactMethod {
  EMAIL
  PHONE
  WHATSAPP
}

model Category {
  id        String   @id @default(uuid()) @db.Uuid
  slug      String   @unique @db.VarChar(50)
  name      String   @unique @db.VarChar(100)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)
  reports   Report[]

  @@map("categories")
}

model Location {
  id        String   @id @default(uuid()) @db.Uuid
  slug      String   @unique @db.VarChar(80)
  name      String   @unique @db.VarChar(150)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)
  reports   Report[]

  @@map("locations")
}

model Report {
  id            String         @id @default(uuid()) @db.Uuid
  ownerId       String?        @map("owner_id") @db.Uuid
  latitude      Float?         @db.DoublePrecision
  longitude     Float?         @db.DoublePrecision
  reportType    ReportType     @map("report_type")
  itemName      String         @map("item_name") @db.VarChar(100)
  categoryId    String         @map("category_id") @db.Uuid
  categoryOther String?        @map("category_other") @db.VarChar(100)
  description   String
  locationArea   String?        @map("location_area") @db.VarChar(200)
  locationId     String?        @map("location_id") @db.Uuid
  locationDetail String?        @map("location_detail") @db.VarChar(200)
  occurredAt    DateTime?      @map("occurred_at") @db.Timestamptz(6)
  imageUrl      String?        @map("image_url")
  imagePublicId String?        @unique @map("image_public_id") @db.VarChar(255)
  imageKey      String?        @unique @map("image_key") @db.VarChar(41)
  createdAt     DateTime       @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt     DateTime       @updatedAt @map("updated_at") @db.Timestamptz(6)
  category      Category       @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  location      Location?      @relation(fields: [locationId], references: [id], onDelete: Restrict)
  contact       ReportContact?
  owner         User?          @relation(fields: [ownerId], references: [id], onDelete: Restrict)

  @@index([ownerId], map: "reports_owner_id_idx")
  @@index([latitude, longitude], map: "reports_coordinates_idx")
  @@index([createdAt(sort: Desc)], map: "reports_created_at_idx")
  @@index([reportType, createdAt(sort: Desc)], map: "reports_type_created_at_idx")
  @@index([categoryId, createdAt(sort: Desc)], map: "reports_category_created_at_idx")
  @@index([locationId, createdAt(sort: Desc)], map: "reports_location_created_at_idx")
  @@map("reports")
}

model ReportContact {
  id        String        @id @default(uuid()) @db.Uuid
  reportId  String        @unique @map("report_id") @db.Uuid
  method    ContactMethod
  value     String        @db.VarChar(255)
  createdAt DateTime      @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime      @updatedAt @map("updated_at") @db.Timestamptz(6)
  report    Report        @relation(fields: [reportId], references: [id], onDelete: Cascade)

  @@map("report_contacts")
}

model User {
  id          String             @id @default(uuid()) @db.Uuid
  displayName String?            @map("display_name") @db.VarChar(160)
  disabledAt  DateTime?          @map("disabled_at") @db.Timestamptz(6)
  createdAt   DateTime           @default(now()) @map("created_at") @db.Timestamptz(6)
  identities  ExternalIdentity[]
  sessions    Session[]
  reports     Report[]

  @@map("users")
}

model ExternalIdentity {
  provider String @db.VarChar(32)
  subject  String @db.VarChar(255)
  userId   String @map("user_id") @db.Uuid
  user     User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([provider, subject])
  @@index([userId])
  @@map("external_identities")
}

model Session {
  tokenHash String   @id @map("token_hash") @db.Char(64)
  userId    String   @map("user_id") @db.Uuid
  expiresAt DateTime @map("expires_at") @db.Timestamptz(6)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@map("sessions")
}
```

Prisma relation `contact` ditulis opsional pada `Report` karena database tidak dapat menjamin bahwa parent dan child dibuat pada urutan yang sama hanya dari foreign key. Service `POST /reports` harus membuat `Report` dan `ReportContact` bersama-sama dalam satu nested write atau `$transaction`; dengan itu setiap laporan yang berhasil dibuat selalu memiliki satu kontak.

## Pemetaan ke REST API

| REST API | Sumber database | Catatan |
| --- | --- | --- |
| `category.id`, `category.slug`, `category.name` | `categories` | Dipilih melalui relasi `reports.category_id`. |
| `location.id`, `location.slug`, `location.name` | `locations` | Selalu berasal dari relasi `reports.location_id`, termasuk lokasi ber-slug `other`. |
| `locationArea` | `reports.location_area` | Deskripsi area bebas untuk laporan baru. |
| `locationDetail` | `reports.location_detail` | Detail ruangan/sublokasi opsional. |
| `latitude`, `longitude` | `reports.latitude`, `reports.longitude` | `null` jika laporan tidak memiliki titik peta; keduanya selalu terisi bersama. |
| `categoryOther` | `reports.category_other` | Bernilai `null` kecuali kategori `other`. |
| `imageUrl` | `reports.image_url` | Bernilai `null` jika foto tidak diunggah. |
| `publicContact.method` | `report_contacts.method` | Satu-satunya metode kontak yang tersedia untuk publik. |
| `publicContact.value` | `report_contacts.value` | Satu-satunya nilai kontak yang tersedia untuk publik. |
| `createdAt` | `reports.created_at` | Dipakai sebagai urutan default daftar laporan. |

Query detail API harus menggunakan `include` Prisma untuk `category`, `location`, dan `contact`, lalu membentuk objek respons eksplisit. Jangan mengembalikan seluruh hasil Prisma mentah karena metadata penyimpanan foto bersifat internal dan struktur respons harus tetap sesuai dengan [REST API contract](./rest-api.md).
