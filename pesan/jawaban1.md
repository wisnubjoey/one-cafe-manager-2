# Jawaban & Panduan Implementasi Fase 2: Assign Posisi Duduk 3D Manual pada Open Bill (`Kotlin POS` → `Next.js`)

Dokumen ini adalah jawaban lengkap atas pertanyaan di `pesan1.md` sekaligus panduan implementasi **Fase 2** untuk AI di project **Android Kotlin (`com.bjoey.app`)**.

---

## Ringkasan Jawaban Pertanyaan (`pesan1.md`)

### 1. Nama Field & Tipe Data di `POST /api/pos/sync-shift` (`orders[]`)

Gunakan **camelCase** pada setiap object di dalam array `orders[]` agar persis dengan skema Drizzle/PostgreSQL (`pos_order_history`):

| Field | Tipe JSON | Tipe Kotlin | Wajib / Opsional | Keterangan |
|---|---|---|---|---|
| `tableName` | `string` | `String` | **Wajib** (lama) | **Tetap diisi nama meja kasir Android** (`dining_orders.tableName`), mis. `"Meja 01"`, `"Meja 1"`, atau `"Take Away"`. Jangan ditimpa dengan nama meja 3D. |
| `floorDesignId` | `number \| null` | `Int?` | **Opsional / Nullable** | Isi dengan `design.id` hasil sync Fase 1 saat meja 3D dipilih. Kirim `null` jika belum dipilih / dilepas / Take Away. |
| `floorTableId` | `number \| null` | `Int?` | **Opsional / Nullable** | Isi dengan `tables[i].id` hasil sync Fase 1. Kirim `null` jika belum dipilih / dilepas / Take Away. |
| `tableLabelSnapshot` | `string \| null` | `String?` | **Opsional / Nullable** | Isi dengan `tables[i].snapshotLabel` hasil sync Fase 1 (contoh: `"Floor Design 3, Table 1"`). Kirim `null` jika belum dipilih / dilepas / Take Away. |

- **Apakah perlu mengirim `floorTableCode` atau `floorTableLabel`?**
  **Tidak perlu** dikirim di payload HTTP. Backend Next.js sudah memiliki relasi `floor_tables` (`code`, `label`, `tableNumber`) lewat `floorTableId`, serta teks snapshot permanen di `tableLabelSnapshot`. *(Di Room lokal Android sendiri boleh menyimpan field tambahan untuk keperluan UI, atau cukup lookup dari cache `tablesJson` Fase 1).*
- **ATURAN PENTING `org.json.JSONObject` di Android saat nilai `null`**:
  Saat belum ada meja 3D yang dipilih (atau Take Away), **tetap kirim key-nya dengan nilai `null` eksplisit**, JANGAN hilangkan key-nya.
  Di Android `org.json.JSONObject`, memanggil `put("floorTableId", null)` akan **menghapus key** dari JSON! Wajib gunakan `JSONObject.NULL`:
  ```kotlin
  put("floorDesignId", row.order.floorDesignId ?: JSONObject.NULL)
  put("floorTableId", row.order.floorTableId ?: JSONObject.NULL)
  put("tableLabelSnapshot", row.order.tableLabelSnapshot ?: JSONObject.NULL)
  ```
  Dengan mengirim `null` eksplisit, backend Next.js tahu persis bahwa order tersebut **memang belum memilih / baru melepas meja 3D** (bukan order dari aplikasi versi lama yang perlu dicocokkan otomatis lewat teks `tableName`).

---

### 2. Kesiapan Backend & Schema PostgreSQL Next.js

- **Schema PostgreSQL (`pos_order_history`)**: **Sudah siap 100%**. Kolom `floor_design_id`, `floor_table_id`, dan `table_label_snapshot` sudah ada di database Next.js (tidak perlu migrasi DB baru di Next.js).
- **Route `POST /api/pos/sync-shift` & helper dashboard POS**: **Sudah diperbarui di Next.js dan siap untuk integration test**:
  1. `sync-shift` sekarang membaca `floorDesignId`, `floorTableId`, dan `tableLabelSnapshot` dari payload Android.
  2. Jika Android mengirim `"floorTableId": null` secara eksplisit (order `OPEN` belum pilih meja 3D atau baru dilepas), Next.js **tidak lagi** auto-match lewat `tableName` — nilai di database dan dashboard POS tetap kosong (`null`).
  3. Re-sync 200 order terakhir tidak menimpa histori versi floor plan order lama.
- **Perilaku Upsert `by orderId` (Target Setelah Update Next.js)**:
  - Saat kasir memindahkan Open Bill yang sama dari meja 3D id `21` ke `22`, atau melepas pilihan menjadi `null`, lalu mengirim ulang via `POST /api/pos/sync-shift`, logika `onConflictDoUpdate` berdasarkan `orderId` di Next.js **otomatis menimpa** `floorDesignId`, `floorTableId`, dan `tableLabelSnapshot` dengan nilai terbaru dari Android (termasuk menimpa balik menjadi `null`).

---

### 3. Aturan Status Terisi vs Kosong (`OPEN` vs `PAID` / `CANCELLED`)

- **Ya, cukup mengandalkan `status` order pada 1 endpoint `POST /api/pos/sync-shift` yang sama** — **tidak perlu endpoint baru**.
- Aturan di Next.js (`/Dashboard/POS`):
  - **Terisi (`occupied`)**: jika ada order pada `floorTableId` tersebut dengan `status = "OPEN"` (atau `"WAITING_VERIFICATION"`).
  - **Kosong (`available`)**: begitu order tersebut berubah menjadi `status = "PAID"` (Checkout) atau `status = "CANCELLED"` (Dibatalkan), Next.js otomatis menghitung meja 3D tersebut kembali kosong (`available`).
  - Order `PAID` tetap mempertahankan `floorDesignId`, `floorTableId`, dan `tableLabelSnapshot`-nya di `pos_order_history` sebagai riwayat transaksi (sehingga muncul di bagian *Selesai Hari Ini* pada inspector meja dan di halaman *Order History*).
- **Validasi Bentrok di Sisi Kotlin**:
  Penguncian agar 1 meja 3D tidak dipakai dua Open Bill sekaligus **wajib dicek secara lokal di Room DB Android** (`SELECT floorTableId FROM dining_orders WHERE status = 'OPEN' AND floorTableId IS NOT NULL AND id != :currentOrderId`), sehingga tetap 100% akurat walaupun tablet sedang offline.

---

### 4. Waktu Pengiriman Data (Trigger Sync)

- **Sangat disarankan** Android melakukan **automatic non-blocking trigger sync** (`POST /api/pos/sync-shift`) setiap kali:
  1. Kasir **memilih / mengubah / melepas** posisi duduk 3D pada Open Bill.
  2. Kasir **menyimpan Open Bill baru / update Open Bill**, menyelesaikan **Checkout (`PAID`)**, atau **Membatalkan (`CANCELLED`)** order.
- **Alasan**: Di `MainActivity.kt`, auto-sync heartbeat saat ini dalam kondisi **PAUSED secara default** (`isPaused = true`), dan jika nyala pun punya jeda 10 detik. Trigger sync langsung membuat tampilan 3D di web Next.js terasa real-time.
- **Penting (Anti-blocking & Antrean)**:
  - Jangan pernah memblokir transaksi kasir kalau jaringan gagal/lambat (simpan ke Room lokal dulu, lalu jalankan sync di background).
  - Perhatikan flag `isSyncing` di `MainActivity.kt`: saat ini `performSync()` langsung `return` jika sedang sync. Tambahkan boolean flag `pendingResync = true` agar jika user checkout persis ketika heartbeat sebelumnya masih berjalan, setelah selesai langsung otomatis sync ulang sekali lagi supaya status `PAID` terbaru tidak tertinggal.

---

### 5. Validasi Struktur `tables[]` dari `GET /api/pos/floor-plan/active`

- **Terkonfirmasi 100% konsisten**: Ketika `active == true`, backend Next.js ([active/route.ts](file:///Users/Bjoey/Desktop/Dev/Working/one-cafe-manager-2-nextjs16/src/app/api/pos/floor-plan/active/route.ts)) memetakan langsung dari kolom `NOT NULL` PostgreSQL sehingga setiap elemen `tables[]` **selalu** menyediakan field non-null berikut:
  - `id` (`Int`) — PK meja di database Next.js
  - `tableNumber` (`Int`) — nomor urut meja 3D (dipakai juga untuk `HIGHLIGHT_TABLE` / `SELECT_TABLE` di WebView!)
  - `code` (`String`) — mis. `"M-01"`
  - `label` (`String`) — mis. `"Meja 01"`
  - `zone` (`String`) — mis. `"Main Dining"`
  - `shape` (`String`) — `"round" | "square" | "rect"`
  - `seats` (`Int`) — kapasitas kursi
  - `x` (`Double`), `z` (`Double`), `rotationDeg` (`Int`)
  - `snapshotLabel` (`String`) — format `"Floor Design {version}, Table {tableNumber}"`
- Tetap sediakan guard di UI Android jika cache Fase 1 belum ada (`tables` kosong), misalnya tampilkan prompt *"Belum ada denah 3D tersinkron. Sync dulu di Settings → 3D Table."*

---

### 6. Contoh Payload JSON Final `POST /api/pos/sync-shift`

Contoh lengkap berisi 3 order sesuai skenario yang diminta:
1. `#ORD-011` (`OPEN`): kasir di `"Meja 01"`, **sudah** memilih meja 3D id `21` (`Floor Design 3, Table 1`).
2. `#ORD-012` (`OPEN`): kasir di `"Meja 02"`, **belum** memilih meja 3D (`null`).
3. `#ORD-010` (`PAID`): kasir di `"Meja 03"`, sudah checkout, **tetap membawa riwayat** meja 3D id `22` (`Floor Design 3, Table 2`).

```json
{
  "sessionId": "6f1c2a9e-3b7d-4c21-9a54-1d2e8f0b7c11",
  "shiftName": "Shift Pagi",
  "openedAt": 1764990000000,
  "deviceId": "Tablet-POS-1",
  "orders": [
    {
      "orderId": "11111111-1111-4111-8111-111111111111",
      "orderNumber": 11,
      "tableName": "Meja 01",
      "floorDesignId": 3,
      "floorTableId": 21,
      "tableLabelSnapshot": "Floor Design 3, Table 1",
      "guestCount": 3,
      "status": "OPEN",
      "createdAt": 1764991200000,
      "grandTotal": 85000,
      "items": [
        { "title": "Caffe Latte", "quantity": 2, "price": 28000 },
        { "title": "Butter Croissant", "quantity": 1, "price": 29000 }
      ]
    },
    {
      "orderId": "22222222-2222-4222-8222-222222222222",
      "orderNumber": 12,
      "tableName": "Meja 02",
      "floorDesignId": null,
      "floorTableId": null,
      "tableLabelSnapshot": null,
      "guestCount": 2,
      "status": "OPEN",
      "createdAt": 1764991500000,
      "grandTotal": 50000,
      "items": [
        { "title": "Iced Americano", "quantity": 2, "price": 25000 }
      ]
    },
    {
      "orderId": "33333333-3333-4333-8333-333333333333",
      "orderNumber": 10,
      "tableName": "Meja 03",
      "floorDesignId": 3,
      "floorTableId": 22,
      "tableLabelSnapshot": "Floor Design 3, Table 2",
      "guestCount": 4,
      "status": "PAID",
      "createdAt": 1764990500000,
      "grandTotal": 120000,
      "items": [
        { "title": "Caramel Macchiato", "quantity": 2, "price": 35000 },
        { "title": "Iced Matcha Latte", "quantity": 1, "price": 32000 },
        { "title": "Espresso", "quantity": 1, "price": 18000 }
      ]
    }
  ]
}
```

---

## Panduan Implementasi untuk AI di Project Android Kotlin (`com.bjoey.app`)

### Ruang Lingkup & Prinsip Desain
- **`dining_tables` dan `TableListScreen.kt` TIDAK DIUBAH**. Daftar meja kasir tetap berjalan seperti biasa.
- Daftar meja 3D (`tables[]`) diambil dari cache Fase 1 (`FloorPlan3DCacheManager` / `tablesJson`), tidak perlu membuat tabel Room baru khusus master meja 3D.
- Setiap Open Bill dapat memilih maksimal 1 posisi duduk 3D, dan 1 meja 3D hanya boleh dipakai oleh maksimal 1 Open Bill yang masih `status = "OPEN"`.

---

### Langkah 1 — Upgrade Room Database v6 → v7 (`DiningOrderEntity`)

1. **`data/local/entity/DiningOrderEntity.kt`**:
   Tambahkan 3 kolom nullable:
   ```kotlin
   val floorDesignId: Int? = null,
   val floorTableId: Int? = null,
   val tableLabelSnapshot: String? = null
   ```
2. **`data/local/migration/DatabaseMigrations.kt`**:
   Buat `MIGRATION_6_7` dan daftarkan di `DatabaseMigrations.ALL`:
   ```kotlin
   val MIGRATION_6_7 = object : Migration(6, 7) {
       override fun migrate(db: SupportSQLiteDatabase) {
           db.execSQL("ALTER TABLE `dining_orders` ADD COLUMN `floorDesignId` INTEGER DEFAULT NULL")
           db.execSQL("ALTER TABLE `dining_orders` ADD COLUMN `floorTableId` INTEGER DEFAULT NULL")
           db.execSQL("ALTER TABLE `dining_orders` ADD COLUMN `tableLabelSnapshot` TEXT DEFAULT NULL")
       }
   }
   ```
3. **`data/local/AppDatabase.kt`**:
   Naikkan `version = 7`.
4. **`data/local/dao/OrderDao.kt`**:
   - Tambah method khusus untuk assign/lepas meja 3D pada Open Bill (tanpa menyentuh item/harga lain):
     ```kotlin
     @Query(
         """
         UPDATE dining_orders
         SET floorDesignId = :floorDesignId,
             floorTableId = :floorTableId,
             tableLabelSnapshot = :tableLabelSnapshot,
             updatedAt = :updatedAt
         WHERE id = :orderId AND status = '${OrderStatus.OPEN}'
         """
     )
     suspend fun updateOrderFloorSeat(
         orderId: String,
         floorDesignId: Int?,
         floorTableId: Int?,
         tableLabelSnapshot: String?,
         updatedAt: Long
     )
     ```
   - **Verifikasi `markOrderPaid`, `markOrderCancelled`, dan `saveOrderWithItems`**:
     - `markOrderPaid` & `markOrderCancelled` sudah memakai `UPDATE` spesifik yang **tidak menyentuh** 3 kolom baru tersebut — pastikan tetap demikian agar riwayat meja 3D pada order `PAID` tidak hilang!
     - Pada `DashboardViewModel` saat `submitOrder` atau `confirmPayment` dipanggil pada `existingOrderId`, pastikan field `floorDesignId`, `floorTableId`, dan `tableLabelSnapshot` ikut diteruskan ke `DiningOrderEntity` agar `saveOrderWithItems` (`OnConflictStrategy.REPLACE`) tidak me-reset pilihan meja 3D kembali ke `null`!

---

### Langkah 2 — Expose Daftar Meja 3D dari `FloorPlan3DCacheManager.kt`

Di `data/FloorPlan3DCacheManager.kt`, tambahkan model & fungsi parsing dari `tablesJson` yang sudah tersimpan di `SharedPreferences` sejak Fase 1:
```kotlin
data class CachedFloorTable3D(
    val id: Int,
    val tableNumber: Int,
    val code: String,
    val label: String,
    val zone: String,
    val shape: String,
    val seats: Int,
    val snapshotLabel: String
)
```
Tambahkan `fun loadCachedTables(): List<CachedFloorTable3D>` yang membaca `tablesJson` dengan `JSONArray` dan mengurutkannya berdasarkan `tableNumber`.

---

### Langkah 3 — Update `ShiftSyncManager.kt`

Di `network/ShiftSyncManager.kt`:
1. Saat membangun `ordersArray`, sertakan 3 field posisi duduk 3D menggunakan `JSONObject.NULL` ketika nilainya `null`:
   ```kotlin
   put("floorDesignId", row.order.floorDesignId ?: JSONObject.NULL)
   put("floorTableId", row.order.floorTableId ?: JSONObject.NULL)
   put("tableLabelSnapshot", row.order.tableLabelSnapshot ?: JSONObject.NULL)
   ```
2. Pastikan `tableName` tetap mengirim `row.order.tableName` apa adanya.

---

### Langkah 4 — Pop-up Split 3D Picker di Detail Order Open Bill (`DashboardViewModel.kt` & `DashboardScreen.kt`)

1. **State di `DashboardViewModel.kt` (pada `DashboardStage.MenuOrder`)**:
   - Simpan `floorDesignId: Int?`, `floorTableId: Int?`, `tableLabelSnapshot: String?` di `DashboardStage.MenuOrder` (juga `originalFloorTableId: Int?` jika ingin mendeteksi `hasUnsavedChanges`).
   - Expose list `availableFloorTables3D: List<CachedFloorTable3D>` dan map `occupiedFloorTableByOrderId` dari `orderDao.observeOpenOrdersWithItems()` (memfilter order dengan `status == OPEN && floorTableId != null`).
   - Tambah trigger callback `onOrderSyncedNeeded: () -> Unit` (atau panggil callback dari `DashboardScreen` / `MainActivity` setelah `submitOrder`, `confirmPayment`, `confirmCancelOpenOrder`, atau `updateFloorSeat` sukses disimpan ke Room).
2. **UI Pop-up Split 3D**:
   - Tampilkan tombol/chip **"Pilih Meja 3D"** di panel kanan Open Bill (menampilkan badge saat ini: mis. `"M-01 • Floor Design 3, Table 1"` atau `"Belum pilih meja 3D"`). *(Hanya aktif untuk Dine-In Open Bill, tidak untuk Take Away).*
   - Saat diklik, buka Dialog lebar (split layout 50%–50% atau 55%–45%):
     - **Panel Kiri (Preview 3D WebView)**:
       - Render `sceneHtml` dari `FloorPlan3DCacheManager` dengan baseUrl `"https://appassets.androidplatform.net/"`.
       - Kirim pesan JS ke WebView saat load & saat pilihan berubah (menggunakan `evaluateJavascript`):
         - `SYNC_TABLE_STATS`: kirim map `{ [tableNumber]: { orderCount: 1 } }` untuk meja 3D yang sedang dipakai Open Bill agar terlihat tanda terisi di scene 3D.
         - `HIGHLIGHT_TABLE`: kirim `{ type: 'HIGHLIGHT_TABLE', tableNumber: selectedTableNumber }` agar kamera 3D menyorot meja yang dipilih di panel kanan!
     - **Panel Kanan (Daftar Tombol Meja 3D dari `tables[]`)**:
       - Tampilkan daftar tombol per meja (`code`, `label`, `zone`, `${seats} kursi`).
       - **Aturan Lock Anti-Bentrok**:
         - Jika `table.id` sedang dipakai oleh Open Bill **lain** (`occupiedByOrder != null && occupiedByOrder.order.id != currentOrderId`), tombol **disabled** dengan badge merah/oranye mis. `"Dipakai ${occupiedByOrder.order.tableName}"`.
         - Jika `table.id` sedang dipilih untuk order ini, highlight dengan border hijau/aksen.
         - Sediakan tombol **"Lepas Posisi 3D"** jika kasir ingin mengosongkan kembali (`null`).
   - Ketika kasir konfirmasi pilihan meja 3D:
     - Jika `existingOrderId != null`, langsung update ke Room via `orderDao.updateOrderFloorSeat(...)` dan update state `MenuOrder`, lalu trigger `POST /api/pos/sync-shift` di background!
     - Jika order baru (belum pernah tekan "Simpan / Buat Order"), simpan di state `MenuOrder` lalu ikut tersimpan saat `submitOrder` / `confirmPayment`.

---

### Langkah 5 — Tampilkan Info Meja 3D di Riwayat Order (`HistoryListScreen.kt` / `HistoryDetailScreen.kt`)

- Tambahkan `floorDesignId`, `floorTableId`, dan `tableLabelSnapshot` pada `OrderHistoryEntry` (`HistoryItem.kt`).
- Tampilkan `tableLabelSnapshot` (jika tidak null) sebagai info tambahan di kartu/detail riwayat transaksi (mis. `Meja 01 • Floor Design 3, Table 1`), termasuk untuk order yang sudah `PAID` atau `CANCELLED`.

---

### Langkah 6 — Trigger Sync Non-Blocking & Antrean di `MainActivity.kt`

- Tambah mekanisme antrean ringan (`var pendingSyncAfterFinish by remember { mutableStateOf(false) }`):
  - Jika `triggerBackgroundSync()` dipanggil saat `isSyncing == true`, set `pendingSyncAfterFinish = true`.
  - Ketika `performSync()` selesai (`finally`), jika `pendingSyncAfterFinish == true`, reset flag dan jalankan `performSync()` sekali lagi.
- Panggil `triggerBackgroundSync()` setelah event:
  - Assign/ubah/lepas meja 3D pada Open Bill,
  - Simpan Open Bill,
  - Checkout (`PAID`),
  - Batalkan Open Bill (`CANCELLED`).
