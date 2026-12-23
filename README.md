# agy-powertools-mods-web-panel

[English](#english) | [Tiếng Việt](#tiếng-việt)

---

## English

Companion **MCP App** (SEP-1865) plugin for [Agy Powertools](https://github.com/WhiteBr1ck/agy-powertools) that brings **Usage Overview**, **Quota & Burn Curves**, **Request History**, and a **Read-Only Powertools Config Inspector** to **Antigravity Web** and the Desktop **auxiliary side pane**.

Built strictly in compliance with [`docs/COMPANION_PLUGINS.md`](https://github.com/WhiteBr1ck/agy-powertools/blob/main/docs/COMPANION_PLUGINS.md): zero npm dependencies, zero outbound network requests, zero `innerHTML`/`eval`, and strictly read-only access to Agy Powertools data.

### Why an MCP App?

Agy Powertools' native UI injects DOM/CSS into Antigravity Desktop over Electron CDP (`DevToolsActivePort`), which does not exist in browser-based Antigravity Web clients. By packaging the analytics dashboard as a standard **MCP App** (`ui://agy-powertools-mods-web-panel/panel.html`) with both `global` (left sidebar) and `aux_pane` (side pane) entrypoints, it renders inside any MCP-Apps-capable Antigravity surface (Web & Desktop).

> Features that directly patch Antigravity's native DOM (composer rings, working beams, compact layout, Git branch bar, inline message edits, UI translation) remain Desktop-only.

### Features

- **Usage Overview**: Time-range switcher (`weeklyQuota`, `today`, `24h`, `7d`, `30d`, `all`), source/model filters, quota mini-strip, 4 KPI cards (requests, tokens, estimated cost & cache savings, average stream TPS & TTFT), daily activity bar chart, model breakdown, and top projects.
- **Quota & Burn Curves**: Account quota snapshots (`5h` & `weekly`), reset countdowns, and pure-DOM inline SVG burn curves from `quota-samples.json`.
- **Request History**: Search, time/status/model filters, server-side pagination (50/page), and expandable detail rows.
- **Preferences & Config Inspector**:
  - Editable **panel-only preferences** persisted privately to `~/.gemini/antigravity/plugin_data/agy-powertools-mods-web-panel/preferences.json`.
  - **Read-only** searchable inspector for `agy-powertools/settings.json` (with sensitive keys redacted) and non-secret metadata from `ai-providers.json`.

### Installation

> Requires Node.js `>= 22` and Antigravity 2.0 (with Agy Powertools installed for data).

#### Option 1: Let an Agent install it

> Please review and install the Antigravity companion plugin `agy-powertools-mods-web-panel` from `https://github.com/aot-labs/agy-powertools-mods-web-panel`. First read its README, `plugin.json`, and source scope (confirm no `app.asar` patches, no keyring/refresh-token access, no outbound network). Then install it side-by-side into `~/.gemini/config/plugins/agy-powertools-mods-web-panel` without modifying `agy-powertools` or other plugins.

#### Option 2: Install script

**Windows (PowerShell):**
```powershell
git clone https://github.com/aot-labs/agy-powertools-mods-web-panel.git
cd agy-powertools-mods-web-panel
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

**macOS / Linux:**
```sh
git clone https://github.com/aot-labs/agy-powertools-mods-web-panel.git
cd agy-powertools-mods-web-panel
sh ./install.sh
```

#### Option 3: Direct clone into the plugins folder

```sh
git clone https://github.com/aot-labs/agy-powertools-mods-web-panel.git ~/.gemini/config/plugins/agy-powertools-mods-web-panel
```

Then open **Powertools Web** from the left sidebar or the side pane **`+`** menu (refresh or restart Antigravity if the UI cache has not picked up the new directory yet).

### Runtime Scope, Security & Privacy Disclosure

- **Read-only local paths**:
  - `~/.gemini/antigravity/plugin_data/agy-powertools/`: `usage-history-cache.json`, `quota-snapshots.json`, `quota-samples.json`, `pricing.json`, `account-timeline.json`, `settings.json` (redacted), `ai-providers.json` (non-secret metadata only: `id`, `name`, `protocol`, `baseUrl`, `models`), `runtime/*.json`.
  - `~/.gemini/config/plugins/agy-powertools/plugin.json` (version detection).
- **Private write path**:
  - `~/.gemini/antigravity/plugin_data/agy-powertools-mods-web-panel/preferences.json` only (`defaultTab`, `overviewRange`, `currency`, `pricingMode`, `compactTable`).
- **Registered components**:
  - MCP server: `agy-powertools-mods-web-panel_panel` (`node server/index.mjs --data-dir=${PLUGIN_DATA}`).
  - MCP App resource: `ui://agy-powertools-mods-web-panel/panel.html` (`text/html;profile=mcp-app`).
  - Entrypoints: `aux_pane` and `global` (`Powertools Web`).
  - Hooks / Sidecars: **None**.
- **Network & code safety**:
  - **Zero outbound network requests** (strict CSP `default-src 'none'`).
  - **Never modifies** `app.asar`, Antigravity binaries, or anything inside `agy-powertools/` or `plugin_data/agy-powertools/`.
  - **Never reads or exports** OAuth refresh tokens or OS keyring entries.
  - **Zero `innerHTML`, `outerHTML`, `insertAdjacentHTML`, or `eval`** — all HTML and SVG nodes are built with pure DOM APIs (`createElement`, `createElementNS`, `textContent`).
  - **Zero silent downloads** or remote code execution.

### Uninstall

**Windows (PowerShell):**
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1
# Add -KeepData to preserve preferences.json
```

**macOS / Linux:**
```sh
sh ./uninstall.sh
# Add --keep-data to preserve preferences.json
```

Or manually remove:
- `~/.gemini/config/plugins/agy-powertools-mods-web-panel/`
- `~/.gemini/antigravity/plugin_data/agy-powertools-mods-web-panel/`

### License

[MIT](./LICENSE) © 2026 [aot-labs](https://github.com/aot-labs)

---

## Tiếng Việt

Companion plugin chuẩn **MCP App** (SEP-1865) cho [Agy Powertools](https://github.com/WhiteBr1ck/agy-powertools), giúp xem **Tổng quan Usage**, **Quota & Burn Curves**, **Lịch sử Request** và **Cấu hình Powertools (chỉ đọc)** ngay trên **Antigravity Web** và **Auxiliary Side Pane** của Desktop.

Được xây dựng tuân thủ đầy đủ quy chuẩn [`docs/COMPANION_PLUGINS.md`](https://github.com/WhiteBr1ck/agy-powertools/blob/main/docs/COMPANION_PLUGINS.md): 0 npm dependency, 0 kết nối mạng ra ngoài, không dùng `innerHTML`/`eval`, và chỉ đọc (read-only) dữ liệu của Agy Powertools.

### Vì sao dùng MCP App?

Giao diện gốc của Agy Powertools tiêm DOM/CSS vào Antigravity Desktop qua cổng CDP Electron (`DevToolsActivePort`) — trình duyệt Web không có cổng này. Khi đóng gói bảng điều khiển thành **MCP App** (`ui://agy-powertools-mods-web-panel/panel.html`) với cả hai entrypoint `global` (sidebar trái) và `aux_pane` (side pane), giao diện hiển thị được trên cả **Web** lẫn **Desktop**.

> Các tính năng can thiệp trực tiếp DOM gốc (vòng context/quota cạnh ô chat, viền beam, compact layout, thanh Git, sửa tin nhắn tại chỗ, dịch UI gốc) vẫn chỉ hoạt động trên Desktop.

### Tính năng

- **Tổng quan Usage**: Bộ lọc khoảng thời gian (`weeklyQuota`, `today`, `24h`, `7d`, `30d`, `all`), lọc theo source/model, dải quota nhanh, 4 thẻ KPI (request, tokens, chi phí ước tính & tiết kiệm cache, tốc độ stream TPS & TTFT TB), biểu đồ cột theo ngày, bảng model và top projects.
- **Quota & Burn Curves**: Hiển thị snapshot quota (`5h` & `weekly`), đếm ngược reset và biểu đồ tiêu thụ SVG dựng bằng DOM thuần từ `quota-samples.json`.
- **Lịch sử Request**: Tìm kiếm, lọc theo thời gian/trạng thái/model, phân trang phía server (50 dòng/trang) và mở rộng chi tiết từng request.
- **Cấu hình & Tùy chọn**:
  - **Tùy chọn riêng của Powertools Web Panel** (ghi tách biệt vào `~/.gemini/antigravity/plugin_data/agy-powertools-mods-web-panel/preferences.json`).
  - Trình xem **chỉ đọc** cho `agy-powertools/settings.json` (tự ẩn trường nhạy cảm) và metadata không chứa bí mật của `ai-providers.json`.

### Cài đặt

> Yêu cầu Node.js `>= 22` và Antigravity 2.0 (có cài sẵn Agy Powertools để có dữ liệu thống kê).

**Windows (PowerShell):**
```powershell
git clone https://github.com/aot-labs/agy-powertools-mods-web-panel.git
cd agy-powertools-mods-web-panel
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

**macOS / Linux:**
```sh
git clone https://github.com/aot-labs/agy-powertools-mods-web-panel.git
cd agy-powertools-mods-web-panel
sh ./install.sh
```

Hoặc clone trực tiếp vào thư mục plugin:
```sh
git clone https://github.com/aot-labs/agy-powertools-mods-web-panel.git ~/.gemini/config/plugins/agy-powertools-mods-web-panel
```

Sau đó mở mục **Powertools Web** ở sidebar trái hoặc nút **`+`** trên side pane (làm mới hoặc khởi động lại Antigravity nếu cache giao diện chưa nhận plugin mới).

### Gỡ cài đặt

- Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (thêm `-KeepData` để giữ `preferences.json`).
- macOS / Linux: `sh ./uninstall.sh` (thêm `--keep-data` để giữ `preferences.json`).
- Hoặc xóa thủ công hai thư mục `~/.gemini/config/plugins/agy-powertools-mods-web-panel/` và `~/.gemini/antigravity/plugin_data/agy-powertools-mods-web-panel/`.

### Giấy phép

[MIT](./LICENSE) © 2026 [aot-labs](https://github.com/aot-labs)
