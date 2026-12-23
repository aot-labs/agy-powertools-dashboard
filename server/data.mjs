import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const MOD_ID = 'agy-powertools-dashboard';

export const CURRENCY_META = Object.freeze({
  USD: { code: 'USD', symbol: '$', decimals: 2, fallback: 1, min: 1, max: 1, label: 'USD ($)' },
  VND: { code: 'VND', symbol: '₫', decimals: 0, fallback: 25400, min: 10000, max: 60000, label: 'VND (₫)' },
  CNY: { code: 'CNY', symbol: '¥', decimals: 2, fallback: 6.7, min: 3, max: 15, label: 'CNY (¥)' },
  HKD: { code: 'HKD', symbol: 'HK$', decimals: 2, fallback: 7.8, min: 4, max: 16, label: 'HKD (HK$)' },
  TWD: { code: 'TWD', symbol: 'NT$', decimals: 2, fallback: 32.5, min: 15, max: 65, label: 'TWD (NT$)' },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, fallback: 0.92, min: 0.4, max: 2.5, label: 'EUR (€)' },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, fallback: 0.79, min: 0.35, max: 2.0, label: 'GBP (£)' },
  JPY: { code: 'JPY', symbol: '¥', decimals: 0, fallback: 150, min: 50, max: 400, label: 'JPY (¥)' },
  KRW: { code: 'KRW', symbol: '₩', decimals: 0, fallback: 1380, min: 600, max: 3500, label: 'KRW (₩)' },
  THB: { code: 'THB', symbol: '฿', decimals: 2, fallback: 34.5, min: 15, max: 70, label: 'THB (฿)' },
  SGD: { code: 'SGD', symbol: 'S$', decimals: 2, fallback: 1.34, min: 0.6, max: 3.0, label: 'SGD (S$)' },
  CAD: { code: 'CAD', symbol: 'C$', decimals: 2, fallback: 1.38, min: 0.6, max: 3.0, label: 'CAD (C$)' },
  AUD: { code: 'AUD', symbol: 'A$', decimals: 2, fallback: 1.54, min: 0.7, max: 3.5, label: 'AUD (A$)' },
  BRL: { code: 'BRL', symbol: 'R$', decimals: 2, fallback: 5.8, min: 2, max: 15, label: 'BRL (R$)' },
  TRY: { code: 'TRY', symbol: '₺', decimals: 2, fallback: 34.5, min: 5, max: 200, label: 'TRY (₺)' },
  RUB: { code: 'RUB', symbol: '₽', decimals: 2, fallback: 96, min: 20, max: 400, label: 'RUB (₽)' }
});

export const DEFAULT_PREFERENCES = Object.freeze({
  defaultTab: 'overview',
  overviewRange: '',
  currency: '',
  pricingMode: '',
  compactTable: false
});

const VALID_TABS = new Set(['overview', 'quota', 'requests', 'config']);
const VALID_RANGES = new Set(['', 'weeklyQuota', 'today', '24h', '7d', '30d', 'all']);
const VALID_PRICING = new Set(['', 'standard', 'promo']);
const DAY_MS = 86_400_000;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SECRET_KEY_RE = /(?:password|token|secret|apikey|api_key|credential|cookie|passphrase|privatekey|private_key)$/i;

const jsonCache = new Map();
let ownDataDirOverride = '';

export function setOwnDataDir(dirPath) {
  ownDataDirOverride = typeof dirPath === 'string' ? dirPath.trim() : '';
}

export function resolvePowertoolsDataDir() {
  const fromEnv = (process.env.AGY_POWERTOOLS_DATA_DIR || '').trim();
  if (fromEnv) return fromEnv;
  return join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
}

export function resolvePowertoolsPluginDir() {
  const fromEnv = (process.env.AGY_POWERTOOLS_PLUGIN_DIR || '').trim();
  if (fromEnv) return fromEnv;
  return join(homedir(), '.gemini', 'config', 'plugins', 'agy-powertools');
}

export function resolveOwnDataDir() {
  if (ownDataDirOverride) return ownDataDirOverride;
  const fromEnv = (process.env.PLUGIN_DATA || '').trim();
  if (fromEnv) return fromEnv;
  return join(homedir(), '.gemini', 'antigravity', 'plugin_data', MOD_ID);
}

function getFileStat(filePath) {
  try {
    return statSync(filePath);
  } catch {
    return null;
  }
}

export function readJsonCached(filePath, fallback) {
  const st = getFileStat(filePath);
  if (!st || !st.isFile()) {
    jsonCache.delete(filePath);
    return fallback;
  }
  const hit = jsonCache.get(filePath);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) {
    return hit.value;
  }
  try {
    const raw = readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    jsonCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, value: parsed });
    return parsed;
  } catch {
    return fallback;
  }
}

function normalizePreferences(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const defaultTab = VALID_TABS.has(src.defaultTab) ? src.defaultTab : DEFAULT_PREFERENCES.defaultTab;
  const overviewRange = VALID_RANGES.has(src.overviewRange) ? src.overviewRange : '';
  const currency = typeof src.currency === 'string' && (src.currency === '' || Object.hasOwn(CURRENCY_META, src.currency))
    ? src.currency
    : '';
  const pricingMode = VALID_PRICING.has(src.pricingMode) ? src.pricingMode : '';
  const compactTable = Boolean(src.compactTable);
  return { defaultTab, overviewRange, currency, pricingMode, compactTable };
}

export function readPreferences() {
  const prefPath = join(resolveOwnDataDir(), 'preferences.json');
  return normalizePreferences(readJsonCached(prefPath, {}));
}

export function updatePreferences(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new Error('Tham số patch phải là object hợp lệ.');
  }
  const ownDir = resolveOwnDataDir();
  const prefPath = join(ownDir, 'preferences.json');
  if (!existsSync(ownDir)) {
    mkdirSync(ownDir, { recursive: true });
  }

  let current = {};
  try {
    if (existsSync(prefPath)) {
      const parsed = JSON.parse(readFileSync(prefPath, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) current = parsed;
    }
  } catch {
    current = {};
  }

  const candidate = { ...normalizePreferences(current) };
  const updatedKeys = [];
  for (const [k, v] of Object.entries(patch)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    if (!Object.hasOwn(DEFAULT_PREFERENCES, k)) continue;
    candidate[k] = v;
    updatedKeys.push(k);
  }

  const normalized = normalizePreferences(candidate);
  const tmpPath = `${prefPath}.tmp.${process.pid}.${randomBytes(4).toString('hex')}`;
  try {
    writeFileSync(tmpPath, JSON.stringify(normalized, null, 2) + '\n', 'utf8');
    renameSync(tmpPath, prefPath);
  } catch (err) {
    try {
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    } catch {}
    throw err;
  }

  jsonCache.delete(prefPath);
  return {
    ok: true,
    updatedKeys,
    preferencesPath: prefPath,
    preferences: normalized
  };
}

export function getRuntimeStatus() {
  const dataDir = resolvePowertoolsDataDir();
  const pluginDir = resolvePowertoolsPluginDir();
  let installedVersion = '';
  try {
    const manifest = readJsonCached(join(pluginDir, 'plugin.json'), null);
    if (typeof manifest?.version === 'string') installedVersion = manifest.version;
  } catch {}

  let activeSidecar = null;
  const runtimeDir = join(dataDir, 'runtime');
  try {
    if (existsSync(runtimeDir)) {
      const files = readdirSync(runtimeDir).filter(f => f.endsWith('.json'));
      let latestMtime = 0;
      for (const name of files) {
        const full = join(runtimeDir, name);
        const st = getFileStat(full);
        if (!st) continue;
        const info = readJsonCached(full, null);
        if (info && typeof info === 'object' && st.mtimeMs >= latestMtime) {
          latestMtime = st.mtimeMs;
          activeSidecar = {
            version: typeof info.version === 'string' ? info.version : '',
            port: Number.isFinite(Number(info.port)) ? Number(info.port) : null,
            updatedAtMs: Math.round(st.mtimeMs)
          };
        }
      }
    }
  } catch {}

  const usageStat = getFileStat(join(dataDir, 'usage-history-cache.json'));
  const quotaStat = getFileStat(join(dataDir, 'quota-snapshots.json'));
  const settingsStat = getFileStat(join(dataDir, 'settings.json'));

  return {
    powertoolsDataDir: dataDir,
    ownDataDir: resolveOwnDataDir(),
    dataDirExists: existsSync(dataDir),
    installedVersion,
    sidecarRunning: Boolean(activeSidecar),
    sidecarVersion: activeSidecar?.version || '',
    sidecarPort: activeSidecar?.port ?? null,
    usageUpdatedAtMs: usageStat ? Math.round(usageStat.mtimeMs) : null,
    usageFileSizeBytes: usageStat ? usageStat.size : 0,
    quotaUpdatedAtMs: quotaStat ? Math.round(quotaStat.mtimeMs) : null,
    settingsUpdatedAtMs: settingsStat ? Math.round(settingsStat.mtimeMs) : null
  };
}

function modelKey(label) {
  return String(label || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}

function canonicalRateModel(model) {
  return String(model || '').replace(/^gemini-4-(?=[a-z])/, 'gemini-');
}

function resolveRate(rate, pricingMode = 'standard', dateStr = new Date().toISOString().slice(0, 10)) {
  if (!rate || typeof rate !== 'object') return null;
  if (pricingMode === 'standard' && rate.until && rate.next && dateStr >= rate.until) {
    return {
      input: Number(rate.next.input) || 0,
      output: Number(rate.next.output) || 0,
      cache: Number(rate.next.cache ?? rate.cache) || 0,
      cacheWrite: Number(rate.next.cacheWrite ?? rate.cacheWrite) || 0
    };
  }
  return {
    input: Number(rate.input) || 0,
    output: Number(rate.output) || 0,
    cache: Number(rate.cache ?? rate.input) || 0,
    cacheWrite: Number(rate.cacheWrite) || 0
  };
}

function buildRateIndex(rates) {
  const map = new Map();
  const list = [];
  if (!Array.isArray(rates)) return { map, list };
  for (const r of rates) {
    if (!r || typeof r.model !== 'string' || !r.model.trim()) continue;
    const key = modelKey(r.model);
    if (!key) continue;
    map.set(key, r);
    const canon = canonicalRateModel(key);
    if (canon !== key && !map.has(canon)) map.set(canon, r);
    list.push({ key, rate: r });
  }
  list.sort((a, b) => b.key.length - a.key.length);
  return { map, list };
}

function findRateForRequest(req, rateIndex) {
  const candidates = [];
  if (req.responseModel) candidates.push(String(req.responseModel));
  if (req.model) candidates.push(String(req.model));
  for (const raw of candidates) {
    const key = modelKey(raw);
    if (!key) continue;
    if (rateIndex.map.has(key)) return rateIndex.map.get(key);
    const canon = canonicalRateModel(key);
    if (rateIndex.map.has(canon)) return rateIndex.map.get(canon);
    for (const entry of rateIndex.list) {
      if (key.startsWith(entry.key) || canon.startsWith(entry.key)) {
        return entry.rate;
      }
    }
  }
  return null;
}

export function estimateRequestCost(req, rateIndex, pricingMode = 'standard', dateStr) {
  const matched = findRateForRequest(req, rateIndex);
  const resolved = resolveRate(matched, pricingMode, dateStr);
  if (!resolved) return { costUsd: 0, cacheSavingsUsd: 0, priced: false };

  const inTok = Math.max(0, Number(req.inputTokens) || 0);
  const cacheTok = Math.max(0, Number(req.cacheReadTokens) || 0);
  const outTok = Math.max(0, Number(req.outputTokens) || 0);
  const cacheWriteTok = Math.max(0, Number(req.cacheWriteTokens) || 0);

  const costUsd =
    (inTok * resolved.input +
      cacheTok * resolved.cache +
      outTok * resolved.output +
      cacheWriteTok * resolved.cacheWrite) /
    1_000_000;

  const cacheSavingsUsd = Math.max(0, (cacheTok * (resolved.input - resolved.cache)) / 1_000_000);
  return { costUsd, cacheSavingsUsd, priced: true };
}

function isAuxRequest(req) {
  return (
    req?.kind === 'compaction' ||
    req?.role === 'compaction' ||
    req?.kind === 'checkpoint' ||
    req?.role === 'checkpoint'
  );
}

function getEffectiveModelName(req) {
  const r = typeof req?.responseModel === 'string' ? req.responseModel.trim() : '';
  if (r) return r;
  const m = typeof req?.model === 'string' ? req.model.trim() : '';
  return m || 'unknown';
}

function findWeeklyResetMs(snapshots, now) {
  if (!snapshots || typeof snapshots !== 'object') return null;
  let fallbackReset = null;
  for (const snap of Object.values(snapshots)) {
    const buckets = Array.isArray(snap?.buckets) ? snap.buckets : [];
    for (const b of buckets) {
      const reset = Number(b?.resetTimeMs ?? b?.resetAt);
      if (!Number.isFinite(reset) || reset <= now) continue;
      if (b?.bucketId === 'gemini-weekly') return reset;
      if (b?.window === 'weekly' && fallbackReset === null) fallbackReset = reset;
    }
  }
  return fallbackReset;
}

export function resolveRangeBounds(range = 'weeklyQuota', snapshots = null, now = Date.now()) {
  const key = String(range || 'weeklyQuota');
  if (key === 'all') return { range: 'all', startMs: 0, endMs: now };
  if (key === 'today') {
    const d = new Date(now);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return { range: 'today', startMs: start, endMs: now };
  }
  if (key === '24h') return { range: '24h', startMs: now - DAY_MS, endMs: now };
  if (key === '7d') return { range: '7d', startMs: now - 7 * DAY_MS, endMs: now };
  if (key === '30d') return { range: '30d', startMs: now - 30 * DAY_MS, endMs: now };
  const weeklyReset = findWeeklyResetMs(snapshots, now);
  if (weeklyReset) {
    return { range: 'weeklyQuota', startMs: weeklyReset - 7 * DAY_MS, endMs: now, resetTimeMs: weeklyReset };
  }
  return { range: 'weeklyQuota', startMs: now - 7 * DAY_MS, endMs: now };
}

function readCoreFiles() {
  const dataDir = resolvePowertoolsDataDir();
  const usage = readJsonCached(join(dataDir, 'usage-history-cache.json'), []);
  const snapshots = readJsonCached(join(dataDir, 'quota-snapshots.json'), {});
  const pricing = readJsonCached(join(dataDir, 'pricing.json'), { rates: [] });
  const settings = readJsonCached(join(dataDir, 'settings.json'), {});
  const samples = readJsonCached(join(dataDir, 'quota-samples.json'), []);
  const timeline = readJsonCached(join(dataDir, 'account-timeline.json'), []);
  const preferences = readPreferences();
  return {
    dataDir,
    usage: Array.isArray(usage) ? usage : [],
    snapshots: snapshots && typeof snapshots === 'object' ? snapshots : {},
    rates: Array.isArray(pricing?.rates) ? pricing.rates : [],
    settings: settings && typeof settings === 'object' ? settings : {},
    samples: Array.isArray(samples) ? samples : [],
    timeline: Array.isArray(timeline) ? timeline : [],
    preferences
  };
}

function normalizeLanguage(raw) {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim().replaceAll('_', '-').toLowerCase();
  if (!clean) return undefined;
  if (clean === 'vi' || clean.startsWith('vi-')) return 'vi';
  if (clean === 'zh' || clean === 'zh-cn' || clean.startsWith('zh-hans') || clean.startsWith('zh-sg')) {
    return 'zh-CN';
  }
  if (clean === 'en' || clean.startsWith('en-')) return 'en';
  return undefined;
}

function effectiveDisplayPrefs(settings, preferences) {
  const pricingMode = (preferences.pricingMode || settings.pricingMode) === 'promo' ? 'promo' : 'standard';
  const rawCur = preferences.currency || settings.currency;
  const currency = Object.hasOwn(CURRENCY_META, rawCur) ? rawCur : 'USD';
  const defaultRange = preferences.overviewRange || settings.overviewRange || 'weeklyQuota';
  const language = normalizeLanguage(settings.language) || 'vi';
  return { pricingMode, currency, currencyMeta: CURRENCY_META[currency] || CURRENCY_META.USD, defaultRange, language };
}

function buildQuotaPreview(snapshots) {
  const out = [];
  for (const [key, snap] of Object.entries(snapshots)) {
    const email = typeof snap?.email === 'string' ? snap.email : key;
    const buckets = Array.isArray(snap?.buckets) ? snap.buckets : [];
    for (const b of buckets) {
      const pct = Number.isFinite(Number(b?.remainingPercent))
        ? Number(b.remainingPercent)
        : Number.isFinite(Number(b?.remainingFraction))
          ? Math.round(Number(b.remainingFraction) * 1000) / 10
          : null;
      out.push({
        email,
        groupName: b?.groupName || b?.groupKey || '',
        bucketId: b?.bucketId || '',
        window: b?.window || '',
        remainingPercent: pct,
        resetTimeMs: Number.isFinite(Number(b?.resetTimeMs ?? b?.resetAt))
          ? Number(b.resetTimeMs ?? b.resetAt)
          : null
      });
    }
  }
  return out;
}

function localDateKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getOverviewData({ range, source, model } = {}) {
  const { usage, snapshots, rates, settings, preferences } = readCoreFiles();
  const now = Date.now();
  const eff = effectiveDisplayPrefs(settings, preferences);
  const bounds = resolveRangeBounds(range || eff.defaultRange, snapshots, now);
  const dateStr = new Date(now).toISOString().slice(0, 10);
  const rateIndex = buildRateIndex(rates);

  const sourceSet = new Set();
  const modelSet = new Set();
  const sourceFilter = typeof source === 'string' && source.trim() && source !== 'all' ? source.trim() : '';
  const modelFilter = typeof model === 'string' && model.trim() && model !== 'all' ? model.trim() : '';

  let totalRequests = 0;
  let successRequests = 0;
  let errorRequests = 0;
  let inputTokens = 0;
  let cacheReadTokens = 0;
  let outputTokens = 0;
  let thinkingTokens = 0;
  let totalCostUsd = 0;
  let totalCacheSavingsUsd = 0;
  let ttftSum = 0;
  let ttftCount = 0;
  let tpsSum = 0;
  let tpsCount = 0;
  let streamOutTotal = 0;
  let streamDurTotal = 0;

  const modelMap = new Map();
  const projectMap = new Map();
  const dailyMap = new Map();

  for (let i = 0; i < usage.length; i++) {
    const req = usage[i];
    if (!req || typeof req !== 'object') continue;
    if (isAuxRequest(req)) continue;

    const ts = Number(req.timestampMs);
    if (!Number.isFinite(ts) || ts < bounds.startMs) continue;

    const reqSource = typeof req.source === 'string' && req.source.trim() ? req.source.trim() : 'app';
    const effModel = getEffectiveModelName(req);
    sourceSet.add(reqSource);
    modelSet.add(effModel);

    if (sourceFilter && reqSource !== sourceFilter) continue;
    if (modelFilter && effModel !== modelFilter) continue;

    const inTok = Math.max(0, Number(req.inputTokens) || 0);
    const cacheTok = Math.max(0, Number(req.cacheReadTokens) || 0);
    const outTok = Math.max(0, Number(req.outputTokens) || 0);
    const thinkTok = Math.max(0, Number(req.thinkingTokens) || 0);
    const reqTotalTok = inTok + cacheTok + outTok;

    const { costUsd, cacheSavingsUsd } = estimateRequestCost(req, rateIndex, eff.pricingMode, dateStr);
    const isErr = req.status === 'error' || (typeof req.error === 'string' && req.error.trim().length > 0);

    totalRequests += 1;
    if (isErr) errorRequests += 1;
    else successRequests += 1;

    inputTokens += inTok;
    cacheReadTokens += cacheTok;
    outputTokens += outTok;
    thinkingTokens += thinkTok;
    totalCostUsd += costUsd;
    totalCacheSavingsUsd += cacheSavingsUsd;

    const ttft = Number(req.ttftMs);
    if (Number.isFinite(ttft) && ttft > 0 && ttft < 600_000) {
      ttftSum += ttft;
      ttftCount += 1;
    }

    const tps = Number(req.tps);
    if (req.tpsMode === 'stream' && Number.isFinite(tps) && tps > 0 && tps < 5000) {
      tpsSum += tps;
      tpsCount += 1;
    }
    const streamDur = Number(req.streamingMs);
    if (req.tpsMode === 'stream' && outTok > 0 && Number.isFinite(streamDur) && streamDur > 0) {
      streamOutTotal += outTok;
      streamDurTotal += streamDur;
    }

    let mEntry = modelMap.get(effModel);
    if (!mEntry) {
      mEntry = {
        model: effModel,
        requests: 0,
        errorRequests: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        costUsd: 0,
        ttftSum: 0,
        ttftCount: 0,
        streamOut: 0,
        streamDur: 0
      };
      modelMap.set(effModel, mEntry);
    }
    mEntry.requests += 1;
    if (isErr) mEntry.errorRequests += 1;
    mEntry.inputTokens += inTok;
    mEntry.cacheReadTokens += cacheTok;
    mEntry.outputTokens += outTok;
    mEntry.totalTokens += reqTotalTok;
    mEntry.costUsd += costUsd;
    if (Number.isFinite(ttft) && ttft > 0 && ttft < 600_000) {
      mEntry.ttftSum += ttft;
      mEntry.ttftCount += 1;
    }
    if (req.tpsMode === 'stream' && outTok > 0 && Number.isFinite(streamDur) && streamDur > 0) {
      mEntry.streamOut += outTok;
      mEntry.streamDur += streamDur;
    }

    const projectName = typeof req.projectName === 'string' && req.projectName.trim() ? req.projectName.trim() : '(không rõ)';
    let pEntry = projectMap.get(projectName);
    if (!pEntry) {
      pEntry = { project: projectName, requests: 0, totalTokens: 0, costUsd: 0, errorRequests: 0 };
      projectMap.set(projectName, pEntry);
    }
    pEntry.requests += 1;
    pEntry.totalTokens += reqTotalTok;
    pEntry.costUsd += costUsd;
    if (isErr) pEntry.errorRequests += 1;

    const dayKey = localDateKey(ts);
    let dEntry = dailyMap.get(dayKey);
    if (!dEntry) {
      dEntry = { date: dayKey, requests: 0, tokens: 0, costUsd: 0, errors: 0 };
      dailyMap.set(dayKey, dEntry);
    }
    dEntry.requests += 1;
    dEntry.tokens += reqTotalTok;
    dEntry.costUsd += costUsd;
    if (isErr) dEntry.errors += 1;
  }

  const totalTokens = inputTokens + cacheReadTokens + outputTokens;
  const promptTokens = inputTokens + cacheReadTokens;
  const cacheHitPercent = promptTokens > 0 ? Math.round((cacheReadTokens / promptTokens) * 1000) / 10 : 0;
  const avgTtftMs = ttftCount > 0 ? Math.round(ttftSum / ttftCount) : 0;
  const avgStreamTps =
    streamDurTotal > 0
      ? Math.round((streamOutTotal / (streamDurTotal / 1000)) * 10) / 10
      : tpsCount > 0
        ? Math.round((tpsSum / tpsCount) * 10) / 10
        : 0;

  const models = [...modelMap.values()]
    .map(m => {
      const pTok = m.inputTokens + m.cacheReadTokens;
      return {
        model: m.model,
        requests: m.requests,
        errorRequests: m.errorRequests,
        totalTokens: m.totalTokens,
        inputTokens: m.inputTokens,
        cacheReadTokens: m.cacheReadTokens,
        outputTokens: m.outputTokens,
        tokenShare: totalTokens > 0 ? Math.round((m.totalTokens / totalTokens) * 1000) / 10 : 0,
        costUsd: Math.round(m.costUsd * 10000) / 10000,
        costShare: totalCostUsd > 0 ? Math.round((m.costUsd / totalCostUsd) * 1000) / 10 : 0,
        cacheHitPercent: pTok > 0 ? Math.round((m.cacheReadTokens / pTok) * 1000) / 10 : 0,
        avgTtftMs: m.ttftCount > 0 ? Math.round(m.ttftSum / m.ttftCount) : 0,
        avgTps: m.streamDur > 0 ? Math.round((m.streamOut / (m.streamDur / 1000)) * 10) / 10 : 0
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens)
    .slice(0, 25);

  const projects = [...projectMap.values()]
    .map(p => ({
      project: p.project,
      requests: p.requests,
      totalTokens: p.totalTokens,
      costUsd: Math.round(p.costUsd * 10000) / 10000,
      errorRequests: p.errorRequests,
      tokenShare: totalTokens > 0 ? Math.round((p.totalTokens / totalTokens) * 1000) / 10 : 0
    }))
    .sort((a, b) => b.totalTokens - a.totalTokens)
    .slice(0, 15);

  const daily = [...dailyMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30)
    .map(d => ({
      date: d.date,
      requests: d.requests,
      tokens: d.tokens,
      costUsd: Math.round(d.costUsd * 10000) / 10000,
      errors: d.errors
    }));

  return {
    range: bounds.range,
    rangeStartMs: bounds.startMs,
    rangeEndMs: bounds.endMs,
    resetTimeMs: bounds.resetTimeMs || null,
    activeFilters: {
      source: sourceFilter || 'all',
      model: modelFilter || 'all'
    },
    filters: {
      sources: [...sourceSet].sort(),
      models: [...modelSet].sort()
    },
    currency: eff.currency,
    currencyMeta: eff.currencyMeta,
    pricingMode: eff.pricingMode,
    language: eff.language,
    preferences,
    totalRecordsInCache: usage.length,
    kpis: {
      totalRequests,
      successRequests,
      errorRequests,
      successRate: totalRequests > 0 ? Math.round((successRequests / totalRequests) * 1000) / 10 : 0,
      inputTokens,
      cacheReadTokens,
      outputTokens,
      thinkingTokens,
      totalTokens,
      cacheHitPercent,
      costUsd: Math.round(totalCostUsd * 10000) / 10000,
      cacheSavingsUsd: Math.round(totalCacheSavingsUsd * 10000) / 10000,
      avgTtftMs,
      avgStreamTps
    },
    daily,
    models,
    projects,
    quotaPreview: buildQuotaPreview(snapshots),
    runtime: getRuntimeStatus()
  };
}

export function getRequestsData({ range, search, model, source, status, page, pageSize } = {}) {
  const { usage, snapshots, rates, settings, preferences } = readCoreFiles();
  const now = Date.now();
  const eff = effectiveDisplayPrefs(settings, preferences);
  const bounds = resolveRangeBounds(range || '7d', snapshots, now);
  const dateStr = new Date(now).toISOString().slice(0, 10);
  const rateIndex = buildRateIndex(rates);

  const q = typeof search === 'string' ? search.trim().toLowerCase() : '';
  const modelFilter = typeof model === 'string' && model.trim() && model !== 'all' ? model.trim() : '';
  const sourceFilter = typeof source === 'string' && source.trim() && source !== 'all' ? source.trim() : '';
  const statusFilter = typeof status === 'string' && status.trim() && status !== 'all' ? status.trim() : '';

  const clampedPageSize = Math.min(100, Math.max(10, Number.parseInt(pageSize, 10) || 50));
  const requestedPage = Math.max(1, Number.parseInt(page, 10) || 1);

  const modelSet = new Set();
  const sourceSet = new Set();
  const matched = [];

  for (let i = 0; i < usage.length; i++) {
    const req = usage[i];
    if (!req || typeof req !== 'object') continue;
    const ts = Number(req.timestampMs);
    if (!Number.isFinite(ts) || ts < bounds.startMs) continue;

    const effModel = getEffectiveModelName(req);
    const reqSource = typeof req.source === 'string' && req.source.trim() ? req.source.trim() : 'app';
    modelSet.add(effModel);
    sourceSet.add(reqSource);

    if (modelFilter && effModel !== modelFilter) continue;
    if (sourceFilter && reqSource !== sourceFilter) continue;

    const isErr = req.status === 'error' || (typeof req.error === 'string' && req.error.trim().length > 0);
    if (statusFilter === 'error' && !isErr) continue;
    if (statusFilter === 'success' && isErr) continue;

    if (q) {
      const hay = `${effModel} ${req.model || ''} ${req.projectName || ''} ${req.conversationId || ''} ${req.role || ''} ${req.error || ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }

    matched.push(req);
  }

  matched.sort((a, b) => Number(b.timestampMs) - Number(a.timestampMs));
  const totalCount = matched.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / clampedPageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const startIdx = (safePage - 1) * clampedPageSize;
  const slice = matched.slice(startIdx, startIdx + clampedPageSize);

  const items = slice.map(req => {
    const { costUsd } = estimateRequestCost(req, rateIndex, eff.pricingMode, dateStr);
    const inTok = Math.max(0, Number(req.inputTokens) || 0);
    const cacheTok = Math.max(0, Number(req.cacheReadTokens) || 0);
    const outTok = Math.max(0, Number(req.outputTokens) || 0);
    const pTok = inTok + cacheTok;
    const isErr = req.status === 'error' || (typeof req.error === 'string' && req.error.trim().length > 0);
    return {
      id: req.id || `${req.conversationId || 'req'}-${req.stepIndex ?? ''}-${req.timestampMs}`,
      timestampMs: Number(req.timestampMs) || 0,
      model: req.model || '',
      responseModel: req.responseModel || '',
      effectiveModel: getEffectiveModelName(req),
      source: req.source || 'app',
      role: req.role || '',
      projectName: req.projectName || '',
      conversationId: req.conversationId || '',
      stepIndex: Number.isFinite(Number(req.stepIndex)) ? Number(req.stepIndex) : null,
      inputTokens: inTok,
      cacheReadTokens: cacheTok,
      outputTokens: outTok,
      thinkingTokens: Math.max(0, Number(req.thinkingTokens) || 0),
      responseTokens: Math.max(0, Number(req.responseTokens) || 0),
      cacheHitPercent: Number.isFinite(Number(req.cacheHitPercent))
        ? Math.round(Number(req.cacheHitPercent) * 10) / 10
        : pTok > 0
          ? Math.round((cacheTok / pTok) * 1000) / 10
          : 0,
      ttftMs: Math.round(Number(req.ttftMs) || 0),
      streamingMs: Math.round(Number(req.streamingMs) || 0),
      durationMs: Math.round(Number(req.durationMs) || 0),
      tps: Number.isFinite(Number(req.tps)) ? Math.round(Number(req.tps) * 10) / 10 : 0,
      tpsMode: req.tpsMode || '',
      status: isErr ? 'error' : 'success',
      error: typeof req.error === 'string' ? req.error.slice(0, 400) : '',
      retries: Number(req.retries) || 0,
      costUsd: Math.round(costUsd * 100000) / 100000
    };
  });

  return {
    range: bounds.range,
    page: safePage,
    pageSize: clampedPageSize,
    totalCount,
    totalPages,
    currency: eff.currency,
    currencyMeta: eff.currencyMeta,
    pricingMode: eff.pricingMode,
    language: eff.language,
    filters: {
      models: [...modelSet].sort(),
      sources: [...sourceSet].sort()
    },
    items
  };
}

function downsampleCheckpoints(checkpoints, maxPoints = 40) {
  if (!Array.isArray(checkpoints) || checkpoints.length === 0) return [];
  const valid = checkpoints
    .filter(c => c && Number.isFinite(Number(c.atMs)) && Number.isFinite(Number(c.fraction)))
    .map(c => ({
      atMs: Math.round(Number(c.atMs)),
      remainingPercent: Math.round(Math.max(0, Math.min(1, Number(c.fraction))) * 1000) / 10,
      observedCost: Math.round((Number(c.observedCost) || 0) * 1000) / 1000,
      observedTokens: Math.round(Number(c.observedTokens) || 0),
      observedRequests: Math.round(Number(c.observedRequests) || 0)
    }));
  if (valid.length <= maxPoints) return valid;
  const result = [];
  const step = (valid.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    const idx = i === maxPoints - 1 ? valid.length - 1 : Math.round(i * step);
    result.push(valid[idx]);
  }
  return result;
}

export function getQuotaData() {
  const { snapshots, samples, timeline, settings, preferences } = readCoreFiles();
  const eff = effectiveDisplayPrefs(settings, preferences);

  const accounts = Object.entries(snapshots).map(([key, snap]) => ({
    email: typeof snap?.email === 'string' ? snap.email : key,
    observedAt: Number.isFinite(Number(snap?.observedAt)) ? Number(snap.observedAt) : null,
    groups: Array.isArray(snap?.groups)
      ? snap.groups.map(g => ({
          displayName: g?.displayName || '',
          buckets: Array.isArray(g?.buckets)
            ? g.buckets.map(b => ({
                bucketId: b?.bucketId || '',
                window: b?.window || '',
                remainingPercent: Number.isFinite(Number(b?.remainingPercent))
                  ? Number(b.remainingPercent)
                  : Number.isFinite(Number(b?.remainingFraction))
                    ? Math.round(Number(b.remainingFraction) * 1000) / 10
                    : null,
                resetTimeMs: Number.isFinite(Number(b?.resetTimeMs ?? b?.resetAt))
                  ? Number(b.resetTimeMs ?? b.resetAt)
                  : null
              }))
            : []
        }))
      : [],
    buckets: Array.isArray(snap?.buckets)
      ? snap.buckets.map(b => ({
          groupName: b?.groupName || '',
          groupKey: b?.groupKey || '',
          bucketId: b?.bucketId || '',
          window: b?.window || '',
          remainingPercent: Number.isFinite(Number(b?.remainingPercent))
            ? Number(b.remainingPercent)
            : Number.isFinite(Number(b?.remainingFraction))
              ? Math.round(Number(b.remainingFraction) * 1000) / 10
              : null,
          resetTimeMs: Number.isFinite(Number(b?.resetTimeMs ?? b?.resetAt))
            ? Number(b.resetTimeMs ?? b.resetAt)
            : null
        }))
      : []
  }));

  const latestById = new Map();
  for (const s of samples) {
    if (!s || typeof s !== 'object' || !s.id) continue;
    const prev = latestById.get(s.id);
    const sLast = Number(s.lastAt ?? s.resetTimeMs ?? 0);
    const prevLast = prev ? Number(prev.lastAt ?? prev.resetTimeMs ?? 0) : -1;
    const preferActive = Boolean(s.active) && !prev?.active;
    if (!prev || preferActive || (Boolean(s.active) === Boolean(prev.active) && sLast >= prevLast)) {
      latestById.set(s.id, s);
    }
  }

  const burnCurves = {};
  for (const [id, s] of latestById.entries()) {
    burnCurves[id] = {
      id,
      active: Boolean(s.active),
      resetTimeMs: Number.isFinite(Number(s.resetTimeMs)) ? Number(s.resetTimeMs) : null,
      lastAt: Number.isFinite(Number(s.lastAt)) ? Number(s.lastAt) : null,
      points: downsampleCheckpoints(s.checkpoints, 40)
    };
  }

  return {
    nowMs: Date.now(),
    currency: eff.currency,
    currencyMeta: eff.currencyMeta,
    language: eff.language,
    accounts,
    burnCurves,
    timeline: timeline.slice(-20)
  };
}

function redactSettings(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    if (SECRET_KEY_RE.test(k) && typeof v === 'string' && v.length > 0) {
      out[k] = '••••••••';
    } else {
      out[k] = v;
    }
  }
  return out;
}

function readAiProvidersMetadata(dataDir) {
  const raw = readJsonCached(join(dataDir, 'ai-providers.json'), null);
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.providers) ? raw.providers : [];
  return list
    .filter(p => p && typeof p === 'object')
    .slice(0, 50)
    .map(p => ({
      id: typeof p.id === 'string' ? p.id : '',
      name: typeof p.name === 'string' ? p.name : '',
      protocol: typeof p.protocol === 'string' ? p.protocol : '',
      baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl : '',
      models: Array.isArray(p.models)
        ? p.models.slice(0, 50).map(m => (typeof m === 'string' ? m : (typeof m?.id === 'string' ? m.id : (typeof m?.name === 'string' ? m.name : '')))).filter(Boolean)
        : []
    }));
}

export function getConfigData() {
  const dataDir = resolvePowertoolsDataDir();
  const settingsPath = join(dataDir, 'settings.json');
  const rawSettings = readJsonCached(settingsPath, {});
  const preferencesPath = join(resolveOwnDataDir(), 'preferences.json');
  return {
    language: normalizeLanguage(rawSettings?.language) || 'vi',
    preferences: readPreferences(),
    preferencesPath,
    powertoolsSettingsPath: settingsPath,
    powertoolsSettingsExists: existsSync(settingsPath),
    powertoolsSettings: redactSettings(rawSettings),
    aiProviders: readAiProvidersMetadata(dataDir),
    runtime: getRuntimeStatus()
  };
}
