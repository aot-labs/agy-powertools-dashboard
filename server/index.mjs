import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getConfigData,
  getOverviewData,
  getQuotaData,
  getRequestsData,
  readPreferences,
  setOwnDataDir,
  updatePreferences
} from './data.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MOD_ID = 'agy-powertools-mods-web-panel';
const PANEL_URI = `ui://${MOD_ID}/panel.html`;
const PANEL_MIME = 'text/html;profile=mcp-app';
const SERVER_INFO = { name: `${MOD_ID}_panel`, version: '1.0.0' };
const PANEL_RESOURCE_META = {
  ui: { prefersBorder: false }
};

for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--data-dir=')) {
    setOwnDataDir(arg.slice('--data-dir='.length));
  }
}

const OPEN_PANEL_META = {
  ui: { resourceUri: PANEL_URI },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'Powertools Web' },
      { type: 'global', title: 'Powertools Web' }
    ]
  }
};

const APP_ONLY_META = {
  ui: { visibility: ['app'] }
};

const TOOLS = [
  {
    name: 'open_powertools_web_panel',
    title: 'Powertools Web',
    description:
      'Mở bảng điều khiển Powertools Web Panel (MCP App companion cho Agy Powertools) để xem thống kê usage, đường tiêu thụ quota, lịch sử request và cấu hình Powertools ở chế độ chỉ đọc.',
    inputSchema: {
      type: 'object',
      properties: {
        tab: {
          type: 'string',
          enum: ['overview', 'quota', 'requests', 'config'],
          description: 'Tab khởi tạo (tùy chọn).'
        },
        range: {
          type: 'string',
          enum: ['weeklyQuota', 'today', '24h', '7d', '30d', 'all'],
          description: 'Khoảng thời gian thống kê (tùy chọn).'
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    _meta: OPEN_PANEL_META
  },
  {
    name: 'app_get_overview',
    title: 'Powertools Overview Data',
    description: 'Trả về KPI, hoạt động theo ngày, phân tích model/project và quota tóm tắt (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        range: { type: 'string' },
        source: { type: 'string' },
        model: { type: 'string' }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    _meta: APP_ONLY_META
  },
  {
    name: 'app_get_requests',
    title: 'Powertools Requests Data',
    description: 'Trả về lịch sử request có phân trang, tìm kiếm và lọc (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        range: { type: 'string' },
        search: { type: 'string' },
        model: { type: 'string' },
        source: { type: 'string' },
        status: { type: 'string' },
        page: { type: 'integer', minimum: 1 },
        pageSize: { type: 'integer', minimum: 10, maximum: 100 }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    _meta: APP_ONLY_META
  },
  {
    name: 'app_get_quota',
    title: 'Powertools Quota Data',
    description: 'Trả về snapshot quota tài khoản và burn curve (read-only).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    _meta: APP_ONLY_META
  },
  {
    name: 'app_get_config',
    title: 'Powertools Config & Preferences',
    description: 'Trả về tùy chọn riêng của Powertools Web và bản đọc-chỉ settings.json + metadata ai-providers.json.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    _meta: APP_ONLY_META
  },
  {
    name: 'app_update_preferences',
    title: 'Update Powertools Web Preferences',
    description: 'Lưu tùy chọn hiển thị riêng vào plugin_data/agy-powertools-mods-web-panel/preferences.json (không sửa Agy Powertools).',
    inputSchema: {
      type: 'object',
      properties: {
        patch: {
          type: 'object',
          description: 'Các khóa tùy chọn riêng cần lưu (defaultTab, overviewRange, currency, pricingMode, compactTable).'
        }
      },
      required: ['patch'],
      additionalProperties: false
    },
    _meta: APP_ONLY_META
  }
];

function resolvePanelHtml() {
  const overridePath = (process.env.POWERTOOLS_WEB_HTML || '').trim();
  const target = overridePath || join(__dirname, '..', 'ui', 'panel.html');
  return readFileSync(target, 'utf8');
}

function writeMessage(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function sendResult(id, result) {
  writeMessage({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message) {
  writeMessage({ jsonrpc: '2.0', id, error: { code, message } });
}

function formatOverviewSummary(data) {
  const k = data.kpis;
  return `Powertools Web Panel sẵn sàng (range=${data.range}, requests=${k.totalRequests}, tokens=${k.totalTokens}, cacheHit=${k.cacheHitPercent}%, costUsd=$${k.costUsd.toFixed(2)}).`;
}

function handleToolCall(params) {
  const name = typeof params?.name === 'string' ? params.name : '';
  const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

  switch (name) {
    case 'open_powertools_web_panel': {
      const prefs = readPreferences();
      const overview = getOverviewData({ range: args.range });
      const requestedTab = args.tab || prefs.defaultTab;
      const initialTab = ['overview', 'quota', 'requests', 'config'].includes(requestedTab)
        ? requestedTab
        : 'overview';
      return {
        content: [{ type: 'text', text: formatOverviewSummary(overview) }],
        structuredContent: {
          initialTab,
          overview
        }
      };
    }
    case 'app_get_overview': {
      const data = getOverviewData({
        range: args.range,
        source: args.source,
        model: args.model
      });
      return {
        content: [{ type: 'text', text: formatOverviewSummary(data) }],
        structuredContent: data
      };
    }
    case 'app_get_requests': {
      const data = getRequestsData({
        range: args.range,
        search: args.search,
        model: args.model,
        source: args.source,
        status: args.status,
        page: args.page,
        pageSize: args.pageSize
      });
      return {
        content: [
          {
            type: 'text',
            text: `Trang ${data.page}/${data.totalPages} (${data.totalCount} request).`
          }
        ],
        structuredContent: data
      };
    }
    case 'app_get_quota': {
      const data = getQuotaData();
      return {
        content: [
          {
            type: 'text',
            text: `Đã tải quota cho ${data.accounts.length} tài khoản.`
          }
        ],
        structuredContent: data
      };
    }
    case 'app_get_config': {
      const data = getConfigData();
      return {
        content: [
          {
            type: 'text',
            text: `Đã tải cấu hình (read-only settings.json + ${data.aiProviders.length} provider metadata).`
          }
        ],
        structuredContent: data
      };
    }
    case 'app_update_preferences': {
      const result = updatePreferences(args.patch);
      return {
        content: [
          {
            type: 'text',
            text: `Đã lưu ${result.updatedKeys.length} tùy chọn riêng của Powertools Web.`
          }
        ],
        structuredContent: result
      };
    }
    default:
      throw new Error(`Không tìm thấy tool: ${name}`);
  }
}

function dispatchMessage(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    sendError(null, -32600, 'Invalid Request');
    return;
  }
  const hasId = Object.hasOwn(msg, 'id') && msg.id !== undefined;
  const id = hasId ? msg.id : null;
  const method = typeof msg.method === 'string' ? msg.method : '';
  const params = msg.params && typeof msg.params === 'object' ? msg.params : {};

  if (!hasId) {
    return;
  }

  try {
    if (method === 'initialize') {
      const requestedVersion =
        typeof params.protocolVersion === 'string' && params.protocolVersion.trim()
          ? params.protocolVersion.trim()
          : '2025-11-25';
      sendResult(id, {
        protocolVersion: requestedVersion,
        capabilities: {
          tools: {},
          resources: {}
        },
        serverInfo: SERVER_INFO
      });
      return;
    }

    if (method === 'ping') {
      sendResult(id, {});
      return;
    }

    if (method === 'resources/list') {
      sendResult(id, {
        resources: [
          {
            uri: PANEL_URI,
            name: 'Powertools Web Panel',
            description: 'Giao diện web (MCP App) chỉ đọc cho thống kê, quota, lịch sử request và cấu hình Agy Powertools.',
            mimeType: PANEL_MIME,
            _meta: PANEL_RESOURCE_META
          }
        ]
      });
      return;
    }

    if (method === 'resources/read') {
      const uri = typeof params.uri === 'string' ? params.uri : '';
      if (uri !== PANEL_URI) {
        sendError(id, -32002, `Resource not found: ${uri}`);
        return;
      }
      const html = resolvePanelHtml();
      sendResult(id, {
        contents: [
          {
            uri: PANEL_URI,
            mimeType: PANEL_MIME,
            text: html,
            _meta: PANEL_RESOURCE_META
          }
        ]
      });
      return;
    }

    if (method === 'tools/list') {
      sendResult(id, { tools: TOOLS });
      return;
    }

    if (method === 'tools/call') {
      try {
        const result = handleToolCall(params);
        sendResult(id, result);
      } catch (err) {
        sendResult(id, {
          isError: true,
          content: [{ type: 'text', text: err?.message || String(err) }]
        });
      }
      return;
    }

    sendError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    sendError(id, -32603, err?.message || 'Internal error');
  }
}

function startStdio() {
  process.stdout.on('error', () => {});
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        sendError(null, -32700, 'Parse error');
        continue;
      }
      dispatchMessage(parsed);
    }
  });
  process.stdin.on('end', () => {
    const trailing = buffer.trim();
    if (trailing) {
      try {
        dispatchMessage(JSON.parse(trailing));
      } catch {
        sendError(null, -32700, 'Parse error');
      }
    }
    process.exit(0);
  });
  process.once('SIGINT', () => process.exit(0));
  process.once('SIGTERM', () => process.exit(0));
}

startStdio();
