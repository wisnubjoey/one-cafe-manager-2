Halo, Fase 1 (Manual Sync 3D Table: GET /api/pos/floor-plan/active + cache lokal + WebView di Android Kotlin) sudah berhasil berjalan dan lolos build/test.

Sekarang saya ingin melanjutkan ke tahap berikutnya dengan **workflow manual** seperti ini:
1. Daftar meja kasir di Android (`dining_tables`) tetap berjalan normal (TIDAK otomatis ditimpa oleh Floor Plan).
2. Saat ada meja kasir yang sedang **Open Bill (`status = OPEN`)**, kasir masuk ke detail order Open Bill tersebut, lalu secara **MANUAL** membuka pop-up split 3D (kiri: preview 3D `sceneHtml`, kanan: daftar tombol meja 3D dari array `tables[]` hasil sync Fase 1) untuk memilih di meja 3D mana customer duduk.
3. Meja 3D yang sedang dipakai oleh Open Bill lain akan dikunci agar tidak bentrok.
4. Begitu Open Bill tersebut **selesai / Checkout (`PAID`)** atau **Dibatalkan (`CANCELLED`)**, meja 3D tersebut otomatis kosong kembali (tidak terpakai lagi), sementara riwayat order tetap mencatat meja 3D yang pernah dipakai.

Sebelum AI di project Android Kotlin mengeksekusi perubahan database lokal (Room v7) dan HTTP POST (`ShiftSyncManager.kt`), tolong cek kode & schema database Next.js saat ini, lalu jawab dan pastikan kontrak berikut:

1. **Nama Field & Tipe Data di `POST /api/pos/sync-shift` (`orders[]`)**
   - Field apa saja yang harus dikirim di dalam setiap object `orders[]` untuk posisi duduk 3D? Mohon tulis nama persisnya (camelCase/snake_case), tipe datanya (`number | null`, `string | null`), dan mana yang wajib/opsional.
   - Contoh yang perlu dipastikan: apakah `floorDesignId`, `floorTableId`, `floorTableCode`, `floorTableLabel`, atau `tableLabelSnapshot`?
   - Untuk field lama `tableName`, apakah tetap diisi nama meja kasir Android (mis. `"Meja 1"` / `"Take Away"`)?
   - Jika order belum dipilih posisi duduk 3D-nya (atau Take Away), apakah dikirim `null` atau field-nya tidak dikirim?

2. **Kesiapan Backend & Schema PostgreSQL Next.js**
   - Apakah tabel database dan route `POST /api/pos/sync-shift` di Next.js **sudah mendukung** field posisi duduk 3D tersebut, atau perlu kamu update dulu di Next.js sekarang?
   - Jika kasir mengganti meja 3D pada Open Bill yang sama (misal pindah dari meja 3D id `21` ke `22`, atau dilepas jadi `null`) lalu sync ulang, apakah logika upsert by `orderId` di Next.js otomatis memperbarui nilai tersebut (termasuk menimpa jadi `null`)?

3. **Aturan Status Terisi vs Kosong (Saat `OPEN` & Setelah Checkout `PAID`)**
   - Apakah Next.js menentukan meja 3D sedang **terisi** cukup dari `order.status === "OPEN"` (sehingga saat Android mengirim status `PAID` atau `CANCELLED` setelah checkout, Next.js otomatis menganggap meja 3D tersebut kosong lagi)?
   - Apakah tetap cukup menggunakan 1 endpoint `POST /api/pos/sync-shift` yang ada saat ini, atau butuh endpoint baru?

4. **Waktu Pengiriman Data (Trigger Sync)**
   - Saat ini Android mengirim `POST /api/pos/sync-shift` lewat tombol Sync manual / auto-sync 10 detik di Heartbeat Monitor.
   - Apakah Next.js menyarankan Android **langsung trigger sync (`POST /api/pos/sync-shift`)** otomatis setiap kali kasir: (a) memilih/mengubah posisi duduk 3D, dan (b) menyelesaikan Checkout (`PAID`) / Cancel (`CANCELLED`) — atau cukup mengandalkan siklus Heartbeat seperti sekarang?

5. **Validasi Struktur `tables[]` dari `GET /api/pos/floor-plan/active`**
   - Konfirmasi apakah semua item di `tables[]` selalu menyediakan field `id`, `tableNumber`, `code`, `label`, `zone`, `shape`, `seats`, `snapshotLabel` agar aman dipakai sebagai daftar tombol pilihan meja 3D di pop-up Android.

6. **Contoh Payload JSON Final**
   - Tolong sertakan contoh payload JSON lengkap `POST /api/pos/sync-shift` yang diharapkan Next.js berisi:
     - 1 order `OPEN` yang sudah punya posisi duduk 3D,
     - 1 order `OPEN` yang belum punya posisi duduk 3D,
     - 1 order `PAID` (setelah checkout) yang punya riwayat posisi duduk 3D.

Kalau bisa, rangkum jawabannya jadi dokumen panduan implementasi (seperti `3d-floor-plan.md` kemarin) supaya bisa langsung saya berikan ke AI Android Kotlin untuk dieksekusi.