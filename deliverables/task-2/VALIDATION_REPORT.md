# Task 2 — Stage 8 Validation Report

**Workflow:** `AquaPure Daily Instagram Product Publisher`  
**Validation Date:** `2026-12-17`  
**Working Workflow Integrity:** Unmodified (`SHA256: 673EA17D230C83FFED8B8671E29F016A82F10E2F5B6FCFD5678F0B95050A27F6`)

---

## Summary

| Check | Result | Scope & Evidence |
|---|---|---|
| 1. n8n Workflow JSON Structure | **PASS** | Valid JSON (`18` nodes, `executionOrder: "v1"`), unique IDs/names, valid connections, full reachability, error branches wired, valid expressions & Code node syntax |
| 2. Google Sheets Products CSV Headers & Data | **PASS** | `10` expected headers, `8` product rows, `0` width mismatches, unique `Product ID`s, all `Pending`, `0` empty required fields, no BOM |
| 3. Google Sheets Logs CSV Headers | **PASS** | `7` expected headers matching `Logs` nodes and `SETUP_GUIDE.md`, `0` width mismatches, no BOM |
| 4. Google Sheets Column Mappings | **PASS** | `0` unknown columns and `0` unknown matching columns across all `4` Google Sheets write/update nodes |
| 5. Duplicate-Post Prevention Logic | **PASS** | Once-per-day UTC date guard, `'posted'` status exclusion, single-item selection, safe skip routing, and confirmed Meta Media ID gate verified across 5 simulation cases |
| 6. Exported Deliverable Parity | **PASS** | Exported JSON and CSV match source files byte-for-byte via SHA-256 checksums |

---

## Detailed Check Results

### 1. n8n Workflow JSON Structure — **PASS**
- **Source:** `n8n/aquapure-instagram-daily-workflow.json`
- **Exported Deliverable:** `deliverables/task-2/aquapure-instagram-daily-workflow.json`
- **Checks Verified:**
  - `JSON.parse` succeeded without errors.
  - `settings.executionOrder` is `"v1"` and `pinData` is `{}`.
  - Total nodes: `18`, with `18` unique `id` values and `18` unique `name` values.
  - `0` nodes missing required metadata (`id`, `name`, `type`, `typeVersion`, `position`, `parameters`).
  - `0` invalid connection sources or targets; all `18` nodes are reachable from `Daily Schedule Trigger (9 AM)`.
  - All `7` nodes configured with `onError: "continueErrorOutput"` (`Read Products from Google Sheets`, `Gemini: Generate Caption & Hashtags`, `Parse & Validate Caption`, `Hugging Face: Generate Product Image`, `Cloudinary: Upload Promotional Image`, `Meta Graph API: Create IG Media Container`, `Meta Graph API: Publish IG Post`) have both main output `[0]` and error output `[1]` connected.
  - `0` unresolved `$('<Node Name>')` cross-node references across node parameters and `jsCode`.
  - All `3` Code nodes (`Select One Unposted Product`, `Parse & Validate Caption`, `Build Failure / Skip Log Entry`) pass JavaScript syntax validation.

### 2. Google Sheets CSV Headers & Data — **PASS**
- **Products CSV Source:** `n8n/aquapure-products-sheet-template.csv`
- **Exported Deliverable:** `deliverables/task-2/aquapure-products-sheet.csv`
- **Logs CSV Source:** `n8n/aquapure-logs-sheet-template.csv`
- **Checks Verified:**
  - Neither CSV contains a UTF-8 BOM.
  - `Products` CSV contains the exact `10` headers expected by `n8n/SETUP_GUIDE.md` and the workflow:
    `Product ID`, `Product Name`, `Category`, `Price`, `Description`, `Image Prompt`, `Generated Caption`, `Image URL`, `Posting Status`, `Posting Date`.
  - `Products` CSV contains `8` data rows (`prod-ro-01`, `prod-ro-02`, `prod-ro-03`, `prod-uv-03`, `prod-uv-04`, `prod-disp-01`, `prod-pump-02`, `prod-mem-02`) with unique `Product ID`s, `0` column-width mismatches, all initialized to `Posting Status = Pending`, and `0` empty required fields (`Product ID`, `Product Name`, `Category`, `Price`, `Description`, `Image Prompt`).
  - `Logs` CSV contains the exact `7` headers expected by `n8n/SETUP_GUIDE.md` and the workflow:
    `Timestamp`, `Product ID`, `Product Name`, `Step`, `Status`, `Instagram Media ID`, `Error Message`, with `0` column-width mismatches.
  - All `4` Google Sheets column-mapping nodes (`Google Sheets: Mark Product Posted`, `Log Success to Google Sheets`, `Google Sheets: Mark Product Failed`, `Log Failure / Skip to Google Sheets`) map exclusively to valid CSV headers (`0` unknown columns, `0` unknown matching columns).

### 3. Duplicate-Post Prevention Logic — **PASS**
- **Once-per-day guard (`Select One Unposted Product`):**
  - Computes `todayIsoDate = new Date().toISOString().slice(0, 10)` and checks `rows.some(...)` for any row where trimmed, lowercased `Posting Status === 'posted'` and trimmed `Posting Date === todayIsoDate`.
  - If matched, returns `{ shouldPost: false, reason: ... }`.
- **Unposted single-product selection (`Select One Unposted Product`):**
  - Uses `rows.find(...)` to pick at most one row with a non-empty `Product ID` and trimmed, lowercased `Posting Status !== 'posted'`.
- **Simulation Verification (`Select One Unposted Product` `jsCode`):**
  - **All `Pending` (CSV baseline):** `shouldPost: true`, selects `prod-ro-01`.
  - **One row `Posted` today:** `shouldPost: false`, skips to preserve 1 post/day limit.
  - **First row `Posted` on past date (`2020-01-01`), others `Pending`:** `shouldPost: true`, skips `prod-ro-01` and selects `prod-ro-02`.
  - **All rows `Posted`:** `shouldPost: false`, reports no unposted products remaining.
  - **First row `Failed` today, others `Pending`:** `shouldPost: true`, selects `prod-ro-01` for retry.
- **Skip & publish confirmation gates:**
  - `Product Available to Post?` routes `shouldPost: false` to `Build Failure / Skip Log Entry` (`status: 'Skipped'`, `hasProductToMarkFailed: false`), which `Should Mark Product Failed?` routes to `Log Failure / Skip to Google Sheets` without overwriting `Products`.
  - `Verify Meta Publish Confirmed` gates `Google Sheets: Mark Product Posted` on a non-empty string `$json.id` from `Meta Graph API: Publish IG Post`.

---

## Deliverable File Paths

| Deliverable | Path | SHA-256 |
|---|---|---|
| Validated n8n Workflow JSON (Exported) | `d:\Water_Purifier_Project\deliverables\task-2\aquapure-instagram-daily-workflow.json` | `673EA17D230C83FFED8B8671E29F016A82F10E2F5B6FCFD5678F0B95050A27F6` |
| Google Sheets Product Data CSV (Exported) | `d:\Water_Purifier_Project\deliverables\task-2\aquapure-products-sheet.csv` | `F68BA7EAC9C0F10318199E5D3D3417EA5AC03FF3F47535FE03372506CC724401` |
| Stage 8 Validation Report | `d:\Water_Purifier_Project\deliverables\task-2\VALIDATION_REPORT.md` | Generated in Task 2 |
| Source Working Workflow (Unmodified) | `d:\Water_Purifier_Project\n8n\aquapure-instagram-daily-workflow.json` | `673EA17D230C83FFED8B8671E29F016A82F10E2F5B6FCFD5678F0B95050A27F6` |

> **Deployment Note:** Before activating the workflow in a live n8n instance, bind the Google Sheets OAuth2 credential (`REPLACE_WITH_GOOGLE_SHEETS_CREDENTIAL_ID`) on the Google Sheets nodes and configure the environment variables documented in `n8n/SETUP_GUIDE.md`.
