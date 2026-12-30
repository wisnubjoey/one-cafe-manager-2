# Feature Specification: F&B Multi-Unit of Measure (UoM) Conversion Engine (Purchase Unit to Recipe Base Unit)

## 1. Context & Objective
Inspect the existing codebase, tech stack, ORM/database schema, and UI conventions first, then implement the **Unit of Measure (UoM) Conversion** feature for our F&B Inventory Management system.

**Core Business Goal:**
F&B businesses purchase raw materials in bulk supplier units (e.g., `1 Karton`, `1 Karung`, `1 Slop`, `1 Kg`, `1 Liter`) but consume and track them in small recipe/usage base units (`gram`, `ml`, `pcs`). The system must automatically convert incoming purchase quantities into base units and calculate the accurate **Moving Average Cost (MAC)** per base unit.

---

## 2. Database Schema & Data Modeling
Design or extend the database schema with the following entities (adapt naming conventions to match the existing project):

1. **Base Units (`base_units` or enum/reference table)**
   - Standardize tracking into 3 fundamental measurement categories:
     - `mass` -> base unit: `gram` (`g`)
     - `volume` -> base unit: `milliliter` (`ml`)
     - `count` -> base unit: `pcs`
   - Optional standard presets (e.g., `1 kg = 1000 g`, `1 liter = 1000 ml`) plus custom packaging units per ingredient.

2. **Ingredients (`ingredients`)**
   - `id`: Primary Key
   - `sku`: String (unique)
   - `name`: String (e.g., "Susu UHT Full Cream", "Biji Kopi Espresso", "Plastic Cup 16oz")
   - `base_unit`: Enum/String (`g`, `ml`, `pcs`) — **immutable once transactions exist**
   - `current_stock`: `DECIMAL(15, 4)` (always stored in `base_unit`, default `0`)
   - `average_cost_per_base_unit`: `DECIMAL(15, 6)` (must support sub-rupiah/sub-cent precision, e.g., `Rp 20.5000 / ml`, default `0`)
   - `min_stock_alert`: `DECIMAL(15, 4)` (in `base_unit`)

3. **Ingredient Purchase Units / Conversions (`ingredient_purchase_units`)**
   - *Requirement:* One ingredient MUST support **multiple** purchase units because suppliers vary (e.g., Milk can be bought as `1 Karton = 12000 ml` OR `1 Kotak = 1000 ml`; Cups as `1 Slop = 50 pcs` OR `1 Dus = 1000 pcs`).
   - `id`: Primary Key
   - `ingredient_id`: Foreign Key -> `ingredients.id`
   - `unit_name`: String (e.g., "Karton (12L)", "Slop (50 pcs)", "Karung 25kg")
   - `conversion_factor`: `DECIMAL(15, 4)` (how many `base_unit` equals `1` of this `unit_name`; must be > 0)
   - `is_default`: Boolean (default `false`)
   - `last_purchase_price`: `DECIMAL(15, 2)` (optional reference for PO/Stock-In autocomplete)

4. **Inventory Ledger / Stock Movements (`stock_movements`)**
   - Audit trail for every stock change:
   - `id`, `ingredient_id`, `movement_type` (`STOCK_IN`, `PREP_OUT`, `PREP_IN`, `SALE_DEDUCTION`, `WASTE`, `OPNAME_ADJUSTMENT`), `input_qty`, `input_unit_name`, `conversion_factor_snapshot`, `base_qty_delta` (`DECIMAL(15, 4)`), `total_cost` (`DECIMAL(15, 2)`), `unit_cost_snapshot` (`DECIMAL(15, 6)`), `created_at`.

---

## 3. Core Business Logic & Math Rules

### A. Stock-In (Purchase Receiving) & Moving Average Cost (MAC)
When a user records a purchase (`ingredient_id`, `purchase_unit_id`, `qty_purchased`, `total_purchase_price`):
1. Look up `conversion_factor` from `ingredient_purchase_units`.
2. Calculate incoming base quantity:
   `added_base_qty = qty_purchased * conversion_factor`
3. Recalculate **Moving Average Cost (MAC)** per base unit:
   - If `current_stock <= 0`:
     `new_avg_cost = total_purchase_price / added_base_qty`
   - Else:
     `current_total_value = current_stock * average_cost_per_base_unit`
     `new_avg_cost = (current_total_value + total_purchase_price) / (current_stock + added_base_qty)`
4. Atomically (inside a DB transaction):
   - Update `ingredients.current_stock = current_stock + added_base_qty`
   - Update `ingredients.average_cost_per_base_unit = new_avg_cost`
   - Update `ingredient_purchase_units.last_purchase_price = total_purchase_price / qty_purchased`
   - Insert an immutable record into `stock_movements`.

### B. Guardrails & Edge Cases
- **Never use floating-point types (`FLOAT`/`DOUBLE`)** for stock quantities or monetary values to prevent rounding drift. Use `DECIMAL`/`NUMERIC` in DB and appropriate decimal handling in application code.
- **Lock `base_unit` edits:** Prevent changing an ingredient's `base_unit` if `stock_movements` or recipes already reference it (or require explicit migration).
- **Division by zero protection:** Enforce `conversion_factor > 0` and `qty_purchased > 0` at both API validation and DB constraint levels.

---

## 4. UI / UX Implementation Requirements

1. **Master Ingredient Create/Edit Form:**
   - Field for **Nama Bahan** and **Satuan Pakai / Resep (Base Unit)** (`gram`, `ml`, `pcs`).
   - Dynamic repeater section: **"Konversi Satuan Beli (Supplier)"**.
   - Each row displays a clear human-readable equation input:
     `1 [Nama Satuan Beli, e.g. Karton] = [Angka Konversi, e.g. 12000] [Base Unit, e.g. ml]`
   - Automatically create a default `1:1` entry matching the base unit (e.g., `1 gram = 1 gram`) so users can also buy directly in base units.

2. **Stock-In (Penerimaan Barang) Form:**
   - User selects Ingredient -> Dropdown shows only valid `purchase_units` linked to that ingredient.
   - Input `Jumlah Beli` and `Total Harga Beli` (or `Harga per Satuan Beli`).
   - **Live Calculation Preview Banner** before submitting:
     Show real-time feedback: *"Akan menambah stok sebesar **+24.000 ml** (Harga modal masuk: **Rp 10,00 / ml**)"*.

3. **Ingredient List / Stock Overview:**
   - Display stock in `base_unit` (e.g., `24.000 ml`) AND optionally show a secondary readable hint using the default purchase unit (e.g., `≈ 2 Karton`).

---

## 5. Implementation Plan & Verification
1. Propose the exact database migration and file changes first, then implement them cleanly following existing project patterns.
2. Write unit/integration tests covering:
   - Multi-unit conversion accuracy (e.g., buying `2 Slop @ 50 pcs` adds `100 pcs`).
   - Moving Average Cost recalculation across two purchases with different prices.
   - Precision check for low-cost-per-gram items (e.g., `1 kg` salt at `Rp 5.000` -> `Rp 5 / gram`, used at `2 gram` = `Rp 10`).



   Organize the codebase using a feature-based modular structure under `src/modules/inventory/` (subdivided into `ingredients`, `stock-in`, `prep-batches`, `stock-opname`, and `ledger`) and `src/modules/menu/` (`items` and `recipes`). 

In the UI navigation sidebar, group the routes under two main top-level sections:
1. "Inventory" -> Ringkasan Stok, Master Bahan & Satuan, Stok Masuk, Produksi / Prep, Waste, Stock Opname, Kartu Stok.
2. "Menu & Resep" -> Daftar Menu, Resep & HPP.

Adapt the routing and file paths to match the existing framework conventions in this repository.