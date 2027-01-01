# Rencana Integrasi Fase 1: Manual Sync 3D Table (Next.js → Kotlin Android POS)

Dokumen ini adalah panduan implementasi untuk **Fase 1 (Manual Sync 3D Table)** antara dashboard web **Next.js** (`one-cafe-manager-2-nextjs16`) dan aplikasi tablet kasir **Kotlin Android POS** (`com.bjoey.app`).

---

## 1. Tujuan Fase 1

Menghadirkan sistem **Manual Sync 3D Table** agar tampilan **3D Table** di aplikasi Kotlin POS (`Settings → 3D Table`) dapat menampilkan denah 3D terbaru yang sedang aktif di Next.js (`Floor Plan 2`), **tanpa mengubah skema Room Database maupun alur transaksi meja/order saat ini**.

---

## 2. Alur Kerja End-to-End

1. **Manager memilih desain 3D aktif di Next.js**
   - Melalui `/Dashboard/Floor-Plan-2` (klik **"Samakan ke POS"** / aktifkan desain) atau `/Dashboard/POS` (klik **"Samakan Floor Plan"**).
   - Desain aktif tersimpan di PostgreSQL (`floor_designs.is_active = true`, berisi kolom `scene_html` berupa dokumen HTML + Three.js mandiri).
2. **Kasir/Admin membuka menu 3D Table di Kotlin**
   - Buka `Settings → 3D Table` (`ThreeDTableScreen.kt`).
3. **Kasir menekan tombol manual `"Sync 3D Table"`**
   - Tidak ada auto-sync di background pada fase ini; sinkronisasi dipicu secara manual oleh tombol.
4. **Kotlin mengambil data Floor Plan aktif dari Next.js**
   - Kotlin memanggil `GET {baseUrl}/api/pos/floor-plan/active` dengan header `x-api-key: pos-secret-123`.
5. **Validasi, Cache Lokal, dan Reload WebView**
   - Kotlin memvalidasi response (`active == true` dan `sceneHtml` valid).
   - `sceneHtml` disimpan ke internal storage (`filesDir/floor_plan_3d/active_scene.html`) dan metadata desain disimpan ke `SharedPreferences` via `FloorPlan3DCacheManager`.
   - `WebView` langsung di-reload dengan HTML terbaru.
6. **Persistensi Saat App Ditutup / Terkunci PIN**
   - Ketika aplikasi ditutup, terkunci PIN, atau dibuka ulang, `ThreeDTableScreen` otomatis membaca cache lokal terakhir (`active_scene.html`), bukan kembali ke `assets/3d-table/index.html` (kecuali memang belum pernah sync sama sekali).

---

## 3. Prasyarat & Kontrak API di Sisi Next.js

### Catatan Prasyarat Next.js
Pastikan endpoint `src/app/api/pos/floor-plan/active/route.ts` di project Next.js mengembalikan:
- `design.sceneHtml` (`string | null`)
- `design.hasSceneHtml` (`boolean`)
- `design.createdAt` (ISO string)
- Header HTTP `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`

*(Status: Endpoint `src/app/api/pos/floor-plan/active/route.ts` di project Next.js sudah diperbarui sesuai kontrak di bawah dan siap digunakan untuk testing dari aplikasi Kotlin.)*

### Spesifikasi Request
- **Method & Path**: `GET {baseUrl}/api/pos/floor-plan/active`
- **Headers**:
  - `x-api-key: pos-secret-123`
  - `Accept: application/json`

### Spesifikasi Response

#### Case 1 — `200 OK`, `active: true`, dan `sceneHtml` tersedia
```json
{
  "success": true,
  "active": true,
  "design": {
    "id": 3,
    "version": 3,
    "name": "Layout Utama W-Shape",
    "roomWidth": 18,
    "roomDepth": 14,
    "hasSceneHtml": true,
    "sceneHtml": "<!DOCTYPE html><html lang=\"id\">...</html>",
    "createdAt": "2026-12-30T10:15:00.000Z"
  },
  "tables": [
    {
      "id": 21,
      "tableNumber": 1,
      "code": "M-01",
      "label": "Meja 01",
      "zone": "Main Dining",
      "shape": "square",
      "seats": 4,
      "x": -4.5,
      "z": -3.2,
      "rotationDeg": 0,
      "snapshotLabel": "Floor Design 3, Table 1"
    }
  ]
}
```

#### Case 2 — `200 OK`, `active: false` (belum ada Floor Plan aktif di Next.js)
```json
{
  "success": true,
  "active": false,
  "design": null,
  "tables": []
}
```

#### Case 3 — `200 OK`, `active: true`, namun `sceneHtml: null` (desain lama tanpa HTML 3D full-scene)
```json
{
  "success": true,
  "active": true,
  "design": {
    "id": 1,
    "version": 1,
    "name": "Layout Lama",
    "roomWidth": 14,
    "roomDepth": 10.5,
    "hasSceneHtml": false,
    "sceneHtml": null,
    "createdAt": "2026-12-28T08:00:00.000Z"
  },
  "tables": []
}
```

#### Case 4 — `401 Unauthorized` / `500 Internal Server Error` / Timeout / Offline
```json
{
  "success": false,
  "message": "Unauthorized: Invalid or missing x-api-key"
}
```
Atau `IOException` / `SocketTimeoutException` ketika tunnel/server mati atau URL salah.

---

## 4. Arahan Kerja untuk AI di Project Kotlin (`com.bjoey.app`)

### Batasan Ruang Lingkup (WAJIB DIPATUHI)
- **HANYA kerjakan**: **Sync 3D Table Manual + Cache Lokal + Render WebView**.
- **DILARANG mengubah file berikut** di fase ini:
  - `data/local/AppDatabase.kt`
  - `data/local/migration/DatabaseMigrations.kt`
  - `data/local/entity/DiningTableEntity.kt`
  - `data/local/entity/DiningOrderEntity.kt`
  - `data/local/dao/TableDao.kt`
  - `data/local/dao/OrderDao.kt`
  - `network/ShiftSyncManager.kt`
  - `ui/DashboardScreen.kt`
  - `ui/dashboard/DashboardViewModel.kt`
  - `ui/settings/table/TableListScreen.kt`
- **Alasan teknis**: `sceneHtml` berukuran sekitar 15–100 KB per desain. Menyimpannya sebagai file di internal storage (`filesDir`) + metadata di `SharedPreferences` jauh lebih aman dan ringan daripada menambah migrasi Room DB v7 di fase ini, sekaligus menjaga daftar meja kasir (`dining_tables`) dan alur order tetap stabil.

---

### Detail Perubahan per File

#### 1. `data/ServerConfigManager.kt` (Edit)
- Tambahkan konstanta path endpoint baru di `companion object`:
  ```kotlin
  const val ACTIVE_FLOOR_PLAN_PATH = "/api/pos/floor-plan/active"
  ```
- Perbarui `normalizeBaseUrl(url)` agar juga membersihkan suffix `ACTIVE_FLOOR_PLAN_PATH` (selain `SYNC_SHIFT_PATH` dan `/api`) jika user tidak sengaja menempelkan URL lengkap ke dialog pengaturan server.

#### 2. `data/FloorPlan3DCacheManager.kt` (File Baru)
- Buat class `FloorPlan3DCacheManager(context: Context)` untuk mengelola cache lokal hasil sync.
- **Penyimpanan File HTML**:
  - Lokasi: `File(context.filesDir, "floor_plan_3d/active_scene.html")`.
  - Gunakan **atomic write** (tulis dulu ke `active_scene.html.tmp`, flush, lalu `renameTo` / overwrite `active_scene.html`) agar file tidak korup jika aplikasi terhenti di tengah penulisan.
- **Penyimpanan Metadata (`SharedPreferences("pos_floor_plan_3d_cache", Context.MODE_PRIVATE)`)**:
  - `designId: Int`
  - `version: Int`
  - `name: String`
  - `tableCount: Int`
  - `roomWidth: Double`
  - `roomDepth: Double`
  - `syncedAt: Long` (epoch millis)
  - `tablesJson: String` (simpan raw JSON string dari array `tables` untuk kesiapan Fase 2)
- **Data class & API publik**:
  ```kotlin
  data class CachedFloorPlan3D(
      val designId: Int,
      val version: Int,
      val name: String,
      val tableCount: Int,
      val syncedAt: Long,
      val html: String
  )
  ```
  - `fun loadCachedFloorPlan(): CachedFloorPlan3D?` (kembalikan `null` jika file HTML tidak ada/kosong atau metadata belum valid).
  - `fun saveFloorPlan(designId: Int, version: Int, name: String, tableCount: Int, roomWidth: Double, roomDepth: Double, tablesJson: String, html: String, syncedAt: Long = System.currentTimeMillis()): CachedFloorPlan3D`
  - `fun hasCachedFloorPlan(): Boolean`
  - `fun clearCache()`

#### 3. `network/FloorPlanSyncManager.kt` (File Baru)
- Buat class `FloorPlanSyncManager(private val serverConfigManager: ServerConfigManager, private val cacheManager: FloorPlan3DCacheManager)`.
- Gunakan `OkHttpClient` dengan timeout lebih longgar karena payload `sceneHtml` lebih besar dari heartbeat:
  - `connectTimeout(15, TimeUnit.SECONDS)`
  - `readTimeout(20, TimeUnit.SECONDS)`
- Jalankan di `withContext(Dispatchers.IO)`.
- Ambil `baseUrl = serverConfigManager.getBaseUrl().trimEnd('/')`, panggil `GET $baseUrl${ServerConfigManager.ACTIVE_FLOOR_PLAN_PATH}` dengan header:
  - `x-api-key: pos-secret-123` (konsisten dengan `ShiftSyncManager`)
  - `Accept: application/json`
- Parse JSON dengan `org.json.JSONObject` (tanpa menambah dependency library baru).
- **Validasi ketat sebelum menimpa cache**:
  1. Jika HTTP gagal (`!response.isSuccessful`) atau `json.optBoolean("success", false) == false`, kembalikan `FloorPlanSyncResult(isSuccess = false, ...)` **tanpa menghapus cache lama**.
  2. Cek `json.optBoolean("active", false)` dan `val design = json.optJSONObject("design")`. Jika `false` atau `design == null`, kembalikan error ramah:
     `"Belum ada Floor Plan aktif di server. Aktifkan dulu di dashboard Next.js."` (cache lama tetap dipertahankan).
  3. Ambil `sceneHtml = design.optString("sceneHtml", "")`. Validasi tidak kosong dan minimal mengandung `<html` atau `<!doctype html` serta `<script` (case-insensitive). Jika tidak valid/kosong, kembalikan error:
     `"Floor Plan aktif (v${version}) belum memiliki scene 3D HTML. Gunakan Floor Plan 2 di web."` (cache lama tetap dipertahankan).
  4. Jika valid, simpan via `cacheManager.saveFloorPlan(...)` dan kembalikan `FloorPlanSyncResult(isSuccess = true, summary = ..., cached = ...)`.
- Tangkap semua `Exception` jaringan (timeout, DNS, SSL, koneksi terputus) dan kembalikan pesan error yang informatif **tanpa menghapus cache lama**.

#### 4. `ui/settings/3d-table/ThreeDTableScreen.kt` (Edit)
- Perbarui signature composable:
  ```kotlin
  @Composable
  fun ThreeDTableScreen(
      floorPlanSyncManager: FloorPlanSyncManager,
      floorPlanCacheManager: FloorPlan3DCacheManager,
      baseUrl: String,
      onBackClick: () -> Unit,
      modifier: Modifier = Modifier
  )
  ```
- **Inisialisasi State**:
  - Muat cache awal dari `floorPlanCacheManager.loadCachedFloorPlan()` di `Dispatchers.IO` (via `LaunchedEffect(Unit)`).
  - Fallback ke `context.assets.open("3d-table/index.html")` jika cache belum ada, dengan label status `"Default Lokal (Belum pernah sync)"`.
- **Header Bar**:
  - Kiri: tombol `Kembali` + judul `"3D Table"` + subtitle/badge versi aktif (contoh: `"Floor Design v3 • Layout Utama • 12 Meja • Sync 14:22"` atau `"Default Lokal (Belum Sync)"`).
  - Kanan: tombol manual **"Sync 3D Table"** (dengan ikon `Refresh` atau `CircularProgressIndicator` saat `isSyncing == true`, dan `enabled = !isSyncing`).
- **Banner Status Feedback**:
  - Tampilkan banner hasil sync (hijau saat sukses, merah saat gagal) yang bisa ditutup (`Dismiss`).
  - Saat error jaringan/HTTP, tampilkan juga info `baseUrl` yang dipakai agar mudah cek jika domain tunnel berubah.
- **Pitfall WebView yang WAJIB Diperhatikan**:
  1. **JANGAN** memanggil `loadDataWithBaseURL(...)` hanya di dalam `remember { WebView(context)... }`. Jika ditaruh di `remember`, saat user menekan **"Sync 3D Table"**, HTML baru tidak akan me-reload `WebView`.
  2. Pisahkan pembuatan `WebView` di `remember` dengan pemuatan konten di `LaunchedEffect(renderKey)`:
     - Buat `renderKey` unik yang hanya berubah saat konten berganti, misalnya `"${cached?.designId}_${cached?.syncedAt}"` atau `"default_asset"`.
     - Di dalam `LaunchedEffect(renderKey)`:
       ```kotlin
       webView.loadDataWithBaseURL(
           "https://appassets.androidplatform.net/",
           activeHtml,
           "text/html",
           "utf-8",
           null
       )
       ```
  3. **Pertahankan origin HTTPS** `"https://appassets.androidplatform.net/"` karena `sceneHtml` dari Floor Plan 2 memakai `<script type="importmap">`, CDN Three.js (`https://cdn.jsdelivr.net/npm/three@0.170.0/...`), dan Tailwind CDN (`https://cdn.tailwindcss.com`).
  4. Set `settings.cacheMode = WebSettings.LOAD_DEFAULT` agar aset CDN Three.js ter-cache oleh HTTP cache WebView.
  5. Tambahkan `onConsoleMessage` di `WebChromeClient` yang meneruskan log ke Logcat (`Log.d("ThreeDTableWebView", ...)` / `Log.e(...)`) untuk memudahkan debugging error JS/WebGL.
  6. Jangan memodifikasi atau meng-escape isi string `sceneHtml`; muat apa adanya.

#### 5. `ui/settings/SettingsScreen.kt` (Edit)
- Ubah subtitle card `"3D Table"` dari `"Hello World"` menjadi `"Lihat & sync denah 3D"` (atau tampilkan versi aktif jika dioper dari `MainActivity`).

#### 6. `MainActivity.kt` (Edit)
- Inisialisasi `FloorPlan3DCacheManager(applicationContext)` dan `FloorPlanSyncManager(serverConfigManager, floorPlan3DCacheManager)` di `onCreate` (sejajar dengan `ShiftSyncManager`).
- Oper `floorPlanSyncManager`, `floorPlanCacheManager`, dan `baseUrl` ke `ThreeDTableScreen(...)`.

---

## 5. Checklist Pengujian (Acceptance Criteria)

1. **Kondisi Awal (Belum Pernah Sync)**: Buka `Settings → 3D Table` → `WebView` menampilkan denah default dari `assets/3d-table/index.html` dan header menunjukkan status `"Default Lokal (Belum Sync)"`.
2. **Sync Sukses Pertama Kali**: Aktifkan desain di Next.js Floor Plan 2, tekan **"Sync 3D Table"** di tablet → muncul loading indikator, lalu banner sukses, badge versi berubah ke `Floor Design vX`, dan `WebView` otomatis me-render denah 3D baru.
3. **Ganti Desain Aktif di Next.js → Sync Ulang**: Aktifkan desain versi lain di Next.js (`/Dashboard/Floor-Plan-2` atau `/Dashboard/POS`), tekan **"Sync 3D Table"** lagi → `WebView` langsung berganti ke desain 3D yang baru.
4. **Persistensi Cache**: Keluar ke `Settings`, tekan **"Kunci / Keluar"**, atau tutup paksa aplikasi lalu login PIN lagi dan buka `3D Table` → denah 3D terakhir hasil sync langsung tampil tanpa perlu sync ulang.
5. **Server Offline / URL Salah (Cache Tetap Aman)**: Matikan server Next.js atau ubah Server URL menjadi salah, lalu tekan **"Sync 3D Table"** → muncul banner error merah beserta info URL, namun **tampilan 3D dari cache sebelumnya tetap tampil (tidak hilang / tidak blank)**.
6. **Tidak Ada Desain Aktif di Next.js (`active: false`)**: Tekan **"Sync 3D Table"** → muncul pesan ramah bahwa belum ada floor plan aktif di server, cache lama tetap aman.
7. **Desain Aktif Tanpa `sceneHtml` (`sceneHtml: null`)**: Tekan **"Sync 3D Table"** → muncul pesan bahwa desain aktif belum memiliki scene 3D HTML, cache lama tetap aman.
8. **Logcat Bersih**: Cek Logcat tag `ThreeDTableWebView` saat render scene hasil sync → tidak ada error CORS, `importmap`, atau syntax error JavaScript.

---

## 6. Catatan Tahap Selanjutnya (Fase 2 — Belum Dikerjakan Sekarang)

Setelah Fase 1 (Manual Sync 3D Table) berjalan stabil, pengembangan berikutnya adalah:
- Sinkronisasi array `tables[]` dari response API ke Room `dining_tables` (Room DB v7).
- Menambahkan `floorDesignId`, `floorTableId`, dan `tableLabelSnapshot` pada `DiningOrderEntity` serta mengirimkannya di `ShiftSyncManager` (`/api/pos/sync-shift`) agar histori order antar versi Floor Plan tidak tertimpa.
- Proteksi saat masih ada Open Bill sebelum mengganti daftar meja ke versi Floor Plan baru.
- Integrasi 2-arah `JavascriptInterface` / `postMessage` (`SELECT_TABLE` & `SYNC_TABLE_STATS`) agar kasir bisa langsung tap meja di tampilan 3D untuk membuka/melihat order.
