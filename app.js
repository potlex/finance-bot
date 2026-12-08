'use strict';

/* =========================================================
   Финансы + Доставка + Авто — Telegram Mini App (Vanilla JS)
   ========================================================= */

/* ---------- 1. Конфигурация ---------- */
const CONFIG = {
  DEFAULT_CURRENCY: 'BYN',
  DEFAULT_FUEL_PRICE: 2.46,
  DEFAULT_GOOD_RATE: 12,
  DEFAULT_AMORT_RATE: 0.15, // BYN за 1 км
  TAX_RATE: 0.13,
  NORMAL_RATE_FACTOR: 0.7,
  CHUNK_LIMIT: 3900,
  LOCAL_PREFIX: 'fd_',
  PAGE_SIZE: 50,
  MAX_CUSTOM_CATS: 30,
};

const CAR_COLORS = [
  { name: 'Черный', hex: '#1e293b' },
  { name: 'Белый', hex: '#f8fafc' },
  { name: 'Серебристый', hex: '#cbd5e1' },
  { name: 'Серый', hex: '#64748b' },
  { name: 'Синий', hex: '#2563eb' },
  { name: 'Красный', hex: '#dc2626' },
  { name: 'Зеленый', hex: '#059669' },
  { name: 'Бежевый', hex: '#d6d3d1' },
];

const DEFAULT_CATEGORIES = [
  { name: 'Еда', emoji: '🍔' },
  { name: 'Транспорт', emoji: '🚌' },
  { name: 'Топливо', emoji: '⛽' },
  { name: 'Авто / ТО', emoji: '🔧' },
  { name: 'Жилье', emoji: '🏠' },
  { name: 'Связь', emoji: '📱' },
  { name: 'Здоровье', emoji: '💊' },
  { name: 'Развлечения', emoji: '🎮' },
  { name: 'Доставка', emoji: '🛵' },
  { name: 'Зарплата', emoji: '💼' },
  { name: 'Кредит', emoji: '💳' },
  { name: 'Прочее', emoji: '📦' },
];

const PAYOUT = { FIRST_DAY: 3, LAST_DAY: 4 };

const CATEGORY_KEYWORDS = {
  'Зарплата': ['зарплат', 'зп', 'аванс', 'преми', 'оклад'],
  'Кредит': ['кредит', 'рассрочк', 'займ', 'заем', 'заём', 'долг', 'платеж', 'платёж'],
  'Еда': ['кофе', 'кафе', 'еда', 'еду', 'еды', 'едой', 'поесть', 'покуш', 'обед', 'ужин', 'завтрак', 'перекус', 'продукт', 'магазин', 'супермаркет',
    'ресторан', 'пицц', 'шаурм', 'бургер', 'суши', 'хлеб', 'молок', 'чай', 'булк', 'евроопт', 'гиппо',
    'соседи', 'санта', 'корона', 'макдон', 'kfc', 'вкусно', 'столов', 'фрукт', 'овощ', 'мяс'],
  'Авто / ТО': ['масло', 'фильтр', 'то', 'сервис', 'сто', 'шиномонтаж', 'ремонт', 'запчаст', 'колодк', 'свеч', 'антифриз', 'грм'],
  'Транспорт': ['такси', 'метро', 'автобус', 'троллейбус', 'трамвай', 'маршрутк', 'проезд', 'транспорт',
    'билет', 'парковк', 'мойк', 'автомойк', 'поезд', 'электричк', 'каршер'],
  'Топливо': ['бензин', 'топлив', 'заправк', 'азс', 'дизел', 'солярк', 'аи-', 'белоруснефть', 'лукойл', 'газпромнефть'],
  'Жилье': ['аренд', 'квартир', 'коммунал', 'жкх', 'жку', 'свет', 'электричеств', 'отоплен', 'жиль', 'ипотек'],
  'Связь': ['связь', 'телефон', 'мобил', 'интернет', 'а1', 'a1', 'мтс', 'mts', 'life', 'лайф', 'сотов'],
  'Здоровье': ['аптек', 'лекарств', 'таблет', 'врач', 'клиник', 'здоров', 'стомат', 'зуб', 'анализ', 'больниц', 'витамин'],
  'Развлечения': ['кино', 'развлеч', 'игр', 'бар', 'клуб', 'концерт', 'театр', 'подписк', 'netflix', 'spotify',
    'steam', 'боулинг', 'отдых'],
  'Доставка': ['доставк', 'смен', 'курьер', 'яндекс', 'wolt', 'чаевые'],
};

const INCOME_WORDS = ['зарплат', 'зп', 'аванс', 'преми', 'доход', 'кэшбэк', 'кешбэк', 'кешбек', 'возврат'];

/* ---------- 2. Telegram WebApp ---------- */
const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
const inTelegram = !!(tg && tg.initData);

function tgVersion(v) {
  return !!(inTelegram && typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast(v));
}

function haptic(style = 'light') {
  try { if (tgVersion('6.1')) tg.HapticFeedback.impactOccurred(style); } catch (e) { /* noop */ }
}

function hapticNotify(type) {
  try { if (tgVersion('6.1')) tg.HapticFeedback.notificationOccurred(type); } catch (e) { /* noop */ }
}

function tgConfirm(message) {
  return new Promise((resolve) => {
    if (tgVersion('6.2')) {
      try { tg.showConfirm(message, (ok) => resolve(!!ok)); return; } catch (e) { /* фолбэк */ }
    }
    resolve(window.confirm(message));
  });
}

function tgAlert(message) {
  return new Promise((resolve) => {
    if (tgVersion('6.2')) {
      try { tg.showAlert(message, () => resolve()); return; } catch (e) { /* фолбэк */ }
    }
    window.alert(message);
    resolve();
  });
}

function tgPopup(params, fallback) {
  return new Promise((resolve) => {
    if (tgVersion('6.2')) {
      try { tg.showPopup(params, (id) => resolve(id || null)); return; } catch (e) { /* фолбэк */ }
    }
    resolve(fallback());
  });
}

/* ---------- 3. Утилиты ---------- */
const $ = (id) => document.getElementById(id);
const pad2 = (n) => String(n).padStart(2, '0');
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function parseNum(v) {
  const s = String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.');
  if (s === '') return NaN;
  return Number(s);
}

const NF2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NFX = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const NF0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const NF3 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });
const NFP = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

const cur = () => state.settings.currency || CONFIG.DEFAULT_CURRENCY;

function money(n, opts = {}) {
  const v = round2(n);
  const prefix = v < 0 ? '−' : (opts.sign && v > 0 ? '+' : '');
  return `${prefix}${NF2.format(Math.abs(v))} ${cur()}`;
}
const num = (n) => NFX.format(round2(n));
const kmFmt = (n) => NF0.format(Math.round(Number(n) || 0));
const litersFmt = (n) => `${NF3.format(Math.round((Number(n) || 0) * 1000) / 1000)} л`;
const priceFmt = (n) => NFP.format(Number(n) || 0);

const toISODate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayISO = () => toISODate(new Date());
const currentMonthKey = () => todayISO().slice(0, 7);
const isISODate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s) => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);

function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function humanDate(iso) {
  if (!isISODate(iso)) return iso || '';
  if (iso === todayISO()) return 'Сегодня';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === toISODate(y)) return 'Вчера';
  const d = parseISO(iso);
  const opts = { day: 'numeric', month: 'long' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('ru-RU', opts);
}

const monthName = () => new Date().toLocaleDateString('ru-RU', { month: 'long' });

function timeToMin(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function shiftMinutes(start, end) {
  const a = timeToMin(start);
  const b = timeToMin(end);
  if (a == null || b == null) return 0;
  let d = b - a;
  if (d <= 0) d += 24 * 60;
  return d;
}

function fmtDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

function fmtDurationExact(min) {
  return `${Math.floor(min / 60)} ч ${min % 60} мин`;
}

function fullDate(iso) {
  if (!isISODate(iso)) return iso || '';
  const s = parseISO(iso).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- 4. Состояние ---------- */
function defaultSettings() {
  return {
    currency: CONFIG.DEFAULT_CURRENCY,
    fuelPrice: CONFIG.DEFAULT_FUEL_PRICE,
    goodRate: CONFIG.DEFAULT_GOOD_RATE,
    amortRate: CONFIG.DEFAULT_AMORT_RATE,
    consumption: null,
    lastStart: '',
    lastEnd: '',
    customCats: [],
  };
}

function defaultCar() {
  return {
    brand: '',
    model: '',
    gen: '',
    year: '',
    engine: '',
    color: '#64748b',
    odometer: 0,
    autoAddShiftKm: true,
    lastServiceOdo: 0,
    lastServiceDate: todayISO(),
    serviceInterval: 8000,
    logs: [], // { id, date, odo, note, cost }
  };
}

const state = {
  tx: [],
  shifts: [],
  fuel: [], // { id, date, liters, price, total, odo|null, txId|null, ts }
  settings: defaultSettings(),
  car: defaultCar(),
  ui: {
    fuelTotalTouched: false,
    tab: 'finance',
    txType: 'expense',
    txCat: 'Еда',
    txFilter: 'all',
    txLimit: CONFIG.PAGE_SIZE,
    lastShiftId: null,
    pendingExport: null,
    selectedCarColor: '#64748b',
    calMonth: null,      // 'YYYY-MM' — выбранный месяц календаря
    calSelected: null,   // выбранный день календаря
    sheetCtx: null,      // { type: 'day' | 'voice', ... } — что сейчас в шторке
    toastUndo: null,     // функция отмены для тоста
  },
};

/* ---------- 5. Хранилище: CloudStorage + фолбэк localStorage ---------- */
const safeLocal = (() => {
  try {
    localStorage.setItem('__t', '1');
    localStorage.removeItem('__t');
    return localStorage;
  } catch (e) {
    const mem = new Map();
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
      keys: () => [...mem.keys()],
    };
  }
})();

const LocalBackend = {
  name: 'localStorage (браузер)',
  async getItems(keys) {
    const out = {};
    keys.forEach((k) => { out[k] = safeLocal.getItem(CONFIG.LOCAL_PREFIX + k) || ''; });
    return out;
  },
  async setItem(key, value) {
    safeLocal.setItem(CONFIG.LOCAL_PREFIX + key, value);
  },
  async removeItems(keys) {
    keys.forEach((k) => safeLocal.removeItem(CONFIG.LOCAL_PREFIX + k));
  },
  async getKeys() {
    const all = safeLocal.keys ? safeLocal.keys() : Object.keys(safeLocal);
    return all.filter((k) => k.startsWith(CONFIG.LOCAL_PREFIX)).map((k) => k.slice(CONFIG.LOCAL_PREFIX.length));
  },
};

function cloudCall(method, ...args) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CloudStorage: таймаут')), 10000);
    try {
      tg.CloudStorage[method](...args, (err, result) => {
        clearTimeout(timer);
        if (err) reject(err instanceof Error ? err : new Error(String(err)));
        else resolve(result);
      });
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

const CloudBackend = {
  name: 'Telegram CloudStorage',
  async getItems(keys) {
    const out = {};
    for (let i = 0; i < keys.length; i += 20) {
      const res = await cloudCall('getItems', keys.slice(i, i + 20));
      Object.assign(out, res || {});
    }
    return out;
  },
  setItem: (key, value) => cloudCall('setItem', key, value),
  async removeItems(keys) {
    for (let i = 0; i < keys.length; i += 20) {
      await cloudCall('removeItems', keys.slice(i, i + 20));
    }
  },
  getKeys: () => cloudCall('getKeys'),
};

function splitIntoChunks(arr, limit = CONFIG.CHUNK_LIMIT) {
  const enc = new TextEncoder();
  const chunks = [];
  let cur = [];
  let size = 2;
  for (const item of arr) {
    const s = JSON.stringify(item);
    const len = enc.encode(s).length + 1;
    if (cur.length && size + len > limit) {
      chunks.push(`[${cur.join(',')}]`);
      cur = [];
      size = 2;
    }
    cur.push(s);
    size += len;
  }
  if (cur.length) chunks.push(`[${cur.join(',')}]`);
  return chunks;
}

// Набор ключей прежний + новый `fuel_*`. Старые tx_*/shifts_*/settings/car читаются как раньше.
const CHUNKED_KINDS = ['tx', 'shifts', 'fuel'];
const OUR_KEY_RE = /^(tx|shifts|fuel)_(\d+|n)$|^settings$|^car$/;

const Storage = {
  backend: LocalBackend,
  lastChunks: {},
  lastSettings: '',
  lastCar: '',
  timers: {},
  queue: Promise.resolve(),

  async init() {
    if (tgVersion('6.9') && tg.CloudStorage) {
      try {
        await cloudCall('getKeys');
        this.backend = CloudBackend;
        return;
      } catch (e) {
        console.warn('CloudStorage недоступен, используется localStorage', e);
      }
    }
    this.backend = LocalBackend;
  },

  async load() {
    const head = await this.backend.getItems([...CHUNKED_KINDS.map((k) => `${k}_n`), 'settings', 'car']);
    let settings = defaultSettings();
    if (head.settings) {
      try { settings = sanitizeSettings(JSON.parse(head.settings)); } catch (e) { console.warn(e); }
      this.lastSettings = head.settings;
    }
    let car = defaultCar();
    if (head.car) {
      try { car = sanitizeCar(JSON.parse(head.car)); } catch (e) { console.warn(e); }
      this.lastCar = head.car;
    }
    const result = { settings, car };
    for (const prefix of CHUNKED_KINDS) {
      const n = parseInt(head[`${prefix}_n`], 10) || 0;
      const keys = Array.from({ length: n }, (_, i) => `${prefix}_${i}`);
      const values = n ? await this.backend.getItems(keys) : {};
      const items = [];
      const raw = [];
      for (const k of keys) {
        const v = values[k] || '';
        raw.push(v);
        try { items.push(...JSON.parse(v)); } catch (e) { if (v) console.warn('Повреждён чанк', k); }
      }
      this.lastChunks[prefix] = raw;
      result[prefix] = items;
    }
    return result;
  },

  enqueue(task) {
    this.queue = this.queue.then(task).catch((err) => {
      console.error(err);
      toast(`⚠️ Ошибка сохранения: ${err.message || err}`);
    });
    return this.queue;
  },

  save(kind) {
    clearTimeout(this.timers[kind]);
    this.timers[kind] = setTimeout(() => {
      delete this.timers[kind];
      this.enqueue(() => this.write(kind));
    }, 200);
  },

  flush() {
    Object.keys(this.timers).forEach((kind) => {
      clearTimeout(this.timers[kind]);
      delete this.timers[kind];
      this.enqueue(() => this.write(kind));
    });
    return this.queue;
  },

  async write(kind) {
    if (kind === 'settings') {
      const s = JSON.stringify(state.settings);
      if (s !== this.lastSettings) {
        await this.backend.setItem('settings', s);
        this.lastSettings = s;
      }
      return;
    }
    if (kind === 'car') {
      const c = JSON.stringify(state.car);
      if (c !== this.lastCar) {
        await this.backend.setItem('car', c);
        this.lastCar = c;
      }
      return;
    }
    await this.writeChunked(kind, state[kind]);
  },

  async writeChunked(prefix, arr) {
    const chunks = splitIntoChunks(arr);
    const prev = this.lastChunks[prefix] || [];
    for (let i = 0; i < chunks.length; i++) {
      if (chunks[i] !== prev[i]) await this.backend.setItem(`${prefix}_${i}`, chunks[i]);
    }
    if (chunks.length !== prev.length) {
      await this.backend.setItem(`${prefix}_n`, String(chunks.length));
      if (prev.length > chunks.length) {
        const extra = [];
        for (let i = chunks.length; i < prev.length; i++) extra.push(`${prefix}_${i}`);
        await this.backend.removeItems(extra);
      }
    }
    this.lastChunks[prefix] = chunks;
  },

  clearAll() {
    Object.keys(this.timers).forEach((k) => { clearTimeout(this.timers[k]); delete this.timers[k]; });
    return this.enqueue(async () => {
      const keys = (await this.backend.getKeys()) || [];
      const ours = keys.filter((k) => OUR_KEY_RE.test(k));
      if (ours.length) await this.backend.removeItems(ours);
      this.lastChunks = {};
      this.lastSettings = '';
      this.lastCar = '';
    });
  },
};

/* ---------- 6. Валидация данных ---------- */
function sanitizeSettings(s) {
  const d = defaultSettings();
  if (!s || typeof s !== 'object') return d;
  const fuel = Number(s.fuelPrice);
  const rate = Number(s.goodRate);
  const cons = Number(s.consumption);
  const amort = Number(s.amortRate);
  // Старые настройки (v4) не содержат amortRate — берём значение по умолчанию; 0 допустим
  const amortOk = s.amortRate != null && s.amortRate !== '' && Number.isFinite(amort) && amort >= 0;
  return {
    currency: typeof s.currency === 'string' && s.currency.trim() ? s.currency.trim().slice(0, 5) : d.currency,
    fuelPrice: fuel > 0 ? fuel : d.fuelPrice,
    goodRate: rate > 0 ? rate : d.goodRate,
    amortRate: amortOk ? Math.round(amort * 1000) / 1000 : d.amortRate,
    consumption: cons > 0 ? cons : null,
    lastStart: isTime(s.lastStart) ? s.lastStart : '',
    lastEnd: isTime(s.lastEnd) ? s.lastEnd : '',
    customCats: Array.isArray(s.customCats)
      ? s.customCats
        .filter((c) => c && typeof c.name === 'string' && c.name.trim())
        .slice(0, CONFIG.MAX_CUSTOM_CATS)
        .map((c) => ({ name: c.name.trim().slice(0, 20), emoji: String(c.emoji || '🏷️').slice(0, 8) }))
      : [],
  };
}

function sanitizeCar(c) {
  const d = defaultCar();
  if (!c || typeof c !== 'object') return d;
  const odo = Number(c.odometer);
  const lastOdo = Number(c.lastServiceOdo);
  const interval = Number(c.serviceInterval);
  return {
    brand: String(c.brand || '').slice(0, 30),
    model: String(c.model || '').slice(0, 30),
    gen: String(c.gen || '').slice(0, 30),
    year: String(c.year || '').slice(0, 10),
    engine: String(c.engine || '').slice(0, 40),
    color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : d.color,
    odometer: odo >= 0 && Number.isFinite(odo) ? round2(odo) : 0,
    autoAddShiftKm: c.autoAddShiftKm !== false,
    lastServiceOdo: lastOdo >= 0 && Number.isFinite(lastOdo) ? round2(lastOdo) : 0,
    lastServiceDate: isISODate(c.lastServiceDate) ? c.lastServiceDate : d.lastServiceDate,
    serviceInterval: interval > 0 && Number.isFinite(interval) ? Math.round(interval) : 8000,
    logs: Array.isArray(c.logs)
      ? c.logs.slice(0, 100).map((l) => ({
        id: String(l.id || uid()),
        date: isISODate(l.date) ? l.date : todayISO(),
        odo: Number(l.odo) >= 0 ? Math.round(Number(l.odo)) : 0,
        note: String(l.note || '').slice(0, 200),
        cost: Number(l.cost) > 0 ? round2(Number(l.cost)) : 0,
      }))
      : [],
  };
}

function sanitizeTx(t) {
  if (!t || typeof t !== 'object') return null;
  const amount = Number(t.amount);
  if (!(amount > 0) || !Number.isFinite(amount)) return null;
  if (t.type !== 'income' && t.type !== 'expense') return null;
  if (!isISODate(t.date)) return null;
  const out = {
    id: String(t.id || uid()),
    type: t.type,
    amount: round2(amount),
    cat: String(t.cat || 'Прочее').slice(0, 30),
    date: t.date,
    note: String(t.note || '').slice(0, 200),
    ts: Number(t.ts) || Date.now(),
  };
  if (t.shiftId) out.shiftId = String(t.shiftId);
  if (t.fuelId) out.fuelId = String(t.fuelId);
  if (t.pending && t.type === 'income') out.pending = true;
  if (t.confirmedAt) out.confirmedAt = Number(t.confirmedAt) || undefined;
  return out;
}

function sanitizeShift(s) {
  if (!s || typeof s !== 'object') return null;
  const gross = Number(s.gross);
  const km = Number(s.km) || 0;
  const cons = Number(s.cons) || 0;
  if (!(gross >= 0) || km < 0 || cons < 0) return null;
  if (!isISODate(s.date) || !isTime(s.start) || !isTime(s.end)) return null;
  const amort = Number(s.amortRate);
  return {
    // Ставка амортизации на момент смены. У старых смен (v4) её нет → null = текущая ставка из настроек
    amortRate: s.amortRate != null && s.amortRate !== '' && Number.isFinite(amort) && amort >= 0 ? amort : null,
    id: String(s.id || uid()),
    date: s.date,
    start: s.start,
    end: s.end,
    gross,
    km,
    cons,
    fuelPrice: Number(s.fuelPrice) > 0 ? Number(s.fuelPrice) : state.settings.fuelPrice,
    taxRate: Number(s.taxRate) >= 0 && Number(s.taxRate) < 1 ? Number(s.taxRate) : CONFIG.TAX_RATE,
    txId: s.txId ? String(s.txId) : null,
    ts: Number(s.ts) || Date.now(),
  };
}

function sanitizeFuel(f) {
  if (!f || typeof f !== 'object') return null;
  const liters = Number(f.liters);
  if (!(liters > 0) || !Number.isFinite(liters)) return null;
  if (!isISODate(f.date)) return null;
  const price = Number(f.price);
  const total = Number(f.total);
  const odo = Number(f.odo);
  const okPrice = price > 0 && Number.isFinite(price);
  return {
    id: String(f.id || uid()),
    date: f.date,
    liters: round2(liters),
    price: okPrice ? Math.round(price * 1000) / 1000 : 0,
    total: total >= 0 && Number.isFinite(total) ? round2(total) : (okPrice ? round2(liters * price) : 0),
    odo: odo > 0 && Number.isFinite(odo) ? Math.round(odo) : null,
    txId: f.txId ? String(f.txId) : null,
    ts: Number(f.ts) || Date.now(),
  };
}

/* ---------- 7. Категории ---------- */
function allCategories() {
  const defaults = new Set(DEFAULT_CATEGORIES.map((c) => c.name.toLowerCase()));
  const custom = (state.settings.customCats || []).filter((c) => !defaults.has(c.name.toLowerCase()));
  return [...DEFAULT_CATEGORIES, ...custom];
}

/* ---------- 7a. Ожидающие выплаты ---------- */
const pendingTx = () => state.tx.filter((t) => t.pending).sort(sortByDateDesc);

function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

function weekStartISO(iso) {
  const d = parseISO(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d);
}

function payoutWindow(iso) {
  const mon = weekStartISO(iso);
  return {
    weekFrom: mon,
    weekTo: addDays(mon, 6),
    from: addDays(mon, 7 + PAYOUT.FIRST_DAY),
    to: addDays(mon, 7 + PAYOUT.LAST_DAY),
  };
}

function fmtRange(a, b, short = false) {
  const month = short ? 'short' : 'long';
  const da = parseISO(a);
  const db = parseISO(b);
  const fb = db.toLocaleDateString('ru-RU', { day: 'numeric', month }).replace('.', '');
  if (a === b) return fb;
  if (da.getMonth() === db.getMonth()) return `${da.getDate()}–${fb}`;
  const fa = da.toLocaleDateString('ru-RU', { day: 'numeric', month }).replace('.', '');
  return `${fa} – ${fb}`;
}

function payoutStatus(win) {
  const today = todayISO();
  const range = fmtRange(win.from, win.to);
  if (today < win.from) return { code: 'wait', text: `придёт ${range}` };
  if (today <= win.to) return { code: 'due', text: `💸 выплата сейчас (${range}) — проверьте` };
  return { code: 'late', text: `⚠️ должна была прийти ${range}` };
}

function pendingTag(t) {
  const win = payoutWindow(t.date);
  const st = payoutStatus(win);
  return `<span class="tag tag-pending st-${st.code}">⏳ ${fmtRange(win.from, win.to, true)}</span>`;
}

function pendingWeeks() {
  const map = new Map();
  for (const t of pendingTx()) {
    const w = payoutWindow(t.date);
    if (!map.has(w.weekFrom)) map.set(w.weekFrom, { ...w, items: [], total: 0 });
    const g = map.get(w.weekFrom);
    g.items.push(t);
    g.total += t.amount;
  }
  return [...map.values()].sort((a, b) => a.weekFrom.localeCompare(b.weekFrom));
}

function confirmTx(id, silent = false) {
  const t = state.tx.find((x) => x.id === id);
  if (!t || !t.pending) return;
  delete t.pending;
  t.confirmedAt = Date.now();
  Storage.save('tx');
  if (!silent) {
    hapticNotify('success');
    toast(`✅ Выплата получена: ${money(t.amount, { sign: true })} на балансе`);
  }
}

function refreshPendingSheet() {
  if (!$('sheet').classList.contains('open') || $('sheet-title').textContent !== 'Ожидают выплаты') return;
  if (pendingTx().length) $('sheet-body').innerHTML = pendingSheetHTML();
  else closeSheet();
}

async function confirmPending(ids, label) {
  const list = state.tx.filter((t) => t.pending && ids.includes(t.id));
  if (!list.length) return;
  const total = list.reduce((s, t) => s + t.amount, 0);
  if (!(await tgConfirm(`Подтвердить, что пришла выплата ${label}: ${money(total, { sign: true })}?`))) return;
  list.forEach((t) => confirmTx(t.id, true));
  renderAll();
  refreshPendingSheet();
  hapticNotify('success');
  toast(`✅ ${money(total, { sign: true })} зачислено на баланс`);
}

function confirmWeek(weekFrom) {
  const g = pendingWeeks().find((w) => w.weekFrom === weekFrom);
  if (g) confirmPending(g.items.map((t) => t.id), `за смены ${fmtRange(g.weekFrom, g.weekTo)}`);
}

function confirmAllPending() {
  confirmPending(pendingTx().map((t) => t.id), 'за все недели');
}

function pendingSheetHTML() {
  const weeks = pendingWeeks();
  const total = weeks.reduce((s, w) => s + w.total, 0);
  return `
    <p class="hint">Неделя пн–вс выплачивается в чт–пт следующей недели. Отметьте ✓ смены, за которые деньги уже пришли.</p>
    ${weeks.map((w) => {
      const st = payoutStatus(w);
      return `
        <div class="card list">
          <div class="pw-head">
            <div>
              <div class="tx-cat">Смены ${fmtRange(w.weekFrom, w.weekTo)}</div>
              <div class="tx-note st-${st.code}">${st.text}</div>
            </div>
            <button type="button" class="btn btn-small btn-primary" data-action="confirm-week" data-week="${w.weekFrom}">✓ Вся неделя</button>
          </div>
          ${w.items.map((t) => `
            <div class="tx-item">
              <div class="tx-icon">⏳</div>
              <div class="tx-main">
                <div class="tx-cat">${esc(humanDate(t.date))}</div>
                ${t.note ? `<div class="tx-note">${esc(t.note)}</div>` : ''}
              </div>
              <div class="tx-amount pending">${money(t.amount, { sign: true })}</div>
              <button type="button" class="icon-btn confirm-btn" data-action="confirm-tx" data-id="${esc(t.id)}" aria-label="Пришло">✓</button>
            </div>`).join('')}
        </div>`;
    }).join('')}
    ${weeks.length > 1
      ? `<button type="button" class="btn btn-primary btn-block" data-action="confirm-all">✓ Пришло всё · ${money(total, { sign: true })}</button>`
      : ''}`;
}

function openPendingSheet() {
  if (!pendingTx().length) return;
  openSheet('Ожидают выплаты', pendingSheetHTML());
}

function renderPendingCard() {
  const weeks = pendingWeeks();
  const el = $('pending-card');
  if (!weeks.length) {
    el.innerHTML = '';
    return;
  }
  const total = weeks.reduce((s, w) => s + w.total, 0);
  const codes = weeks.map((w) => payoutStatus(w).code);
  const cardCls = codes.includes('late') ? 'late' : (codes.includes('due') ? 'payday' : '');
  el.innerHTML = `
    <div class="pending-card ${cardCls}">
      <div class="card-title" style="margin-bottom:4px">⏳ Ожидает выплаты с доставки</div>
      <div class="pending-value">${money(total, { sign: true })}</div>
      <div class="hint">Выплата за пн–вс приходит в чт–пт следующей недели</div>
      ${weeks.map((w) => {
        const st = payoutStatus(w);
        const n = w.items.length;
        return `
          <div class="pw-row">
            <div class="tx-main">
              <div class="tx-cat">Смены ${fmtRange(w.weekFrom, w.weekTo)}</div>
              <div class="tx-note st-${st.code}">${n} ${plural(n, ['смена', 'смены', 'смен'])} · ${st.text}</div>
            </div>
            <div class="pw-side">
              <div class="tx-amount pending">${money(w.total, { sign: true })}</div>
              <button type="button" class="btn btn-small btn-primary" data-action="confirm-week" data-week="${w.weekFrom}">✓ Пришло</button>
            </div>
          </div>`;
      }).join('')}
      <button type="button" class="btn btn-ghost btn-block" data-action="open-pending">Подробнее по сменам →</button>
    </div>`;
}

function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

function catEmoji(name) {
  const c = allCategories().find((x) => x.name === name);
  return c ? c.emoji : '🏷️';
}

/* ---------- 8. Быстрый ввод ---------- */
function detectCategory(lower, words) {
  const cats = [...(state.settings.customCats || []), ...DEFAULT_CATEGORIES];
  for (const c of cats) {
    const n = c.name.toLowerCase();
    if (words.includes(n) || (n.length > 3 && lower.includes(n))) return c.name;
  }
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some((w) => kws.some((k) => w.startsWith(k)))) return cat;
  }
  return 'Прочее';
}

function parseQuick(input) {
  const text = String(input || '').trim();
  if (!text) return null;

  const re = /(^|\s)([+\-−]?)\s?(\d+(?:[.,]\d{1,2})?)\s?(?:byn|руб\.?|р\.?|br|бр\.?|\$|€)?(?=\s|$)/gi;
  let m;
  let last = null;
  while ((m = re.exec(text)) !== null) last = m;
  if (!last) return null;

  const amount = round2(parseFloat(last[3].replace(',', '.')));
  if (!(amount > 0)) return null;

  const desc = (text.slice(0, last.index) + ' ' + text.slice(last.index + last[0].length))
    .replace(/\s+/g, ' ').trim();
  const lower = desc.toLowerCase();
  const words = lower.split(/[\s,.;:!?()«»"]+/).filter(Boolean);

  let type = last[2] === '+' ? 'income' : 'expense';
  if (!last[2] && words.some((w) => INCOME_WORDS.some((k) => w.startsWith(k)))) type = 'income';

  return {
    type,
    amount,
    cat: detectCategory(lower, words),
    note: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : '',
  };
}

/* ---------- 8a. Умный парсер фраз (голос и текст) ----------
   Понимает: «кофе пять пятьдесят», «потратил 25 рублей на еду», «продукты 42.5»,
   «заправка 40 литров на 98 рублей», «доход 150», «плюс 300 рублей подарок»,
   «смена грязными 180 пробег 140 расход 8.5 с 10 до 18».
   Результат: { kind: 'tx' | 'fuel' | 'shift', ... } или null. */
const NUM_WORDS = {
  'ноль': 0, 'один': 1, 'одна': 1, 'одну': 1, 'одно': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4,
  'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'одиннадцать': 11,
  'двенадцать': 12, 'тринадцать': 13, 'четырнадцать': 14, 'пятнадцать': 15, 'шестнадцать': 16,
  'семнадцать': 17, 'восемнадцать': 18, 'девятнадцать': 19, 'двадцать': 20, 'тридцать': 30,
  'сорок': 40, 'пятьдесят': 50, 'шестьдесят': 60, 'семьдесят': 70, 'восемьдесят': 80, 'девяносто': 90,
  'сто': 100, 'двести': 200, 'триста': 300, 'четыреста': 400, 'пятьсот': 500, 'шестьсот': 600,
  'семьсот': 700, 'восемьсот': 800, 'девятьсот': 900, 'полтора': 1.5, 'полторы': 1.5,
};
// Разряд слова: 3 — сотни, 2 — десятки, 1 — единицы, 0 — 10..19 (только после сотен)
const numOrder = (v) => (v < 10 ? 1 : v < 20 ? 0 : v < 100 ? 2 : 3);

// «двадцать пять» → 25, «пять пятьдесят» → «5 50», «две тысячи триста» → 2300
function wordsToDigits(text) {
  const out = [];
  let g = null;
  const flush = () => { if (g) { out.push(String(g.total + g.cur)); g = null; } };
  for (const token of text.split(/\s+/)) {
    if (!token) continue;
    const w = token.replace(/[.,:]+$/, '');
    const v = NUM_WORDS[w];
    if (v !== undefined) {
      const o = numOrder(v);
      const canJoin = g && g.last !== 1 && g.last !== 0 && g.last > o && (o !== 0 || g.last >= 3) && v % 1 === 0;
      if (canJoin) { g.cur += v; g.last = o; } else { flush(); g = { total: 0, cur: v, last: o }; }
      continue;
    }
    if (/^тысяч/.test(w)) {
      if (g) { g.total += (g.cur || 1) * 1000; g.cur = 0; g.last = 4; } else g = { total: 1000, cur: 0, last: 4 };
      continue;
    }
    flush();
    out.push(token);
  }
  flush();
  return out.join(' ');
}

function normalizeSmart(text, allowWords) {
  let s = String(text || '').toLowerCase().replace(/ё/g, 'е')
    .replace(/[«»"“”!?;()]/g, ' ')
    .replace(/[−–—]/g, '-');
  if (allowWords) s = wordsToDigits(s);
  s = s.replace(/(\d)\s*[.,]\s*(\d)/g, '$1.$2')                 // 5,50 → 5.50
    .replace(/(\d+)\s+(?:точка|запятая)\s+(\d+)/g, '$1.$2')    // 42 точка 5 → 42.5
    .replace(/(\d+(?:\.\d+)?)\s+с\s+половиной/g, (m, a) => String(Number(a) + 0.5))
    .replace(/([a-zа-я])-(\d)/g, '$1$2')                       // аи-95 → аи95 (не минус)
    .replace(/(\d)(?=[a-zа-я])/g, '$1 ');                      // 40л → 40 л
  return s.replace(/\s+/g, ' ').trim();
}

function tokenize(s) {
  const out = [];
  const re = /([+-]\s?)?(\d+(?:\.\d+)?)|([a-zа-я][a-zа-я0-9]*)/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    if (m[2] !== undefined) {
      let sign = m[1] ? m[1].trim() : '';
      if (sign && m.index > 0 && !/\s/.test(s[m.index - 1])) sign = '';
      out.push({ n: Number(m[2]), raw: m[2], sign });
    } else {
      out.push({ w: m[3] });
    }
  }
  return out;
}

const RUB_RE = /^(руб|р$|byn$|бел|br$|бр$)/;
const KOP_RE = /^коп/;
const SMART_STOP_RE = /^(пробег|проехал|километраж|расход|средн|грязн|доход|заработ|начисл|смен|литр|л$|км$|километр|по$|на$|за$)/;

// Первое свободное число после ключевого слова (не дальше 3 токенов и не через другой ключ)
function numAfter(toks, re) {
  for (let i = 0; i < toks.length; i++) {
    if (!toks[i].w || !re.test(toks[i].w)) continue;
    for (let j = i + 1; j < Math.min(toks.length, i + 4); j++) {
      const t = toks[j];
      if (t.n != null && !t.used) { t.used = true; return t.n; }
      if (t.w && SMART_STOP_RE.test(t.w) && !re.test(t.w)) break;
    }
  }
  return null;
}

// Число непосредственно перед единицей измерения («140 км», «40 литров»)
function numBefore(toks, unitRe) {
  for (let i = 1; i < toks.length; i++) {
    const t = toks[i - 1];
    if (toks[i].w && unitRe.test(toks[i].w) && t.n != null && !t.used) { t.used = true; return t.n; }
  }
  return null;
}

function parseShiftPhrase(s) {
  if (!/(^|\s)(смена|смены|смену|смене|смен|грязн\S*)(?=\s|$)/.test(s)) return null;
  let start = '';
  let end = '';
  let rest = s;
  const tm = /(?:^|\s)с\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:час\S*\s+)?(?:утра\s+|дня\s+)?до\s+(\d{1,2})(?:[:.](\d{2}))?/.exec(s);
  if (tm && Number(tm[1]) < 24 && Number(tm[3]) < 24) {
    start = `${pad2(Number(tm[1]))}:${tm[2] || '00'}`;
    end = `${pad2(Number(tm[3]))}:${tm[4] || '00'}`;
    rest = s.replace(tm[0], ' ');
  }
  const toks = tokenize(rest.replace(/(\d+):(\d{2})/g, '$1.$2'));
  let km = numAfter(toks, /^(пробег|проехал|километраж)/);
  if (km == null) km = numBefore(toks, /^(км|километр)/);
  const cons = numAfter(toks, /^(расход|средн)/);
  let gross = numAfter(toks, /^(грязн|доход|заработ|начисл|сумм|выручк)/);
  if (gross == null) gross = numAfter(toks, /^смен/);
  if (gross == null) {
    const free = toks.find((t) => t.n != null && !t.used);
    if (free) gross = free.n;
  }
  if (gross == null && km == null && cons == null) return null;
  return { kind: 'shift', gross, km, cons, start, end };
}

function parseFuelPhrase(s) {
  if (!/(заправ|бензин|топлив|дизел|солярк|азс)/.test(s)) return null;
  const toks = tokenize(s.replace(/(\d+):(\d{2})/g, '$1.$2'));
  const liters = numBefore(toks, /^(л$|литр)/);
  if (!(liters > 0)) return null; // без литров — это обычный расход «Топливо»
  let price = numAfter(toks, /^по$/);
  let total = numBefore(toks, RUB_RE);
  if (total == null) total = numAfter(toks, /^(на|за|сумм|итого)$/);
  if (total == null && price == null) {
    const free = toks.find((t) => t.n != null && !t.used);
    if (free) total = free.n;
  }
  if (total == null && price == null) price = state.settings.fuelPrice;
  if (total == null) total = liters * price;
  if (price == null) price = total / liters;
  if (!(total > 0) || !(price > 0)) return null;
  return { kind: 'fuel', liters: round2(liters), price: Math.round(price * 1000) / 1000, total: round2(total) };
}

const EXPENSE_VERBS = ['потрат', 'заплат', 'купил', 'минус', 'отдал', 'оплат'];
const INCOME_VERBS = ['плюс', 'получил', 'заработ', 'пришл', 'поступ'];
const DROP_WORDS = /^(потрат\S*|заплат\S*|купил\S*|оплатил\S*|отдал\S*|получил\S*|пришл\S*|поступил\S*|заработал\S*|минус|плюс|руб\S*|р|byn|бел\S*|br|бр|коп\S*)$/;
const LEAD_PREP = /^(на|за|в|во|с|со|и|это|еще)$/;

function parseMoneyPhrase(s) {
  const toks = tokenize(s.replace(/(\d+):(\d{2})/g, '$1.$2'));
  if (!toks.some((t) => t.n != null)) return null;
  let pick = null; // { v, sign, idx: [] }

  // а) «25 рублей», «5 рублей 50 копеек», «5 рублей 50»
  for (let i = 0; i < toks.length - 1; i++) {
    if (toks[i].n == null || !toks[i + 1].w || !RUB_RE.test(toks[i + 1].w)) continue;
    const c = { v: toks[i].n, sign: toks[i].sign, idx: [i, i + 1] };
    const k = toks[i + 2];
    if (k && k.n != null && Number.isInteger(k.n) && k.n < 100) {
      c.v += k.n / 100;
      c.idx.push(i + 2);
      if (toks[i + 3] && toks[i + 3].w && KOP_RE.test(toks[i + 3].w)) c.idx.push(i + 3);
    }
    pick = c;
  }
  // б) «50 копеек»
  if (!pick) {
    for (let i = 0; i < toks.length - 1; i++) {
      if (toks[i].n != null && toks[i + 1].w && KOP_RE.test(toks[i + 1].w)) pick = { v: toks[i].n / 100, sign: toks[i].sign, idx: [i, i + 1] };
    }
  }
  // в) «5 50» (рубли + копейки подряд)
  if (!pick) {
    for (let i = 0; i < toks.length - 1; i++) {
      const a = toks[i];
      const b = toks[i + 1];
      if (a.n != null && b.n != null && Number.isInteger(a.n) && !/\./.test(a.raw)
        && /^\d{2}$/.test(b.raw) && !b.sign) {
        pick = { v: a.n + b.n / 100, sign: a.sign, idx: [i, i + 1] };
      }
    }
  }
  // г) последнее число
  if (!pick) {
    for (let i = toks.length - 1; i >= 0; i--) {
      if (toks[i].n != null) { pick = { v: toks[i].n, sign: toks[i].sign, idx: [i] }; break; }
    }
  }
  const amount = round2(pick.v);
  if (!(amount > 0)) return null;

  const words = toks.filter((t) => t.w).map((t) => t.w);
  const has = (list) => words.some((w) => list.some((k) => w.startsWith(k)));
  let type = 'expense';
  if (pick.sign === '+') type = 'income';
  else if (pick.sign === '-') type = 'expense';
  else if (words.includes('плюс')) type = 'income';
  else if (words.includes('минус') || has(EXPENSE_VERBS)) type = 'expense';
  else if (has(INCOME_VERBS) || has(INCOME_WORDS)) type = 'income';

  const descToks = toks.filter((t, i) => !pick.idx.includes(i))
    .map((t) => (t.n != null ? t.raw : t.w))
    .filter((w) => !DROP_WORDS.test(w));
  while (descToks.length && LEAD_PREP.test(descToks[0])) descToks.shift();
  while (descToks.length && LEAD_PREP.test(descToks[descToks.length - 1])) descToks.pop();
  const desc = descToks.join(' ');
  const lower = desc.toLowerCase();
  const dWords = lower.split(/[\s,.;:!?()«»"]+/).filter(Boolean);

  return {
    kind: 'tx',
    type,
    amount,
    cat: detectCategory(lower, dWords),
    note: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : '',
  };
}

function parseSmart(text, source = 'text') {
  const raw = String(text || '').trim();
  if (!raw) return null;
  // Числительные словами переводим всегда для голоса; в тексте — только если цифр нет
  // (иначе «СТО 50» превратится в «100 50»)
  const allowWords = source === 'voice' || !/\d/.test(raw);
  const s = normalizeSmart(raw, allowWords);
  const res = parseShiftPhrase(s) || parseFuelPhrase(s) || parseMoneyPhrase(s);
  if (res) return res;
  const q = parseQuick(raw);
  return q ? { kind: 'tx', ...q } : null;
}

/* ---------- 9. Расчёт смены ---------- */
const shiftAmortRate = (s) => (s.amortRate != null ? s.amortRate : state.settings.amortRate);

/* Формула v5:
   налог = грязный × 13%; на баланс = грязный − налог (топливо и амортизация НЕ вычитаются);
   топливо/амортизация — информационно; чистая прибыль (аналитика) = на баланс − топливо − амортизация */
function calcShift(s) {
  const minutes = shiftMinutes(s.start, s.end);
  const hours = minutes / 60;
  const tax = s.gross * s.taxRate;
  const payout = s.gross - tax;
  const liters = (s.km / 100) * s.cons;
  const fuel = liters * s.fuelPrice;
  const amortRate = shiftAmortRate(s);
  const amort = s.km * amortRate;
  const carCost = fuel + amort;
  const net = payout - carCost;
  return {
    minutes,
    hours,
    tax,
    payout,
    afterTax: payout,
    liters,
    fuel,
    amortRate,
    amort,
    carCost,
    net,
    perHour: hours > 0 ? net / hours : 0,           // реальная чистая ставка (для оценки)
    perHourPayout: hours > 0 ? payout / hours : 0,  // ставка по выплате
    perKm: s.km > 0 ? payout / s.km : null,         // доход на 1 км (по выплате)
    perKmNet: s.km > 0 ? net / s.km : null,
  };
}

function rateShift(perHour) {
  const good = state.settings.goodRate;
  const factor = CONFIG.NORMAL_RATE_FACTOR;
  const ph = `${money(perHour)}/ч`;
  if (perHour >= good) {
    return {
      level: 'high', emoji: '🔥', label: 'Отличная',
      text: `Отличная смена! Реально чистыми ${ph} (после топлива и амортизации) — на уровне или выше цели ${money(good)}/ч.`,
    };
  }
  if (perHour >= good * factor) {
    return {
      level: 'mid', emoji: '👍', label: 'Нормальная',
      text: `Нормальная смена: ${ph} чистыми с учётом авто. До цели не хватает ${money(good - perHour)}/ч.`,
    };
  }
  return {
    level: 'low', emoji: '😕', label: 'Низкая',
    text: `Низкая эффективность: ${ph} чистыми с учётом авто — меньше ${Math.round(factor * 100)}% от цели ${money(good)}/ч. `
      + 'Проверьте простои и холостой пробег.',
  };
}

const rrow = (label, value, cls = '') => `<div class="rrow ${cls}"><span>${label}</span><span class="rv">${value}</span></div>`;

// Три блока отчёта: Выплата · Расходы на авто · Эффективность
function shiftBlocks(s, c, wrapCls, titleCls) {
  const perKm = c.perKm == null ? '—' : `${money(c.perKm)} <span class="hint">/ ${money(c.perKmNet)}</span>`;
  return `
    <div class="${wrapCls}">
      <div class="${titleCls}">💳 Выплата</div>
      ${rrow('Грязный доход', money(s.gross))}
      ${rrow(`Налог ${num(s.taxRate * 100)}%`, money(-c.tax), 'neg')}
      ${rrow('Зачислено на баланс', money(c.payout), 'total')}
    </div>
    <div class="${wrapCls}">
      <div class="${titleCls}">🚗 Расходы на авто за смену</div>
      ${rrow(`Израсходовано топлива<span class="formula">(${num(s.km)} км / 100) × ${num(s.cons)} л × ${priceFmt(s.fuelPrice)} ${esc(cur())}</span>`,
        `${litersFmt(c.liters)} · ${money(-c.fuel)}`, 'neg')}
      ${rrow(`Амортизация авто<span class="formula">${num(s.km)} км × ${priceFmt(c.amortRate)} ${esc(cur())}/км</span>`, money(-c.amort), 'neg')}
      ${rrow('Итого затрат на авто', money(-c.carCost), 'total negative-total')}
    </div>
    <div class="${wrapCls}">
      <div class="${titleCls}">📈 Эффективность</div>
      ${rrow('Реальная чистая прибыль<span class="formula">выплата − топливо − амортизация</span>', money(c.net), `total ${c.net < 0 ? 'negative-total' : ''}`)}
      ${rrow('Ставка в час · по выплате', `${money(c.perHourPayout)}/ч`)}
      ${rrow('Ставка в час · чистая', `<span class="${c.perHour < 0 ? 'negative' : ''}">${money(c.perHour)}/ч</span>`)}
      ${rrow('Доход на 1 км <span class="hint">выплата / чистыми</span>', perKm)}
    </div>`;
}

function shiftReportHTML(s, extra = '') {
  const c = calcShift(s);
  const r = rateShift(c.perHour);
  return `
    <div class="report level-${r.level}">
      <div class="report-head">
        <div>
          <div class="report-title">🛵 Смена · ${esc(humanDate(s.date))}</div>
          <div class="hint">${esc(s.start)} – ${esc(s.end)} · ${fmtDuration(c.minutes)} · ${num(s.km)} км</div>
        </div>
        <span class="badge">${r.emoji} ${r.label}</span>
      </div>
      <div class="report-net">
        <div class="hint">Зачислено на баланс</div>
        <div class="report-net-value tabular" data-count="${round2(c.payout)}" data-key="rep-${esc(s.id)}">${money(c.payout)}</div>
        <div class="report-sub">Реальная чистая прибыль с учётом авто:
          <b class="${c.net < 0 ? 'negative' : ''}">${money(c.net)}</b></div>
      </div>
      ${shiftBlocks(s, c, 'report-block', 'report-block-title')}
      <div class="verdict">${r.text}</div>
      ${extra}
    </div>`;
}

/* Полная детализация смены для шторки */
function shiftDetailHTML(s) {
  const c = calcShift(s);
  const r = rateShift(c.perHour);
  const overnight = timeToMin(s.end) <= timeToMin(s.start);

  const linked = s.txId && state.tx.find((t) => t.id === s.txId);
  let payout = '';
  if (linked && linked.pending) {
    const win = payoutWindow(s.date);
    payout = `
      <div class="verdict" style="--lvl-soft:var(--amber-soft)">⏳ Выплата ${money(linked.amount, { sign: true })} за неделю
        ${fmtRange(win.weekFrom, win.weekTo)} — ${payoutStatus(win).text}. Пока не на балансе.</div>
      <button type="button" class="btn btn-primary btn-block" data-action="confirm-shift" data-id="${esc(linked.id)}">✓ Выплата пришла</button>`;
  } else if (linked) {
    payout = '<div class="verdict">✓ Выплата за смену получена и учтена в балансе.</div>';
  }

  // Смены, сохранённые до v5, зачисляли «после налога − топливо». Предлагаем пересчитать запись.
  let legacy = '';
  const signedLinked = linked ? (linked.type === 'income' ? linked.amount : -linked.amount) : null;
  if (linked && Math.abs(signedLinked - round2(c.payout)) >= 0.01) {
    legacy = `
      <div class="verdict" style="--lvl-soft:var(--amber-soft)">ℹ️ Запись в «Финансах» создана по старой формуле:
        <b>${money(signedLinked, { sign: true })}</b>. По новой (грязный − 13%) на баланс идёт <b>${money(c.payout, { sign: true })}</b>.</div>
      <button type="button" class="btn btn-block" data-action="fix-shift-tx" data-id="${esc(s.id)}">↻ Пересчитать запись по новой формуле</button>`;
  }

  return `
    <div class="detail level-${r.level}">
      <div class="detail-hero">
        <div class="hint">Зачислено на баланс</div>
        <div class="detail-net tabular" data-count="${round2(c.payout)}" data-key="det-${esc(s.id)}">${money(c.payout)}</div>
        <div class="report-sub" style="margin-bottom:10px">Реальная чистая прибыль:
          <b class="${c.net < 0 ? 'negative' : ''}">${money(c.net)}</b></div>
        <span class="badge">${r.emoji} ${r.label} смена</span>
      </div>

      <div class="detail-group">
        <div class="detail-title">Время и пробег</div>
        ${rrow('Дата', esc(fullDate(s.date)))}
        ${rrow('Начало – конец', `${esc(s.start)} – ${esc(s.end)}${overnight ? ' <span class="hint">(след. день)</span>' : ''}`)}
        ${rrow('Длительность', fmtDurationExact(c.minutes))}
        ${rrow('Пробег за смену', `${num(s.km)} км`)}
        ${rrow('Средний расход', s.cons > 0 ? `${num(s.cons)} л/100 км` : '—')}
      </div>

      ${shiftBlocks(s, c, 'detail-group', 'detail-title')}

      <div class="verdict">${r.text}</div>
      ${payout}
      ${legacy}
      <button type="button" class="btn btn-danger btn-block" data-action="delete-shift" data-id="${esc(s.id)}">Удалить смену</button>
    </div>`;
}

/* ---------- 10. UI: тост, шторка, вкладки ---------- */
let toastTimer = null;
// opts.undo — функция: в тосте появится кнопка «Отменить» (5 секунд)
function toast(msg, opts = {}) {
  const el = $('toast');
  const undo = typeof opts.undo === 'function' ? opts.undo : null;
  state.ui.toastUndo = undo;
  el.innerHTML = `<span class="toast-msg">${esc(msg)}</span>`
    + (undo ? '<button type="button" class="toast-btn" data-action="toast-undo">Отменить</button>' : '');
  el.classList.toggle('has-action', !!undo);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    state.ui.toastUndo = null;
  }, undo ? 5000 : 2600);
}

function runToastUndo() {
  const fn = state.ui.toastUndo;
  state.ui.toastUndo = null;
  clearTimeout(toastTimer);
  $('toast').classList.remove('show');
  if (fn) { haptic('medium'); fn(); }
}

/* Плавный счётчик цифр. Элементы с data-count анимируются от прошлого значения (по data-key) */
const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const COUNT_FMT = {
  money: (v) => money(v),
  sign: (v) => money(v, { sign: true }),
  km: (v) => `${kmFmt(v)} км`,
  liters: (v) => litersFmt(v),
  int: (v) => String(Math.round(v)),
};
const countCache = new Map();

function countTo(el, to, fmt = 'money', key = '') {
  if (!el) return;
  const f = COUNT_FMT[fmt] || COUNT_FMT.money;
  let from = 0;
  if (key && countCache.has(key)) from = countCache.get(key);
  else if (typeof el._cv === 'number') from = el._cv;
  if (key) countCache.set(key, to);
  el._cv = to;
  cancelAnimationFrame(el._raf);
  if (REDUCED_MOTION || Math.abs(from - to) < 0.005) {
    el.textContent = f(to);
    return;
  }
  const t0 = performance.now();
  const dur = 750;
  el.textContent = f(from);
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = f(p < 1 ? from + (to - from) * e : to);
    if (p < 1) el._raf = requestAnimationFrame(tick);
  };
  el._raf = requestAnimationFrame(tick);
}

function animateCounters(root) {
  if (!root) return;
  root.querySelectorAll('[data-count]').forEach((el) => {
    countTo(el, Number(el.dataset.count), el.dataset.fmt || 'money', el.dataset.key || '');
  });
}

function openSheet(title, html, ctx = null) {
  const sheet = $('sheet');
  const body = $('sheet-body');
  const wasOpen = sheet.classList.contains('open');
  if (state.ui.sheetCtx && state.ui.sheetCtx.type === 'voice' && (!ctx || ctx.type !== 'voice')) stopVoice(true);
  state.ui.sheetCtx = ctx;
  $('sheet-title').textContent = title;
  body.innerHTML = html;
  sheet.scrollTop = 0;
  sheet.style.transform = '';
  sheet.classList.add('open');
  $('sheet-backdrop').classList.add('open');
  if (wasOpen) {
    // Смена содержимого уже открытой шторки — мягкое появление
    body.classList.remove('swap');
    void body.offsetWidth;
    body.classList.add('swap');
  }
  animateCounters(body);
  // body не блокируем через overflow:hidden — прокрутку фона гасят обработчики на подложке
  if (tgVersion('6.1')) tg.BackButton.show();
}

function closeSheet() {
  if (state.ui.sheetCtx && state.ui.sheetCtx.type === 'voice') stopVoice(true);
  state.ui.sheetCtx = null;
  $('sheet').classList.remove('open');
  $('sheet-backdrop').classList.remove('open');
  state.ui.pendingExport = null;
  if (tgVersion('6.1')) tg.BackButton.hide();
}

/* Закрытие шторки свайпом вниз (палец — по всей шторке, если она прокручена в начало; мышь — за «ручку») */
function setupSheetSwipe() {
  const sheet = $('sheet');
  const bd = $('sheet-backdrop');
  let tracking = false;
  let dragging = false;
  let fromHandle = false;
  let startY = 0;
  let lastY = 0;
  let lastT = 0;
  let velocity = 0;
  let dy = 0;

  const begin = (y, target) => {
    if (!sheet.classList.contains('open')) return;
    if (target.closest('input, textarea, select')) return;
    fromHandle = !!target.closest('.sheet-grabber, .sheet-head');
    tracking = true;
    dragging = false;
    startY = y;
    lastY = y;
    lastT = performance.now();
    velocity = 0;
    dy = 0;
  };

  const move = (y, e) => {
    if (!tracking) return;
    const d = y - startY;
    if (!dragging) {
      if (Math.abs(d) < 6) return;
      if (d > 0 && (fromHandle || sheet.scrollTop <= 0)) {
        dragging = true;
        sheet.style.transition = 'none';
        bd.style.transition = 'none';
      } else {
        tracking = false; // обычная прокрутка содержимого
        return;
      }
    }
    const now = performance.now();
    velocity = (y - lastY) / Math.max(1, now - lastT);
    lastY = y;
    lastT = now;
    dy = Math.max(0, d);
    sheet.style.transform = `translateY(${dy}px)`;
    bd.style.opacity = String(Math.max(0, 1 - dy / Math.max(1, sheet.offsetHeight)));
    if (e && e.cancelable) e.preventDefault();
  };

  const end = () => {
    if (!tracking) return;
    tracking = false;
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = '';
    bd.style.transition = '';
    bd.style.opacity = '';
    const shouldClose = dy > Math.min(140, sheet.offsetHeight * 0.28) || velocity > 0.6;
    if (shouldClose) {
      haptic('light');
      closeSheet();
    }
    sheet.style.transform = ''; // анимируется от текущей позиции: к закрытию или обратно
  };

  sheet.addEventListener('touchstart', (e) => begin(e.touches[0].clientY, e.target), { passive: true });
  sheet.addEventListener('touchmove', (e) => move(e.touches[0].clientY, e), { passive: false });
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', end);

  // Мышь (Telegram Desktop / браузер): тянуть за «ручку» или заголовок
  sheet.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !e.target.closest('.sheet-grabber, .sheet-head') || e.target.closest('button')) return;
    begin(e.clientY, e.target);
    const mm = (ev) => move(ev.clientY, ev);
    const mu = () => {
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
      end();
    };
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', mu);
  });
}

function flashCard(card) {
  if (!card) return;
  card.classList.remove('flash');
  void card.offsetWidth;
  card.classList.add('flash');
}

function switchTab(tab) {
  state.ui.tab = tab;
  document.querySelectorAll('.tab').forEach((el) => el.classList.toggle('active', el.id === `tab-${tab}`));
  document.querySelectorAll('.tab-btn').forEach((el) => el.classList.toggle('active', el.dataset.tab === tab));
  window.scrollTo(0, 0);
}

/* ---------- 11. Рендер: Финансы ---------- */
function renderFinance() {
  const month = currentMonthKey();
  let balance = 0;
  let inc = 0;
  let exp = 0;
  let pending = 0;
  for (const t of state.tx) {
    if (t.pending) { pending += t.amount; continue; }
    balance += t.type === 'income' ? t.amount : -t.amount;
    if (t.date.startsWith(month)) {
      if (t.type === 'income') inc += t.amount; else exp += t.amount;
    }
  }
  countTo($('st-balance'), round2(balance));
  $('st-balance').classList.toggle('negative', balance < 0);
  countTo($('st-income'), round2(inc));
  countTo($('st-expense'), round2(exp));
  $('st-pending').hidden = pending <= 0;
  $('st-pending').textContent = `⏳ ${money(pending, { sign: true })} в ожидании`;

  renderPendingCard();
  renderFuelStrip();
  renderCatChips();
  renderCatSummary();
  renderTxList();
  updateQuickPreview();
}

function renderCatChips() {
  const cats = allCategories();
  if (!cats.some((c) => c.name === state.ui.txCat)) state.ui.txCat = 'Прочее';
  $('tx-cats').innerHTML = cats.map((c) => `
    <button type="button" class="cat-chip ${c.name === state.ui.txCat ? 'active' : ''}"
      data-action="pick-cat" data-cat="${esc(c.name)}">
      <span class="cat-emoji">${esc(c.emoji)}</span><span>${esc(c.name)}</span>
    </button>`).join('')
    + `<button type="button" class="cat-chip cat-add" data-action="toggle-custom-cat">
         <span class="cat-emoji">＋</span><span>Своя</span>
       </button>`;
}

function renderCatSummary() {
  const month = currentMonthKey();
  const map = new Map();
  let total = 0;
  for (const t of state.tx) {
    if (t.type !== 'expense' || !t.date.startsWith(month)) continue;
    map.set(t.cat, (map.get(t.cat) || 0) + t.amount);
    total += t.amount;
  }
  if (!total) {
    $('cat-summary').innerHTML = '<div class="empty">Расходов в этом месяце пока нет</div>';
    return;
  }
  const rows = [...map.entries()].sort((a, b) => b[1] - a[1]);
  $('cat-summary').innerHTML = rows.map(([cat, sum]) => {
    const pct = (sum / total) * 100;
    const pctLabel = pct < 1 ? '<1%' : `${Math.round(pct)}%`;
    return `
      <div class="bar-row">
        <div class="bar-top">
          <span>${esc(catEmoji(cat))} ${esc(cat)}</span>
          <span class="tabular"><b>${money(sum)}</b> <span class="bar-pct">${pctLabel}</span></span>
        </div>
        <div class="bar"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
      </div>`;
  }).join('') + `<div class="bar-total"><span class="hint">Всего расходов</span><b>${money(total)}</b></div>`;
}

function filteredTx() {
  const f = state.ui.txFilter;
  const month = currentMonthKey();
  return state.tx.filter((t) => {
    if (f === 'income') return t.type === 'income';
    if (f === 'expense') return t.type === 'expense';
    if (f === 'month') return t.date.startsWith(month);
    return true;
  });
}

const sortByDateDesc = (a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0);

function renderTxList() {
  document.querySelectorAll('#tx-filter .chip').forEach((el) => {
    el.classList.toggle('active', el.dataset.filter === state.ui.txFilter);
  });

  const list = filteredTx().sort(sortByDateDesc);
  const shown = list.slice(0, state.ui.txLimit);

  if (!shown.length) {
    $('tx-list').innerHTML = '<div class="empty">Записей пока нет</div>';
  } else {
    let html = '';
    let lastDate = null;
    for (const t of shown) {
      if (t.date !== lastDate) {
        html += `<div class="list-date">${esc(humanDate(t.date))}</div>`;
        lastDate = t.date;
      }
      const signed = t.type === 'income' ? t.amount : -t.amount;
      html += `
        <div class="tx-item">
          <div class="tx-icon">${esc(catEmoji(t.cat))}</div>
          <div class="tx-main">
            <div class="tx-cat">${esc(t.cat)}${t.shiftId ? '<span class="tag">смена</span>' : ''}${t.fuelId ? '<span class="tag">заправка</span>' : ''}${t.pending ? pendingTag(t) : ''}</div>
            ${t.note ? `<div class="tx-note">${esc(t.note)}</div>` : ''}
          </div>
          <div class="tx-amount ${t.pending ? 'pending' : t.type}">${money(signed, { sign: true })}</div>
          ${t.pending ? `<button type="button" class="icon-btn confirm-btn" data-action="confirm-tx" data-id="${esc(t.id)}" aria-label="Пришло">✓</button>` : ''}
          <button type="button" class="icon-btn" data-action="delete-tx" data-id="${esc(t.id)}" aria-label="Удалить">✕</button>
        </div>`;
    }
    $('tx-list').innerHTML = html;
  }

  const rest = list.length - shown.length;
  $('tx-more').hidden = rest <= 0;
  $('tx-more').textContent = `Показать ещё (${rest})`;
}

function updateQuickPreview() {
  const el = $('quick-preview');
  const v = $('quick-input').value;
  if (!v.trim()) {
    el.textContent = 'Сумма со знаком «+» — доход, без знака — расход. 🎙 — голосом';
    return;
  }
  const p = parseSmart(v, 'text');
  if (!p) {
    el.textContent = 'Добавьте сумму, например: кофе 5.5';
    return;
  }
  el.innerHTML = `→ ${smartPreviewHTML(p)}`;
}

// Человекочитаемое описание распознанной фразы (быстрый ввод и голос)
function smartPreviewHTML(p) {
  if (p.kind === 'shift') {
    const parts = [];
    if (p.gross != null) parts.push(`грязными ${money(p.gross)}`);
    if (p.km != null) parts.push(`${num(p.km)} км`);
    if (p.cons != null) parts.push(`${num(p.cons)} л/100`);
    if (p.start && p.end) parts.push(`${p.start}–${p.end}`);
    return `<b class="amount-income">🛵 Смена</b> · ${esc(parts.join(' · '))} <span class="hint">→ откроется форма</span>`;
  }
  if (p.kind === 'fuel') {
    return `<b class="amount-expense">⛽ Заправка ${num(p.liters)} л · ${money(p.total)}</b> · ${priceFmt(p.price)} ${esc(cur())}/л`;
  }
  const isInc = p.type === 'income';
  return `<b class="${isInc ? 'amount-income' : 'amount-expense'}">${isInc ? 'Доход' : 'Расход'} ${money(p.amount)}</b>`
    + ` · ${esc(catEmoji(p.cat))} ${esc(p.cat)}${p.note ? ` · «${esc(p.note)}»` : ''}`;
}

/* ---------- 12. Рендер: Доставка ---------- */
function renderDelivery() {
  const last = state.ui.lastShiftId && state.shifts.find((s) => s.id === state.ui.lastShiftId);
  $('shift-result').innerHTML = last
    ? shiftReportHTML(last, '<button type="button" class="btn btn-ghost btn-block" data-action="hide-result">Скрыть отчёт</button>')
    : '';

  animateCounters($('shift-result'));

  const month = currentMonthKey();
  let count = 0;
  let minutes = 0;
  let payout = 0;
  let net = 0;
  let km = 0;
  let liters = 0;
  let carCost = 0;
  for (const s of state.shifts) {
    if (!s.date.startsWith(month)) continue;
    const c = calcShift(s);
    count++;
    minutes += c.minutes;
    payout += c.payout;
    net += c.net;
    km += s.km;
    liters += c.liters;
    carCost += c.carCost;
  }
  const hours = minutes / 60;
  $('shift-totals').innerHTML = `
    <div class="mini-stats">
      <div class="mini-stat"><div class="hint">Смен · часов</div><b>${count} · ${num(hours)} ч</b></div>
      <div class="mini-stat"><div class="hint">Пробег · топливо</div><b>${num(km)} км · ${num(liters)} л</b></div>
      <div class="mini-stat"><div class="hint">Зачислено на баланс</div>
        <b class="amount-income" data-count="${round2(payout)}" data-key="tot-pay">${money(payout)}</b></div>
      <div class="mini-stat"><div class="hint">Чистыми с учётом авто</div>
        <b class="${net < 0 ? 'negative' : ''}" data-count="${round2(net)}" data-key="tot-net">${money(net)}</b>
        <div class="hint">авто: ${money(-carCost)}</div></div>
      <div class="mini-stat"><div class="hint">Ставка · по выплате</div><b>${hours > 0 ? `${money(payout / hours)}/ч` : '—'}</b></div>
      <div class="mini-stat"><div class="hint">Ставка · чистая</div><b>${hours > 0 ? `${money(net / hours)}/ч` : '—'}</b></div>
    </div>`;
  animateCounters($('shift-totals'));

  const list = [...state.shifts].sort(sortByDateDesc);
  if (!list.length) {
    $('shift-list').innerHTML = '<div class="empty">Смен пока нет — рассчитайте первую выше</div>';
    return;
  }
  $('shift-list').innerHTML = list.map((s) => {
    const c = calcShift(s);
    const r = rateShift(c.perHour);
    const linked = s.txId && state.tx.find((t) => t.id === s.txId);
    const status = linked
      ? (linked.pending ? pendingTag(linked) : '<span class="tag tag-paid">✓ выплачено</span>')
      : '';
    return `
      <div class="tx-item clickable" role="button" tabindex="0" data-action="open-shift" data-id="${esc(s.id)}">
        <div class="tx-icon">${r.emoji}</div>
        <div class="tx-main">
          <div class="tx-cat">${esc(humanDate(s.date))} · ${esc(s.start)}–${esc(s.end)}${status}</div>
          <div class="tx-note">${fmtDuration(c.minutes)} · ${num(s.km)} км · чистыми ${money(c.net)} · ${money(c.perHour)}/ч</div>
        </div>
        <div class="tx-amount income">${money(c.payout, { sign: true })}</div>
        <span class="chev" aria-hidden="true">›</span>
      </div>`;
  }).join('');
}

function updateShiftHint() {
  const start = $('sh-start').value;
  const end = $('sh-end').value;
  const gross = parseNum($('sh-gross').value) || 0;
  const km = parseNum($('sh-km').value) || 0;
  const cons = parseNum($('sh-cons').value) || 0;
  const price = state.settings.fuelPrice;
  const amortRate = state.settings.amortRate;
  const parts = [];
  if (start && end && start !== end) {
    const min = shiftMinutes(start, end);
    parts.push(`⏱ ${fmtDuration(min)} (${num(min / 60)} ч)${timeToMin(end) <= timeToMin(start) ? ' · через полночь' : ''}`);
  }
  const payout = gross > 0 ? gross * (1 - CONFIG.TAX_RATE) : 0;
  if (gross > 0) {
    parts.push(`💳 На баланс: <b class="amount-income">${money(payout)}</b> (налог ${money(gross * CONFIG.TAX_RATE)})`);
  }
  const liters = km > 0 && cons > 0 ? (km / 100) * cons : 0;
  const fuel = liters * price;
  const amort = km * amortRate;
  if (km > 0) {
    parts.push(`🚗 Авто: ${liters > 0 ? `топливо ${num(liters)} л ≈ ${money(fuel)} · ` : ''}амортизация ${money(amort)}`);
  }
  if (gross > 0 && km > 0) {
    parts.push(`📈 Чистыми с учётом авто ≈ <b>${money(payout - fuel - amort)}</b>`);
  }
  parts.push(`Топливо ${money(price)}/л · амортизация ${priceFmt(amortRate)} ${esc(cur())}/км · налог ${num(CONFIG.TAX_RATE * 100)}%`);
  $('sh-hint').innerHTML = parts.join('<br>');
}

/* ---------- 13. Рендер: Авто ---------- */
function renderCar() {
  const car = state.car;
  const titleParts = [car.brand, car.model].filter(Boolean);
  const fullTitle = titleParts.length ? titleParts.join(' ') : 'Мой автомобиль';
  const subParts = [car.gen, car.year ? `${car.year} г.` : '', car.engine].filter(Boolean);
  const subText = subParts.length ? subParts.join(' · ') : 'Нажмите «Профиль», чтобы указать марку, год и двигатель';

  $('car-hero').innerHTML = `
    <div class="car-card-top">
      <div class="car-title-wrap">
        <div class="car-name">
          <span class="car-color-dot" style="background:${esc(car.color)}"></span>
          <span>${esc(fullTitle)}</span>
        </div>
        <div class="car-sub">${esc(subText)}</div>
      </div>
      <button type="button" class="car-edit-btn" data-action="edit-car">✏️ Профиль</button>
    </div>
    <div class="odo-box">
      <div>
        <div class="odo-label">Текущий одометр</div>
        <div class="odo-val tabular">${kmFmt(car.odometer)}<span class="odo-unit">км</span></div>
      </div>
      <button type="button" class="odo-manual-btn" data-action="edit-odo">+ Пробег</button>
    </div>
  `;

  // Расчёт до следующего ТО
  const interval = car.serviceInterval || 8000;
  const driven = Math.max(0, car.odometer - car.lastServiceOdo);
  const remaining = interval - driven;
  const pct = Math.min(100, Math.max(0, (driven / interval) * 100));

  let statusCls = 'ok';
  let statusText = `Осталось ${kmFmt(remaining)} км`;
  if (remaining <= 0) {
    statusCls = 'over';
    statusText = `Просрочено на ${kmFmt(Math.abs(remaining))} км!`;
  } else if (remaining < 1000) {
    statusCls = 'warn';
    statusText = `Осталось ${kmFmt(remaining)} км (пора на ТО)`;
  }

  $('car-service-body').innerHTML = `
    <div class="service-stats">
      <div class="service-left ${statusCls} tabular">${statusText}</div>
      <div class="hint tabular">${kmFmt(driven)} / ${kmFmt(interval)} км</div>
    </div>
    <div class="service-bar">
      <div class="service-bar-fill ${statusCls}" style="width:${pct.toFixed(1)}%"></div>
    </div>
    <div class="service-meta">
      <span>Прошлое ТО: <b>${kmFmt(car.lastServiceOdo)} км</b></span>
      <span>${esc(humanDate(car.lastServiceDate))}</span>
    </div>
    <button type="button" class="btn btn-primary btn-block" data-action="done-service">✅ Я сделал ТО</button>
  `;

  $('car-auto-odo').checked = !!car.autoAddShiftKm;
  $('fu-odo').placeholder = car.odometer > 0 ? `сейчас ${kmFmt(car.odometer)}` : 'необязательно';

  renderFuel();

  // Журнал обслуживания
  const logs = [...(car.logs || [])].sort((a, b) => b.date.localeCompare(a.date) || b.odo - a.odo);
  if (!logs.length) {
    $('car-logs-list').innerHTML = '<div class="empty">Записей об обслуживании пока нет</div>';
  } else {
    $('car-logs-list').innerHTML = logs.map((l) => `
      <div class="tx-item">
        <div class="tx-icon">🔧</div>
        <div class="tx-main">
          <div class="tx-cat">${esc(humanDate(l.date))} · <span class="tabular">${kmFmt(l.odo)} км</span></div>
          <div class="tx-note">${esc(l.note || 'Плановое ТО')}</div>
        </div>
        ${l.cost > 0 ? `<div class="tx-amount expense">${money(-l.cost)}</div>` : ''}
        <button type="button" class="icon-btn" data-action="delete-car-log" data-id="${esc(l.id)}" aria-label="Удалить">✕</button>
      </div>
    `).join('');
  }
}

/* ---------- 13a. Топливо: статистика, сводка, история ---------- */

// Реальный расход «от бака до бака»: литры следующей заправки / км между заправками.
function fuelSegments() {
  const pts = state.fuel
    .filter((f) => f.odo > 0)
    .sort((a, b) => a.odo - b.odo || a.date.localeCompare(b.date) || a.ts - b.ts);
  const perEntry = new Map();
  let liters = 0;
  let km = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].odo - pts[i - 1].odo;
    if (d <= 0) continue;
    perEntry.set(pts[i].id, (pts[i].liters / d) * 100);
    liters += pts[i].liters;
    km += d;
  }
  return { perEntry, avg: km > 0 ? (liters / km) * 100 : null, km };
}

function fuelStats() {
  const month = currentMonthKey();
  const s = {
    litersAll: 0, litersMonth: 0, costAll: 0, costMonth: 0, countAll: state.fuel.length, countMonth: 0,
    burnAll: 0, burnMonth: 0, kmAll: 0, kmMonth: 0,
  };
  for (const f of state.fuel) {
    s.litersAll += f.liters;
    s.costAll += f.total;
    if (f.date.startsWith(month)) {
      s.litersMonth += f.liters;
      s.costMonth += f.total;
      s.countMonth++;
    }
  }
  for (const sh of state.shifts) {
    const l = calcShift(sh).liters;
    s.burnAll += l;
    s.kmAll += sh.km;
    if (sh.date.startsWith(month)) {
      s.burnMonth += l;
      s.kmMonth += sh.km;
    }
  }
  s.diffAll = s.litersAll - s.burnAll;
  s.diffMonth = s.litersMonth - s.burnMonth;
  s.avgPrice = s.litersAll > 0 ? s.costAll / s.litersAll : null;
  s.declared = s.kmAll > 0 && s.burnAll > 0 ? (s.burnAll / s.kmAll) * 100 : null;
  const seg = fuelSegments();
  s.real = seg.avg;
  s.realKm = seg.km;
  s.perEntry = seg.perEntry;
  return s;
}

function diffHTML(v) {
  if (Math.abs(v) < 0.005) return '0 л';
  const cls = v > 0 ? 'amount-income' : 'amount-expense';
  return `<span class="${cls}">${v > 0 ? '+' : '−'}${litersFmt(Math.abs(v))}</span>`;
}

function renderFuel() {
  const s = fuelStats();
  const row = (label, value, cls = '') => `<div class="rrow ${cls}"><span>${label}</span><span class="rv">${value}</span></div>`;
  const ratio = s.litersMonth > 0 ? (s.burnMonth / s.litersMonth) * 100 : (s.burnMonth > 0 ? 100 : 0);
  const barCls = ratio > 100 ? 'over' : (ratio > 85 ? 'warn' : '');
  const refills = (n) => `${n} ${plural(n, ['заправка', 'заправки', 'заправок'])}`;

  $('fuel-summary').innerHTML = `
    <div class="mini-stats">
      <div class="mini-stat">
        <div class="hint">Заправлено · ${esc(monthName())}</div>
        <b>${litersFmt(s.litersMonth)}</b>
        <div class="hint">${money(s.costMonth)} · ${refills(s.countMonth)}</div>
      </div>
      <div class="mini-stat">
        <div class="hint">Заправлено · всё время</div>
        <b>${litersFmt(s.litersAll)}</b>
        <div class="hint">${money(s.costAll)} · ${refills(s.countAll)}</div>
      </div>
      <div class="mini-stat">
        <div class="hint">В сменах · ${esc(monthName())}</div>
        <b>${litersFmt(s.burnMonth)}</b>
        <div class="hint">${num(s.kmMonth)} км в доставке</div>
      </div>
      <div class="mini-stat">
        <div class="hint">В сменах · всё время</div>
        <b>${litersFmt(s.burnAll)}</b>
        <div class="hint">${num(s.kmAll)} км в доставке</div>
      </div>
    </div>

    <div class="fuel-balance">
      <div class="bar-top">
        <span>Ушло на работу</span>
        <span class="tabular"><b>${Math.round(ratio)}%</b> <span class="hint">от заправленного</span></span>
      </div>
      <div class="bar"><div class="bar-fill ${barCls}" style="width:${Math.min(100, ratio).toFixed(1)}%"></div></div>
    </div>

    <div class="report-rows">
      ${row('Остаток / разница · месяц', diffHTML(s.diffMonth))}
      ${row('Остаток / разница · всё время', diffHTML(s.diffAll))}
      ${row('Реальный расход (бак-в-бак)', s.real != null ? `${num(s.real)} л/100 км` : '<span class="hint">нужно 2+ заправки с пробегом</span>')}
      ${row('Заявленный расход в сменах', s.declared != null ? `${num(s.declared)} л/100 км` : '—')}
      ${row('Средняя цена литра', s.avgPrice != null ? `${priceFmt(s.avgPrice)} ${cur()}` : '—')}
    </div>
    <div class="hint fuel-note">Разница = заправлено − сожжено в сменах. «+» — топливо осталось в баке или ушло на личные поездки,
      «−» — в работе израсходовано больше, чем заправлено с начала учёта.</div>`;

  const list = [...state.fuel].sort(sortByDateDesc);
  $('fuel-list').innerHTML = list.length
    ? list.map((f) => {
      const cons = s.perEntry.get(f.id);
      const meta = [
        `${priceFmt(f.price)} ${cur()}/л`,
        f.odo ? `${kmFmt(f.odo)} км` : '',
        cons != null ? `${num(cons)} л/100` : '',
      ].filter(Boolean).join(' · ');
      return `
        <div class="tx-item">
          <div class="tx-icon">⛽</div>
          <div class="tx-main">
            <div class="tx-cat">${esc(humanDate(f.date))} · ${litersFmt(f.liters)}${f.txId && state.tx.some((t) => t.id === f.txId) ? '<span class="tag">в расходах</span>' : ''}</div>
            <div class="tx-note">${meta}</div>
          </div>
          <div class="tx-amount expense">${money(-f.total)}</div>
          <button type="button" class="icon-btn" data-action="delete-fuel" data-id="${esc(f.id)}" aria-label="Удалить">✕</button>
        </div>`;
    }).join('')
    : '<div class="empty">Заправок пока нет — добавьте первую выше</div>';

  updateFuelHint();
}

function renderFuelStrip() {
  const month = currentMonthKey();
  const s = fuelStats();
  let spent = 0;
  for (const t of state.tx) {
    if (t.type === 'expense' && t.cat === 'Топливо' && t.date.startsWith(month)) spent += t.amount;
  }
  $('fuel-strip').innerHTML = `
    <button type="button" class="strip" data-action="go-car">
      <span class="tx-icon">⛽</span>
      <span class="strip-main">
        <span class="strip-title">Топливо · ${esc(monthName())}</span>
        <span class="hint">${litersFmt(s.litersMonth)} заправлено · ${litersFmt(s.burnMonth)} в сменах</span>
      </span>
      <span class="strip-val tabular">${money(spent)}</span>
      <span class="chev" aria-hidden="true">›</span>
    </button>`;
}

/* ---------- 14. Рендер: Настройки ---------- */
function fillSettingsForm() {
  $('set-currency').value = state.settings.currency;
  $('set-fuel').value = state.settings.fuelPrice;
  $('set-rate').value = state.settings.goodRate;
  $('set-amort').value = state.settings.amortRate;
}

function renderSettings() {
  const cats = state.settings.customCats || [];
  $('custom-cats-list').innerHTML = cats.length
    ? cats.map((c, i) => `
        <div class="tx-item">
          <div class="tx-icon">${esc(c.emoji)}</div>
          <div class="tx-main"><div class="tx-cat">${esc(c.name)}</div></div>
          <button type="button" class="icon-btn" data-action="delete-custom-cat" data-index="${i}" aria-label="Удалить">✕</button>
        </div>`).join('')
    : '<div class="empty">Нет своих категорий. Добавьте через «＋ Своя» в форме операции.</div>';

  const txChunks = splitIntoChunks(state.tx).length;
  const shChunks = splitIntoChunks(state.shifts).length;
  const fuChunks = splitIntoChunks(state.fuel).length;
  $('storage-info').innerHTML = `
    Хранилище: <b>${esc(Storage.backend.name)}</b><br>
    Операций: ${state.tx.length} (${txChunks} кл.) · Смен: ${state.shifts.length} (${shChunks} кл.) ·
    Заправок: ${state.fuel.length} (${fuChunks} кл.) · Авто: 1 кл.`;
}

function renderAll() {
  document.querySelectorAll('.js-month').forEach((el) => { el.textContent = monthName(); });
  document.querySelectorAll('.js-cur').forEach((el) => { el.textContent = cur(); });
  renderFinance();
  renderDelivery();
  renderCar();
  renderCalendar();
  renderSettings();
  updateShiftHint();
}

/* ---------- 15. Действия: Финансы ---------- */
function addTx(data) {
  const t = {
    id: uid(),
    type: data.type,
    amount: round2(data.amount),
    cat: data.cat,
    date: data.date || todayISO(),
    note: data.note || '',
    ts: Date.now(),
  };
  if (data.shiftId) t.shiftId = data.shiftId;
  if (data.fuelId) t.fuelId = data.fuelId;
  if (data.pending && t.type === 'income') t.pending = true;
  state.tx.push(t);
  Storage.save('tx');
  return t;
}

function onTxSubmit(e) {
  e.preventDefault();
  const amount = parseNum($('tx-amount').value);
  if (!(amount > 0)) {
    hapticNotify('error');
    toast('Введите сумму больше нуля');
    $('tx-amount').focus();
    return;
  }
  const t = addTx({
    type: state.ui.txType,
    amount,
    cat: state.ui.txCat,
    date: $('tx-date').value || todayISO(),
    note: $('tx-note').value.trim(),
  });
  $('tx-amount').value = '';
  $('tx-note').value = '';
  document.activeElement && document.activeElement.blur();
  renderAll();
  hapticNotify('success');
  toast(`${t.type === 'income' ? 'Доход' : 'Расход'} добавлен: ${catEmoji(t.cat)} ${money(t.amount)}`);
}

function onQuickSubmit(e) {
  e.preventDefault();
  const p = parseSmart($('quick-input').value, 'text');
  if (!p) {
    hapticNotify('error');
    toast('Не удалось распознать сумму. Пример: кофе 5.5');
    return;
  }
  $('quick-input').value = '';
  $('quick-input').blur();
  commitSmart(p);
}

function undoTx(id) {
  state.tx = state.tx.filter((x) => x.id !== id);
  Storage.save('tx');
  renderAll();
  toast('Отменено');
}

/* Применить распознанную фразу: операция/заправка — сразу с «Отменить», смена — предзаполненная форма */
function commitSmart(p, date = todayISO()) {
  if (p.kind === 'shift') {
    prefillShift(p);
    return;
  }
  if (p.kind === 'fuel') {
    const { f } = addFuelEntry({ date, liters: p.liters, price: p.price, total: p.total, odo: null, toExpense: true });
    renderAll();
    hapticNotify('success');
    toast(`⛽ Заправка ${num(f.liters)} л · ${money(f.total)} · в расходах`, { undo: () => undoFuel(f.id) });
    return;
  }
  const t = addTx({ type: p.type, amount: p.amount, cat: p.cat, note: p.note, date });
  renderAll();
  hapticNotify('success');
  toast(`${t.type === 'income' ? 'Доход' : 'Расход'}: ${catEmoji(t.cat)} ${t.cat} ${money(t.amount)}`, { undo: () => undoTx(t.id) });
}

function prefillShift(p) {
  closeSheet();
  switchTab('delivery');
  if (p.gross != null) $('sh-gross').value = p.gross;
  if (p.km != null) $('sh-km').value = p.km;
  if (p.cons != null) $('sh-cons').value = p.cons;
  if (p.start) $('sh-start').value = p.start;
  if (p.end) $('sh-end').value = p.end;
  $('sh-date').value = p.date || todayISO();
  updateShiftHint();
  flashCard($('shift-form').closest('.card'));
  hapticNotify('success');
  toast('Форма смены заполнена — проверьте время и нажмите «Рассчитать и сохранить»');
}

async function deleteTx(id) {
  const t = state.tx.find((x) => x.id === id);
  if (!t) return;
  const signed = t.type === 'income' ? t.amount : -t.amount;
  let extra = '';
  if (t.shiftId) extra = '\nСама смена останется в истории доставки.';
  else if (t.fuelId) extra = '\nСама заправка (литры) останется в истории во вкладке «Авто».';
  if (!(await tgConfirm(`Удалить запись «${t.cat}: ${money(signed, { sign: true })}»?${extra}`))) return;

  state.tx = state.tx.filter((x) => x.id !== id);
  if (t.shiftId) {
    const s = state.shifts.find((x) => x.id === t.shiftId);
    if (s) { s.txId = null; Storage.save('shifts'); }
  }
  if (t.fuelId) {
    const f = state.fuel.find((x) => x.id === t.fuelId);
    if (f) { f.txId = null; Storage.save('fuel'); }
  }
  Storage.save('tx');
  renderAll();
  toast('Запись удалена');
}

function addCustomCategory() {
  const name = $('custom-cat-name').value.trim().replace(/\s+/g, ' ');
  const emoji = $('custom-cat-emoji').value.trim() || '🏷️';
  if (!name) {
    toast('Введите название категории');
    $('custom-cat-name').focus();
    return;
  }
  const existing = allCategories().find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    state.ui.txCat = existing.name;
  } else {
    if (state.settings.customCats.length >= CONFIG.MAX_CUSTOM_CATS) {
      toast(`Максимум ${CONFIG.MAX_CUSTOM_CATS} своих категорий`);
      return;
    }
    state.settings.customCats.push({ name: name.slice(0, 20), emoji: emoji.slice(0, 8) });
    Storage.save('settings');
    state.ui.txCat = name.slice(0, 20);
    toast(`Категория «${name}» добавлена`);
  }
  $('custom-cat-name').value = '';
  $('custom-cat-emoji').value = '';
  $('custom-cat').hidden = true;
  renderCatChips();
  renderSettings();
}

/* ---------- 16. Действия: Доставка (с синхронизацией пробега) ---------- */
function failField(msg, id) {
  hapticNotify('error');
  toast(msg);
  if (id) $(id).focus();
}

function onShiftSubmit(e) {
  e.preventDefault();
  const gross = parseNum($('sh-gross').value);
  const kmRaw = $('sh-km').value.trim();
  const consRaw = $('sh-cons').value.trim();
  const km = kmRaw === '' ? 0 : parseNum(kmRaw);
  const cons = consRaw === '' ? 0 : parseNum(consRaw);
  const start = $('sh-start').value;
  const end = $('sh-end').value;
  const date = $('sh-date').value || todayISO();

  if (!(gross > 0)) return failField('Введите грязный доход за смену', 'sh-gross');
  if (!(km >= 0)) return failField('Некорректный пробег', 'sh-km');
  if (!(cons >= 0)) return failField('Некорректный расход топлива', 'sh-cons');
  if (km > 0 && !(cons > 0)) return failField('Укажите средний расход топлива (л/100 км)', 'sh-cons');
  if (!start) return failField('Укажите время начала смены', 'sh-start');
  if (!end) return failField('Укажите время конца смены', 'sh-end');
  if (start === end) return failField('Время начала и конца смены совпадает', 'sh-end');

  const shift = {
    id: uid(),
    date,
    start,
    end,
    gross: round2(gross),
    km: round2(km),
    cons: round2(cons),
    fuelPrice: state.settings.fuelPrice,
    taxRate: CONFIG.TAX_RATE,
    amortRate: state.settings.amortRate,
    txId: null,
    ts: Date.now(),
  };
  const c = calcShift(shift);
  // На баланс (категория «Доставка») идёт выплата = грязный − налог. Топливо и амортизация — только аналитика.
  const payout = round2(c.payout);

  if (payout > 0) {
    const t = addTx({
      type: 'income',
      amount: payout,
      cat: 'Доставка',
      date,
      note: `Смена ${num(c.hours)} ч, пробег ${num(shift.km)} км · грязными ${num(shift.gross)} − ${num(shift.taxRate * 100)}%`,
      shiftId: shift.id,
      pending: true,
    });
    shift.txId = t.id;
  }
  state.shifts.push(shift);

  // Автоприбавление пробега смены к одометру авто
  let odoAdded = false;
  if (state.car.autoAddShiftKm && shift.km > 0) {
    state.car.odometer = round2(state.car.odometer + shift.km);
    Storage.save('car');
    odoAdded = true;
  }

  if (cons > 0) state.settings.consumption = shift.cons;
  state.settings.lastStart = start;
  state.settings.lastEnd = end;

  Storage.save('shifts');
  Storage.save('settings');

  state.ui.lastShiftId = shift.id;
  $('sh-gross').value = '';
  $('sh-km').value = '';
  document.activeElement && document.activeElement.blur();
  renderAll();
  hapticNotify('success');

  const odoMsg = odoAdded ? ` · +${num(shift.km)} км к одометру` : '';
  toast(payout > 0
    ? `Смена сохранена · ${money(payout, { sign: true })} к выплате${odoMsg}`
    : `Смена сохранена${odoMsg}`);
  requestAnimationFrame(() => $('shift-result').scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function openShift(id) {
  const s = state.shifts.find((x) => x.id === id);
  if (!s) return;
  openSheet(`Смена · ${humanDate(s.date)}`, shiftDetailHTML(s), { type: 'shift', id });
}

// Перевести запись смены, созданную по старой формуле (v4), на выплату «грязный − 13%»
function fixShiftTx(id) {
  const s = state.shifts.find((x) => x.id === id);
  if (!s) return;
  const linked = s.txId && state.tx.find((t) => t.id === s.txId);
  if (!linked) return;
  const payout = round2(calcShift(s).payout);
  if (!(payout > 0)) return;
  if (linked.type !== 'income') {
    linked.type = 'income';
    delete linked.pending;
  }
  linked.amount = payout;
  Storage.save('tx');
  renderAll();
  openShift(id);
  hapticNotify('success');
  toast(`Запись пересчитана: ${money(payout, { sign: true })}`);
}

async function deleteShift(id) {
  const s = state.shifts.find((x) => x.id === id);
  if (!s) return;
  const net = calcShift(s).payout;
  const linked = s.txId ? state.tx.find((t) => t.id === s.txId) : null;
  let removeTx = false;

  if (linked) {
    const linkedSigned = linked.type === 'income' ? linked.amount : -linked.amount;
    const choice = await tgPopup({
      title: 'Удалить смену?',
      message: `Смена ${humanDate(s.date)} (${money(net, { sign: true })}).\n`
        + `Удалить также связанную запись из «Финансов» (${money(linkedSigned, { sign: true })})?`,
      buttons: [
        { id: 'both', type: 'destructive', text: 'Смену и запись' },
        { id: 'shift', type: 'default', text: 'Только смену' },
        { type: 'cancel' },
      ],
    }, () => {
      if (!window.confirm(`Удалить смену ${humanDate(s.date)}?`)) return null;
      return window.confirm(`Удалить также связанную запись дохода (${money(linkedSigned, { sign: true })}) из «Финансов»?`)
        ? 'both' : 'shift';
    });
    if (choice !== 'both' && choice !== 'shift') return;
    removeTx = choice === 'both';
  } else if (!(await tgConfirm(`Удалить смену ${humanDate(s.date)} (${money(net, { sign: true })})?`))) {
    return;
  }

  state.shifts = state.shifts.filter((x) => x.id !== id);
  if (linked) {
    if (removeTx) state.tx = state.tx.filter((t) => t.id !== linked.id);
    else delete linked.shiftId;
    Storage.save('tx');
  }
  if (state.ui.lastShiftId === id) state.ui.lastShiftId = null;
  Storage.save('shifts');
  closeSheet();
  renderAll();
  toast(removeTx ? 'Смена и запись дохода удалены' : 'Смена удалена');
}

/* ---------- 17. Действия: Авто (Профиль, одометр, ТО) ---------- */
function openEditCarSheet() {
  const c = state.car;
  state.ui.selectedCarColor = c.color || '#64748b';
  openSheet('Профиль автомобиля', `
    <div class="row2">
      <label class="field">
        <span>Марка</span>
        <input id="car-brand" type="text" maxlength="30" placeholder="Volkswagen" value="${esc(c.brand)}">
      </label>
      <label class="field">
        <span>Модель</span>
        <input id="car-model" type="text" maxlength="30" placeholder="Passat" value="${esc(c.model)}">
      </label>
    </div>
    <div class="row2">
      <label class="field">
        <span>Поколение</span>
        <input id="car-gen" type="text" maxlength="30" placeholder="B6 / E46 / II рест." value="${esc(c.gen)}">
      </label>
      <label class="field">
        <span>Год выпуска</span>
        <input id="car-year" type="text" inputmode="numeric" maxlength="4" placeholder="2008" value="${esc(c.year)}">
      </label>
    </div>
    <label class="field">
      <span>Двигатель (объём, тип, мощность)</span>
      <input id="car-engine" type="text" maxlength="40" placeholder="1.9 TDI 105 л.с." value="${esc(c.engine)}">
    </label>
    <label class="field">
      <span>Текущий общий пробег, км</span>
      <input id="car-odo-input" class="tabular" type="text" inputmode="decimal" placeholder="245000" value="${c.odometer || ''}">
    </label>
    <div class="field">
      <span>Цвет автомобиля</span>
      <div class="color-swatches" id="car-color-swatches">
        ${CAR_COLORS.map((col) => `
          <button type="button" class="swatch ${col.hex.toLowerCase() === state.ui.selectedCarColor.toLowerCase() ? 'active' : ''}"
            style="background:${col.hex}" data-action="pick-car-color" data-color="${col.hex}" aria-label="${col.name}"></button>
        `).join('')}
      </div>
    </div>
    <button type="button" class="btn btn-primary btn-block" data-action="save-car-profile">Сохранить профиль</button>
  `);
}

function saveCarProfile() {
  const odoVal = $('car-odo-input').value.trim();
  const odo = odoVal === '' ? 0 : parseNum(odoVal);
  if (!(odo >= 0)) return failField('Некорректный пробег', 'car-odo-input');

  state.car.brand = $('car-brand').value.trim().slice(0, 30);
  state.car.model = $('car-model').value.trim().slice(0, 30);
  state.car.gen = $('car-gen').value.trim().slice(0, 30);
  state.car.year = $('car-year').value.trim().slice(0, 10);
  state.car.engine = $('car-engine').value.trim().slice(0, 40);
  state.car.color = state.ui.selectedCarColor;
  state.car.odometer = round2(odo);

  Storage.save('car');
  closeSheet();
  renderCar();
  hapticNotify('success');
  toast('Профиль автомобиля сохранён');
}

function openEditOdoSheet() {
  openSheet('Обновить пробег вручную', `
    <p class="hint">Текущий пробег: <b>${kmFmt(state.car.odometer)} км</b>. Вы можете прибавить пробег за личные поездки или задать точное значение с приборной панели.</p>
    <label class="field">
      <span>Прибавить километров (+ км)</span>
      <input id="odo-add-val" class="tabular" type="text" inputmode="decimal" placeholder="Например: 45">
    </label>
    <button type="button" class="btn btn-primary btn-block" data-action="apply-odo-add">Прибавить к одометру</button>
    <div class="or">или установить точное значение</div>
    <label class="field">
      <span>Новый общий пробег, км</span>
      <input id="odo-exact-val" class="tabular" type="text" inputmode="decimal" value="${Math.round(state.car.odometer)}">
    </label>
    <button type="button" class="btn btn-block" data-action="apply-odo-exact">Установить точный пробег</button>
  `);
}

function applyOdoAdd() {
  const add = parseNum($('odo-add-val').value);
  if (!(add > 0)) return failField('Введите пробег больше нуля', 'odo-add-val');
  state.car.odometer = round2(state.car.odometer + add);
  Storage.save('car');
  closeSheet();
  renderCar();
  hapticNotify('success');
  toast(`+${num(add)} км добавлено к одометру`);
}

function applyOdoExact() {
  const exact = parseNum($('odo-exact-val').value);
  if (!(exact >= 0)) return failField('Некорректный пробег', 'odo-exact-val');
  state.car.odometer = round2(exact);
  Storage.save('car');
  closeSheet();
  renderCar();
  hapticNotify('success');
  toast(`Одометр обновлён: ${kmFmt(state.car.odometer)} км`);
}

function openEditServiceSheet() {
  const c = state.car;
  openSheet('Настройки интервала ТО', `
    <label class="field">
      <span>Интервал замены (км)</span>
      <input id="srv-interval" class="tabular" type="text" inputmode="numeric" placeholder="8000" value="${c.serviceInterval || 8000}">
    </label>
    <label class="field">
      <span>Пробег на момент последнего ТО (км)</span>
      <input id="srv-last-odo" class="tabular" type="text" inputmode="numeric" value="${Math.round(c.lastServiceOdo)}">
    </label>
    <label class="field">
      <span>Дата последнего ТО</span>
      <input id="srv-last-date" type="date" value="${esc(c.lastServiceDate || todayISO())}">
    </label>
    <button type="button" class="btn btn-primary btn-block" data-action="save-service-settings">Сохранить настройки ТО</button>
  `);
}

function saveServiceSettings() {
  const interval = parseNum($('srv-interval').value);
  const lastOdo = parseNum($('srv-last-odo').value);
  const lastDate = $('srv-last-date').value || todayISO();

  if (!(interval > 0)) return failField('Интервал должен быть больше 0 км', 'srv-interval');
  if (!(lastOdo >= 0)) return failField('Некорректный пробег прошлого ТО', 'srv-last-odo');

  state.car.serviceInterval = Math.round(interval);
  state.car.lastServiceOdo = round2(lastOdo);
  state.car.lastServiceDate = lastDate;

  Storage.save('car');
  closeSheet();
  renderCar();
  hapticNotify('success');
  toast('Параметры ТО обновлены');
}

function openDoneServiceSheet(isLogOnly = false) {
  const odoNow = Math.round(state.car.odometer);
  const title = isLogOnly ? 'Добавить запись в журнал' : 'Фиксация пройденного ТО';
  const btnText = isLogOnly ? 'Сохранить запись' : '✅ Сбросить счётчик и сохранить';
  openSheet(title, `
    <p class="hint">${isLogOnly
      ? 'Запишите выполненные работы в историю обслуживания автомобиля.'
      : 'Текущий пробег и дата запишутся как точка отсчёта нового интервала ТО.'}</p>
    <div class="row2">
      <label class="field">
        <span>Пробег, км</span>
        <input id="log-odo" class="tabular" type="text" inputmode="numeric" value="${odoNow}">
      </label>
      <label class="field">
        <span>Дата</span>
        <input id="log-date" type="date" value="${todayISO()}">
      </label>
    </div>
    <label class="field">
      <span>Что сделано (заметка)</span>
      <textarea id="log-note" rows="3" placeholder="Замена масла, масляного и воздушного фильтра…"></textarea>
    </label>
    <label class="field">
      <span>Стоимость работ/запчастей, <span class="js-cur">${cur()}</span> (необязательно)</span>
      <input id="log-cost" class="tabular" type="text" inputmode="decimal" placeholder="0.00">
    </label>
    <div class="switch-row" style="margin-bottom:14px">
      <div class="switch-info">
        <div class="switch-title" style="font-size:14px">Списать стоимость в «Финансы»</div>
        <div class="hint">Создаст расход в категории «Авто / ТО»</div>
      </div>
      <label class="switch">
        <input type="checkbox" id="log-add-tx" checked>
        <span class="slider"></span>
      </label>
    </div>
    <button type="button" class="btn btn-primary btn-block" data-action="confirm-done-service" data-logonly="${isLogOnly ? '1' : '0'}">${btnText}</button>
  `);
}

function confirmDoneService(isLogOnly) {
  const odo = parseNum($('log-odo').value);
  const date = $('log-date').value || todayISO();
  const note = $('log-note').value.trim() || 'Плановое ТО';
  const costVal = $('log-cost').value.trim();
  const cost = costVal === '' ? 0 : parseNum(costVal);
  const addToFinance = $('log-add-tx').checked;

  if (!(odo >= 0)) return failField('Укажите корректный пробег', 'log-odo');
  if (!(cost >= 0)) return failField('Некорректная стоимость', 'log-cost');

  if (!isLogOnly) {
    state.car.lastServiceOdo = round2(odo);
    state.car.lastServiceDate = date;
    if (odo > state.car.odometer) state.car.odometer = round2(odo);
  }

  state.car.logs.unshift({
    id: uid(),
    date,
    odo: Math.round(odo),
    note: note.slice(0, 200),
    cost: round2(cost),
  });
  Storage.save('car');

  if (cost > 0 && addToFinance) {
    addTx({
      type: 'expense',
      amount: round2(cost),
      cat: 'Авто / ТО',
      date,
      note: `${note} (${kmFmt(odo)} км)`,
    });
  }

  closeSheet();
  renderAll();
  hapticNotify('success');
  toast(isLogOnly ? 'Запись добавлена в журнал' : 'ТО зафиксировано, счётчик сброшен!');
}

async function deleteCarLog(id) {
  if (!(await tgConfirm('Удалить эту запись из журнала обслуживания?'))) return;
  state.car.logs = state.car.logs.filter((l) => l.id !== id);
  Storage.save('car');
  renderCar();
  toast('Запись удалена');
}

/* ---------- 17a. Действия: Заправки ---------- */
function recalcFuelTotal() {
  const liters = parseNum($('fu-liters').value);
  const price = parseNum($('fu-price').value);
  $('fu-total').value = liters > 0 && price > 0 ? round2(liters * price).toFixed(2) : '';
}

function onFuelInput(e) {
  if (e.target.id === 'fu-total') {
    state.ui.fuelTotalTouched = e.target.value.trim() !== '';
  } else if (!state.ui.fuelTotalTouched) {
    recalcFuelTotal();
  }
  updateFuelHint();
}

function updateFuelHint() {
  const liters = parseNum($('fu-liters').value);
  const price = parseNum($('fu-price').value);
  const total = parseNum($('fu-total').value);
  const parts = [];
  $('fu-recalc').hidden = !state.ui.fuelTotalTouched;
  if (state.ui.fuelTotalTouched && liters > 0 && total > 0) {
    const real = total / liters;
    if (!(price > 0) || Math.abs(real - price) >= 0.005) {
      parts.push(`Сумма изменена вручную · фактически ${priceFmt(real)} ${cur()}/л`);
    }
  }
  const odo = parseNum($('fu-odo').value);
  const lastWithOdo = state.fuel.filter((f) => f.odo > 0).sort((a, b) => b.odo - a.odo)[0];
  if (odo > 0 && liters > 0 && lastWithOdo && odo > lastWithOdo.odo) {
    const d = odo - lastWithOdo.odo;
    parts.push(`С прошлой заправки ${kmFmt(d)} км → ≈ ${num((liters / d) * 100)} л/100 км (если бак был полным)`);
  }
  $('fu-hint').innerHTML = parts.map(esc).join('<br>');
}

function resetFuelForm() {
  $('fu-liters').value = '';
  $('fu-total').value = '';
  $('fu-odo').value = '';
  $('fu-price').value = state.settings.fuelPrice;
  $('fu-date').value = todayISO();
  state.ui.fuelTotalTouched = false;
}

function addFuelEntry({ date, liters, price, total, odo = null, toExpense = true }) {
  const f = {
    id: uid(),
    date,
    liters: round2(liters),
    price: Math.round(price * 1000) / 1000,
    total: round2(total),
    odo: odo ? Math.round(odo) : null,
    txId: null,
    ts: Date.now(),
  };
  if (toExpense) {
    const t = addTx({
      type: 'expense',
      amount: f.total,
      cat: 'Топливо',
      date,
      note: `Заправка ${num(f.liters)} л × ${priceFmt(f.price)}${f.odo ? ` · ${kmFmt(f.odo)} км` : ''}`,
      fuelId: f.id,
    });
    f.txId = t.id;
  }
  state.fuel.push(f);
  Storage.save('fuel');

  let odoUpdated = false;
  if (f.odo && f.odo > state.car.odometer) {
    state.car.odometer = f.odo;
    Storage.save('car');
    odoUpdated = true;
  }
  return { f, odoUpdated };
}

function undoFuel(id) {
  const f = state.fuel.find((x) => x.id === id);
  if (!f) return;
  state.fuel = state.fuel.filter((x) => x.id !== id);
  if (f.txId) {
    state.tx = state.tx.filter((t) => t.id !== f.txId);
    Storage.save('tx');
  }
  Storage.save('fuel');
  renderAll();
  toast('Заправка отменена');
}

function onFuelSubmit(e) {
  e.preventDefault();
  const liters = parseNum($('fu-liters').value);
  const price = parseNum($('fu-price').value);
  const totalRaw = $('fu-total').value.trim();
  const odoRaw = $('fu-odo').value.trim();
  const date = $('fu-date').value || todayISO();

  if (!(liters > 0)) return failField('Укажите количество литров', 'fu-liters');
  if (!(price > 0)) return failField('Укажите цену за литр', 'fu-price');
  const total = totalRaw === '' ? round2(liters * price) : parseNum(totalRaw);
  if (!(total > 0)) return failField('Некорректная итоговая сумма', 'fu-total');
  const odo = odoRaw === '' ? null : parseNum(odoRaw);
  if (odo !== null && !(odo > 0)) return failField('Некорректный пробег одометра', 'fu-odo');

  const { f, odoUpdated } = addFuelEntry({ date, liters, price, total, odo, toExpense: $('fu-expense').checked });
  const odoMsg = odoUpdated ? ' · одометр обновлён' : '';

  resetFuelForm();
  document.activeElement && document.activeElement.blur();
  renderAll();
  hapticNotify('success');
  toast(`⛽ ${num(f.liters)} л · ${money(f.total)}${f.txId ? ' · в расходах' : ''}${odoMsg}`);
}

async function deleteFuel(id) {
  const f = state.fuel.find((x) => x.id === id);
  if (!f) return;
  const linked = f.txId ? state.tx.find((t) => t.id === f.txId) : null;
  const label = `${humanDate(f.date)}: ${num(f.liters)} л, ${money(f.total)}`;
  let removeTx = false;

  if (linked) {
    const choice = await tgPopup({
      title: 'Удалить заправку?',
      message: `Заправка ${label}.\nУдалить также связанный расход «Топливо» из «Финансов»?`,
      buttons: [
        { id: 'both', type: 'destructive', text: 'Заправку и расход' },
        { id: 'fuel', type: 'default', text: 'Только заправку' },
        { type: 'cancel' },
      ],
    }, () => {
      if (!window.confirm(`Удалить заправку ${label}?`)) return null;
      return window.confirm('Удалить также связанный расход «Топливо» из «Финансов»?') ? 'both' : 'fuel';
    });
    if (choice !== 'both' && choice !== 'fuel') return;
    removeTx = choice === 'both';
  } else if (!(await tgConfirm(`Удалить заправку ${label}?`))) {
    return;
  }

  state.fuel = state.fuel.filter((x) => x.id !== id);
  if (linked) {
    if (removeTx) state.tx = state.tx.filter((t) => t.id !== linked.id);
    else delete linked.fuelId;
    Storage.save('tx');
  }
  Storage.save('fuel');
  renderAll();
  toast(removeTx ? 'Заправка и расход удалены' : 'Заправка удалена');
}

/* ---------- 17b. Календарь: карта смен и финансов ---------- */
function shiftMonthKey(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

function monthTitle(key) {
  const [y, m] = key.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(/\s*г\.?$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Сводка по дням для префикса даты ('YYYY-MM' — месяц, 'YYYY-MM-DD' — день)
function dayIndex(prefix) {
  const map = new Map();
  const get = (d) => {
    if (!map.has(d)) {
      map.set(d, { shifts: [], fuel: [], tx: [], inc: 0, exp: 0, payout: 0, net: 0, minutes: 0, km: 0, liters: 0, otherInc: 0 });
    }
    return map.get(d);
  };
  for (const s of state.shifts) {
    if (!s.date.startsWith(prefix)) continue;
    const c = calcShift(s);
    const d = get(s.date);
    d.shifts.push(s);
    d.payout += c.payout;
    d.net += c.net;
    d.minutes += c.minutes;
    d.km += s.km;
    d.liters += c.liters;
  }
  for (const f of state.fuel) {
    if (f.date.startsWith(prefix)) get(f.date).fuel.push(f);
  }
  for (const t of state.tx) {
    if (!t.date.startsWith(prefix)) continue;
    const d = get(t.date);
    d.tx.push(t);
    if (t.type === 'income') {
      d.inc += t.amount;
      if (!t.shiftId) d.otherInc += t.amount;
    } else {
      d.exp += t.amount;
    }
  }
  return map;
}

function compactAmount(v) {
  const a = Math.abs(v);
  if (a >= 10000) return `${Math.round(a / 1000)}k`;
  if (a >= 1000) return `${(a / 1000).toFixed(1).replace('.', ',')}k`;
  return String(Math.round(a));
}

function renderCalendar(dir = 0) {
  if (!state.ui.calMonth) state.ui.calMonth = currentMonthKey();
  const key = state.ui.calMonth;
  const idx = dayIndex(key);

  $('cal-title').textContent = monthTitle(key);
  $('cal-today').hidden = key === currentMonthKey();

  // Сводка за месяц
  let days = 0;
  let km = 0;
  let liters = 0;
  let payout = 0;
  let spent = 0;
  let income = 0;
  for (const d of idx.values()) {
    if (d.shifts.length) days++;
    km += d.km;
    liters += d.liters;
    payout += d.payout;
    spent += d.exp;
    income += d.inc;
  }
  $('cal-summary').innerHTML = `
    <div class="mini-stat"><div class="hint">Дней отработано</div><b data-count="${days}" data-fmt="int" data-key="cal-days">${days}</b></div>
    <div class="mini-stat"><div class="hint">Пробег в сменах</div><b data-count="${round2(km)}" data-fmt="km" data-key="cal-km">${kmFmt(km)} км</b></div>
    <div class="mini-stat"><div class="hint">Сожжено топлива</div><b data-count="${round2(liters)}" data-fmt="liters" data-key="cal-l">${litersFmt(liters)}</b></div>
    <div class="mini-stat"><div class="hint">Заработано на баланс</div><b class="amount-income" data-count="${round2(payout)}" data-key="cal-pay">${money(payout)}</b></div>
    <div class="mini-stat"><div class="hint">Все доходы</div><b data-count="${round2(income)}" data-key="cal-inc">${money(income)}</b></div>
    <div class="mini-stat"><div class="hint">Потрачено</div><b class="amount-expense" data-count="${round2(spent)}" data-key="cal-exp">${money(spent)}</b></div>`;
  animateCounters($('cal-summary'));

  // Сетка месяца (неделя с понедельника)
  const [y, m] = key.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const total = new Date(y, m, 0).getDate();
  const today = todayISO();
  let html = '';
  for (let i = 0; i < lead; i++) html += '<div class="cal-blank"></div>';
  for (let day = 1; day <= total; day++) {
    const iso = `${key}-${pad2(day)}`;
    const d = idx.get(iso);
    const wd = (lead + day - 1) % 7;
    const cls = ['cal-day'];
    if (iso === today) cls.push('today');
    if (iso === state.ui.calSelected) cls.push('selected');
    if (wd >= 5) cls.push('weekend');
    if (iso > today) cls.push('future');
    let amt = '';
    let dots = '';
    const label = [];
    if (d) {
      if (d.shifts.length) {
        cls.push('has-shift');
        amt = `<span class="cal-amt">${compactAmount(d.payout)}</span>`;
        dots += '<i class="dot dot-shift"></i>';
        label.push(`смена ${money(d.payout)}`);
      }
      if (d.exp > 0) { dots += '<i class="dot dot-exp"></i>'; label.push(`расходы ${money(d.exp)}`); }
      if (d.otherInc > 0) { dots += '<i class="dot dot-inc"></i>'; label.push(`доход ${money(d.otherInc)}`); }
    }
    html += `
      <button type="button" class="${cls.join(' ')}" data-action="cal-day" data-date="${iso}"
        aria-label="${day}${label.length ? `: ${esc(label.join(', '))}` : ''}">
        <span class="cal-num">${day}</span>
        ${amt}
        <span class="cal-dots">${dots}</span>
      </button>`;
  }
  const cells = lead + total;
  for (let i = cells; i < Math.ceil(cells / 7) * 7; i++) html += '<div class="cal-blank"></div>';

  const grid = $('cal-grid');
  grid.innerHTML = html;
  if (dir) {
    grid.classList.remove('slide-l', 'slide-r');
    void grid.offsetWidth;
    grid.classList.add(dir > 0 ? 'slide-l' : 'slide-r');
  }
}

function calGo(delta) {
  state.ui.calMonth = shiftMonthKey(state.ui.calMonth || currentMonthKey(), delta);
  haptic('light');
  renderCalendar(delta);
}

function daySheetHTML(iso) {
  const d = dayIndex(iso).get(iso);
  const addBtn = `<button type="button" class="btn btn-primary btn-block" data-action="day-add-menu" data-date="${iso}">＋ Добавить запись за этот день</button>`;
  if (!d) {
    return `<div class="empty day-empty">📭 В этот день записей нет</div>${addBtn}`;
  }
  const balance = d.inc - d.exp;
  let html = `
    <div class="report-tiles day-tiles">
      <div class="tile"><div class="hint">Доходы</div><div class="tile-value amount-income">${money(d.inc, { sign: true })}</div></div>
      <div class="tile"><div class="hint">Расходы</div><div class="tile-value">${money(-d.exp)}</div></div>
      <div class="tile"><div class="hint">Итог дня</div><div class="tile-value ${balance < 0 ? 'negative' : 'amount-income'}">${money(balance, { sign: true })}</div></div>
    </div>`;

  if (d.shifts.length) {
    html += `<div class="detail-group"><div class="detail-title">🛵 Смены доставки</div>
      ${d.shifts.map((s) => {
        const c = calcShift(s);
        const r = rateShift(c.perHour);
        return `
          <div class="tx-item clickable" role="button" tabindex="0" data-action="open-shift" data-id="${esc(s.id)}">
            <div class="tx-icon">${r.emoji}</div>
            <div class="tx-main">
              <div class="tx-cat">${esc(s.start)}–${esc(s.end)} · ${fmtDuration(c.minutes)}</div>
              <div class="tx-note">${num(s.km)} км · ${litersFmt(c.liters)} · чистыми ${money(c.net)}</div>
            </div>
            <div class="tx-amount income">${money(c.payout, { sign: true })}</div>
            <span class="chev" aria-hidden="true">›</span>
          </div>`;
      }).join('')}
      ${d.shifts.length > 1 ? rrow('Итого на баланс', money(d.payout), 'total') : ''}
    </div>`;
  }

  if (d.fuel.length) {
    html += `<div class="detail-group"><div class="detail-title">⛽ Заправки</div>
      ${d.fuel.map((f) => `
        <div class="tx-item">
          <div class="tx-icon">⛽</div>
          <div class="tx-main">
            <div class="tx-cat">${litersFmt(f.liters)}</div>
            <div class="tx-note">${priceFmt(f.price)} ${esc(cur())}/л${f.odo ? ` · ${kmFmt(f.odo)} км` : ''}</div>
          </div>
          <div class="tx-amount expense">${money(-f.total)}</div>
        </div>`).join('')}
    </div>`;
  }

  const ops = d.tx.filter((t) => !t.shiftId && !t.fuelId).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  if (ops.length) {
    html += `<div class="detail-group"><div class="detail-title">💳 Доходы и расходы</div>
      ${ops.map((t) => `
        <div class="tx-item">
          <div class="tx-icon">${esc(catEmoji(t.cat))}</div>
          <div class="tx-main">
            <div class="tx-cat">${esc(t.cat)}${t.pending ? pendingTag(t) : ''}</div>
            ${t.note ? `<div class="tx-note">${esc(t.note)}</div>` : ''}
          </div>
          <div class="tx-amount ${t.pending ? 'pending' : t.type}">${money(t.type === 'income' ? t.amount : -t.amount, { sign: true })}</div>
        </div>`).join('')}
    </div>`;
  }
  return html + addBtn;
}

function openDaySheet(iso) {
  state.ui.calSelected = iso;
  document.querySelectorAll('#cal-grid .cal-day').forEach((el) => el.classList.toggle('selected', el.dataset.date === iso));
  openSheet(fullDate(iso), daySheetHTML(iso), { type: 'day', iso });
}

function openDayAddMenu(iso) {
  openSheet(fullDate(iso), `
    <p class="hint">Что добавить за <b>${esc(humanDate(iso).toLowerCase())}</b>?</p>
    <div class="day-add-grid">
      <button type="button" class="day-add-btn" data-action="day-add" data-kind="tx" data-date="${iso}">
        <span class="tx-icon">💳</span><span><b>Расход или доход</b><span class="hint">операция в «Финансах»</span></span>
      </button>
      <button type="button" class="day-add-btn" data-action="day-add" data-kind="shift" data-date="${iso}">
        <span class="tx-icon">🛵</span><span><b>Смена доставки</b><span class="hint">калькулятор смены</span></span>
      </button>
      <button type="button" class="day-add-btn" data-action="day-add" data-kind="fuel" data-date="${iso}">
        <span class="tx-icon">⛽</span><span><b>Заправка</b><span class="hint">литры и стоимость</span></span>
      </button>
    </div>
    <button type="button" class="btn btn-ghost btn-block" data-action="cal-day" data-date="${iso}">← Назад к дню</button>`,
  { type: 'day-add', iso });
}

function addForDay(kind, iso) {
  closeSheet();
  const go = (tab, dateId, formId, focusId) => {
    switchTab(tab);
    $(dateId).value = iso;
    const card = $(formId).closest('.card');
    flashCard(card);
    requestAnimationFrame(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    try { $(focusId).focus({ preventScroll: true }); } catch (e) { /* noop */ }
  };
  if (kind === 'tx') go('finance', 'tx-date', 'tx-form', 'tx-amount');
  else if (kind === 'shift') { go('delivery', 'sh-date', 'shift-form', 'sh-gross'); updateShiftHint(); }
  else if (kind === 'fuel') go('car', 'fu-date', 'fuel-form', 'fu-liters');
  toast(`Дата записи: ${humanDate(iso)}`);
}

// Свайп по сетке календаря — переключение месяца
function setupCalendarSwipe() {
  const vp = $('cal-viewport');
  let x0 = null;
  let y0 = 0;
  vp.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  vp.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dy) < 40) calGo(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* ---------- 17c. Голосовой ввод (Web Speech API, ru-RU) ---------- */
const Voice = { rec: null, active: false, final: '', interim: '', error: null, timer: null };
const speechCtor = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

const MIC_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>`;

function voiceSheetHTML() {
  return `
    <div class="voice" id="voice">
      <button type="button" class="voice-mic" data-action="voice-toggle" aria-label="Микрофон">
        <span class="ring"></span><span class="ring"></span><span class="ring"></span>
        ${MIC_SVG}
      </button>
      <div class="voice-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="voice-status" id="voice-status">Подключаю микрофон…</div>
      <div class="voice-text" id="voice-text"><span class="hint">Говорите — текст появится здесь</span></div>
      <div class="voice-preview" id="voice-preview"></div>
      <div id="voice-actions"></div>
      <div class="voice-examples">
        <div class="detail-title">Примеры фраз</div>
        <span>«кофе пять пятьдесят»</span><span>«потратил 25 рублей на еду»</span>
        <span>«заправка 40 литров на 98 рублей»</span><span>«плюс 300 рублей подарок»</span>
        <span>«смена грязными 180 пробег 140 расход 8.5»</span>
      </div>
    </div>`;
}

function setVoiceUI(mode, status) {
  const root = $('voice');
  document.querySelectorAll('.mic-btn, .voice-chip').forEach((b) => b.classList.toggle('listening', mode === 'listening'));
  if (!root) return;
  root.classList.remove('listening', 'done', 'fail', 'idle');
  root.classList.add(mode);
  if (status != null) $('voice-status').textContent = status;
}

function renderVoiceText() {
  const el = $('voice-text');
  if (!el) return;
  const text = `${Voice.final}${Voice.interim}`.trim();
  el.innerHTML = text
    ? `<span>${esc(Voice.final)}</span><span class="interim">${esc(Voice.interim)}</span>`
    : '<span class="hint">Говорите — текст появится здесь</span>';
  const p = text ? parseSmart(text, 'voice') : null;
  $('voice-preview').innerHTML = p ? smartPreviewHTML(p) : '';
}

// Фолбэк: API недоступен (iOS WebView, запрет системы) → фокус в поле быстрого ввода для диктовки с клавиатуры
function voiceFallback(msg) {
  stopVoice(true);
  if (state.ui.sheetCtx && state.ui.sheetCtx.type === 'voice') closeSheet();
  switchTab('finance');
  const inp = $('quick-input');
  try { inp.focus(); } catch (e) { /* noop */ }
  inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
  flashCard(inp.closest('.card'));
  toast(msg || 'Голосовой ввод заблокирован в этом приложении — нажмите 🎙 на клавиатуре и продиктуйте');
}

function startVoice() {
  if (!speechCtor()) {
    voiceFallback('Распознавание речи недоступно здесь — используйте 🎙 диктовку на клавиатуре телефона');
    return;
  }
  openSheet('Голосовой ввод', voiceSheetHTML(), { type: 'voice' });
  beginRecognition();
}

function beginRecognition() {
  const SR = speechCtor();
  let rec;
  try { rec = new SR(); } catch (e) { voiceFallback(); return; }
  Voice.rec = rec;
  Voice.final = '';
  Voice.interim = '';
  Voice.error = null;
  rec.lang = 'ru-RU';
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  rec.onstart = () => setVoiceUI('listening', 'Слушаю… говорите');
  rec.onresult = (e) => {
    let fin = '';
    let int = '';
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) fin += r[0].transcript; else int += r[0].transcript;
    }
    Voice.final = fin;
    Voice.interim = int;
    renderVoiceText();
  };
  rec.onerror = (e) => { Voice.error = e.error || 'error'; };
  rec.onend = () => onVoiceEnd(rec);
  $('voice-actions') && ($('voice-actions').innerHTML = '');
  try {
    rec.start();
    Voice.active = true;
    setVoiceUI('listening', 'Слушаю… говорите');
    haptic('medium');
  } catch (e) {
    Voice.rec = null;
    voiceFallback();
  }
}

function stopVoice(abort = false) {
  clearTimeout(Voice.timer);
  const rec = Voice.rec;
  Voice.active = false;
  if (rec) {
    if (abort) {
      Voice.rec = null; // onend этой сессии будет проигнорирован
      try { rec.abort(); } catch (e) { /* noop */ }
    } else {
      try { rec.stop(); } catch (e) { /* noop */ }
    }
  }
  setVoiceUI('idle');
}

function onVoiceEnd(rec) {
  if (Voice.rec !== rec) return;
  Voice.rec = null;
  Voice.active = false;
  const err = Voice.error;
  if (err === 'aborted') { setVoiceUI('idle'); return; }
  if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported'].includes(err)) {
    voiceFallback(err === 'network'
      ? 'Сервис распознавания недоступен — продиктуйте через 🎙 на клавиатуре'
      : undefined);
    return;
  }
  const text = `${Voice.final}${Voice.interim}`.trim();
  if (!text) {
    setVoiceUI('fail', 'Не расслышал. Нажмите на микрофон и повторите');
    return;
  }
  const p = parseSmart(text, 'voice');
  const actions = $('voice-actions');
  if (!p) {
    hapticNotify('error');
    setVoiceUI('fail', 'Не нашёл сумму во фразе');
    if (actions) {
      actions.innerHTML = `
        <button type="button" class="btn btn-primary btn-block" data-action="voice-toggle">🎙 Повторить</button>
        <button type="button" class="btn btn-block" data-action="voice-insert">✏️ Исправить текстом</button>`;
    }
    Voice.lastText = text;
    return;
  }
  setVoiceUI('done', '✓ Распознано');
  hapticNotify('success');
  // Короткая пауза, чтобы пользователь увидел результат, затем сохранение (с «Отменить» в тосте)
  Voice.timer = setTimeout(() => {
    if (!state.ui.sheetCtx || state.ui.sheetCtx.type !== 'voice') return;
    closeSheet();
    commitSmart(p);
  }, 650);
}

function toggleVoice() {
  if (Voice.active && Voice.rec) {
    setVoiceUI('idle', 'Обрабатываю…');
    try { Voice.rec.stop(); } catch (e) { /* noop */ }
  } else {
    beginRecognition();
  }
}

function voiceInsertText() {
  const text = Voice.lastText || `${Voice.final}${Voice.interim}`.trim();
  closeSheet();
  switchTab('finance');
  const inp = $('quick-input');
  inp.value = text;
  updateQuickPreview();
  try { inp.focus(); } catch (e) { /* noop */ }
  inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/* ---------- 18. Экспорт / импорт ---------- */
function downloadFile(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function canShareFiles() {
  try {
    const f = new File(['x'], 'x.txt', { type: 'text/plain' });
    return !!(navigator.canShare && navigator.canShare({ files: [f] }));
  } catch (e) {
    return false;
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { /* noop */ }
    ta.remove();
    return ok;
  }
}

function openExportSheet(title, name, content, mime, info) {
  state.ui.pendingExport = { name, content, mime };
  openSheet(title, `
    <p class="hint">${info}</p>
    <button type="button" class="btn btn-primary btn-block" data-action="exp-download">⬇ Скачать файл</button>
    ${canShareFiles() ? '<button type="button" class="btn btn-block" data-action="exp-share">📤 Поделиться файлом</button>' : ''}
    <button type="button" class="btn btn-block" data-action="exp-copy">📋 Скопировать в буфер</button>
    <p class="hint" style="margin-top:12px">Если скачивание не сработало внутри Telegram — используйте «Поделиться» или «Скопировать».</p>`);
}

function csvCell(v, isText) {
  let s = String(v == null ? '' : v);
  if (isText && /^[=+\-@]/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCSV() {
  const list = filteredTx().sort(sortByDateDesc);
  if (!list.length) {
    toast('Нет записей для экспорта');
    return;
  }
  const rows = [['Дата', 'Тип', 'Категория', 'Сумма', 'Валюта', 'Статус', 'Комментарий'].join(';')];
  for (const t of list) {
    const [y, m, d] = t.date.split('-');
    const signed = t.type === 'income' ? t.amount : -t.amount;
    rows.push([
      csvCell(`${d}.${m}.${y}`),
      csvCell(t.type === 'income' ? 'Доход' : 'Расход'),
      csvCell(t.cat, true),
      csvCell(signed.toFixed(2).replace('.', ',')),
      csvCell(cur()),
      csvCell(t.pending ? 'Ожидает выплаты' : 'Проведено'),
      csvCell(t.note, true),
    ].join(';'));
  }
  const csv = '\uFEFF' + rows.join('\r\n');
  const filterNames = { all: 'все', income: 'доходы', expense: 'расходы', month: 'за месяц' };
  openExportSheet('Экспорт в CSV', `finance-${todayISO()}.csv`, csv, 'text/csv;charset=utf-8',
    `Записей: <b>${list.length}</b> (фильтр: ${filterNames[state.ui.txFilter]}). Формат совместим с Excel.`);
}

function exportJSON() {
  const data = {
    app: 'tg-finance-delivery-car',
    version: 5,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    car: state.car,
    tx: state.tx,
    shifts: state.shifts,
    fuel: state.fuel,
  };
  openExportSheet('Экспорт полного JSON-бэкапа', `finance-car-backup-${todayISO()}.json`,
    JSON.stringify(data, null, 2), 'application/json',
    `Операций: <b>${state.tx.length}</b>, смен: <b>${state.shifts.length}</b>, заправок: <b>${state.fuel.length}</b>, записей ТО: <b>${state.car.logs.length}</b>.`);
}

async function handleExportAction(action) {
  const p = state.ui.pendingExport;
  if (!p) return;
  if (action === 'exp-download') {
    downloadFile(p.name, p.content, p.mime);
    toast('Файл сохраняется…');
  } else if (action === 'exp-share') {
    try {
      const file = new File([p.content], p.name, { type: p.mime });
      await navigator.share({ files: [file], title: p.name });
    } catch (e) {
      if (e.name !== 'AbortError') toast('Не удалось поделиться файлом');
    }
  } else if (action === 'exp-copy') {
    toast((await copyText(p.content)) ? 'Скопировано в буфер обмена' : 'Не удалось скопировать');
  }
}

function openImportSheet() {
  openSheet('Импорт из JSON', `
    <p class="hint">Выберите файл бэкапа (.json) или вставьте его содержимое. <b>Текущие данные будут заменены.</b></p>
    <button type="button" class="btn btn-primary btn-block" data-action="import-pick-file">📂 Выбрать файл</button>
    <div class="or">или</div>
    <textarea id="import-text" rows="6" placeholder='{"tx": [...], "shifts": [...], "car": {...}}'></textarea>
    <button type="button" class="btn btn-block" style="margin-top:8px" data-action="import-text">Импортировать из текста</button>`);
}

async function importData(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch (e) {
    await tgAlert('Некорректный JSON — проверьте файл.');
    return;
  }
  if (!obj || typeof obj !== 'object'
    || (!Array.isArray(obj.tx) && !Array.isArray(obj.shifts) && !Array.isArray(obj.fuel) && !obj.car)) {
    await tgAlert('Файл не похож на бэкап этого приложения.');
    return;
  }
  const settings = sanitizeSettings(obj.settings || state.settings);
  const car = obj.car ? sanitizeCar(obj.car) : state.car;
  const tx = (obj.tx || []).map(sanitizeTx).filter(Boolean);
  const shifts = (obj.shifts || []).map(sanitizeShift).filter(Boolean);
  // Старые бэкапы (v3) не содержат заправок — тогда текущие заправки сохраняются
  const fuel = Array.isArray(obj.fuel) ? obj.fuel.map(sanitizeFuel).filter(Boolean) : state.fuel;

  const fuelMsg = Array.isArray(obj.fuel) ? `, ${fuel.length} заправок` : '';
  if (!(await tgConfirm(`Импортировать ${tx.length} операций, ${shifts.length} смен${fuelMsg} и профиль авто?\nТекущие данные будут заменены.`))) return;

  state.settings = settings;
  state.car = car;
  state.tx = tx;
  state.shifts = shifts;
  state.fuel = fuel;
  state.ui.lastShiftId = null;
  Storage.save('settings');
  Storage.save('car');
  Storage.save('tx');
  Storage.save('shifts');
  Storage.save('fuel');
  await Storage.flush();

  closeSheet();
  initForms();
  renderAll();
  hapticNotify('success');
  toast('Данные успешно импортированы');
}

async function clearAllData() {
  const choice = await tgPopup({
    title: 'Сбросить все данные?',
    message: 'Будут удалены операции, смены, заправки, данные автомобиля и настройки. Действие нельзя отменить.',
    buttons: [{ id: 'yes', type: 'destructive', text: 'Удалить всё' }, { type: 'cancel' }],
  }, () => (window.confirm('Удалить ВСЕ данные, включая авто и смены? Действие нельзя отменить.') ? 'yes' : null));
  if (choice !== 'yes') return;

  await Storage.clearAll();
  state.tx = [];
  state.shifts = [];
  state.fuel = [];
  state.settings = defaultSettings();
  state.car = defaultCar();
  state.ui.lastShiftId = null;
  state.ui.txCat = 'Еда';
  initForms();
  renderAll();
  hapticNotify('warning');
  toast('Все данные удалены');
}

/* ---------- 19. Настройки ---------- */
function saveSettings() {
  const currency = $('set-currency').value.trim().toUpperCase();
  const fuel = parseNum($('set-fuel').value);
  const rate = parseNum($('set-rate').value);
  const amortRaw = $('set-amort').value.trim();
  const amort = amortRaw === '' ? 0 : parseNum(amortRaw);
  if (!currency) return failField('Укажите валюту', 'set-currency');
  if (!(fuel > 0)) return failField('Цена топлива должна быть больше нуля', 'set-fuel');
  if (!(rate > 0)) return failField('Целевая ставка должна быть больше нуля', 'set-rate');
  if (!(amort >= 0) || amort > 100) return failField('Некорректная ставка амортизации', 'set-amort');
  state.settings.amortRate = Math.round(amort * 1000) / 1000;

  const oldFuel = state.settings.fuelPrice;
  state.settings.currency = currency.slice(0, 5);
  state.settings.fuelPrice = Math.round(fuel * 1000) / 1000;
  // Подставить новую цену в форму заправки, если пользователь её не менял
  const fp = parseNum($('fu-price').value);
  if (!(fp > 0) || fp === oldFuel) {
    $('fu-price').value = state.settings.fuelPrice;
    if (!state.ui.fuelTotalTouched) recalcFuelTotal();
  }
  state.settings.goodRate = round2(rate);
  Storage.save('settings');
  fillSettingsForm();
  renderAll();
  document.activeElement && document.activeElement.blur();
  hapticNotify('success');
  toast('Настройки сохранены');
}

async function deleteCustomCat(index) {
  const c = state.settings.customCats[index];
  if (!c) return;
  if (!(await tgConfirm(`Удалить категорию «${c.name}»? Существующие записи сохранятся.`))) return;
  state.settings.customCats.splice(index, 1);
  Storage.save('settings');
  renderAll();
}

/* ---------- 20. События ---------- */
function initForms() {
  const today = todayISO();
  $('tx-date').value = today;
  $('sh-date').value = today;
  $('sh-cons').value = state.settings.consumption != null ? state.settings.consumption : '';
  $('sh-start').value = state.settings.lastStart || '';
  $('sh-end').value = state.settings.lastEnd || '';
  resetFuelForm();
  fillSettingsForm();
}

function setTxType(type) {
  state.ui.txType = type;
  document.querySelectorAll('#tx-type .seg').forEach((el) => el.classList.toggle('active', el.dataset.type === type));
}

function onClick(e) {
  if (e.target.closest('button, [data-action]')) haptic('light');

  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id } = el.dataset;

  switch (action) {
    case 'tab': switchTab(el.dataset.tab); break;
    case 'tx-type': setTxType(el.dataset.type); break;
    case 'pick-cat':
      state.ui.txCat = el.dataset.cat;
      $('custom-cat').hidden = true;
      renderCatChips();
      break;
    case 'toggle-custom-cat':
      $('custom-cat').hidden = !$('custom-cat').hidden;
      if (!$('custom-cat').hidden) $('custom-cat-name').focus();
      break;
    case 'add-custom-cat': addCustomCategory(); break;
    case 'tx-filter':
      state.ui.txFilter = el.dataset.filter;
      state.ui.txLimit = CONFIG.PAGE_SIZE;
      renderTxList();
      break;
    case 'tx-more':
      state.ui.txLimit += CONFIG.PAGE_SIZE;
      renderTxList();
      break;
    case 'delete-tx': deleteTx(id); break;
    case 'confirm-tx':
      confirmTx(id);
      renderAll();
      refreshPendingSheet();
      break;
    case 'confirm-week': confirmWeek(el.dataset.week); break;
    case 'confirm-shift':
      confirmTx(id);
      closeSheet();
      renderAll();
      break;
    case 'confirm-all': confirmAllPending(); break;
    case 'open-pending': openPendingSheet(); break;
    case 'export-csv': exportCSV(); break;
    case 'open-shift': openShift(id); break;
    case 'delete-shift': deleteShift(id); break;
    case 'hide-result':
      state.ui.lastShiftId = null;
      renderDelivery();
      break;

    /* Действия вкладки «Авто» */
    case 'edit-car': openEditCarSheet(); break;
    case 'pick-car-color':
      state.ui.selectedCarColor = el.dataset.color;
      document.querySelectorAll('#car-color-swatches .swatch').forEach((s) => {
        s.classList.toggle('active', s.dataset.color === el.dataset.color);
      });
      break;
    case 'save-car-profile': saveCarProfile(); break;
    case 'edit-odo': openEditOdoSheet(); break;
    case 'apply-odo-add': applyOdoAdd(); break;
    case 'apply-odo-exact': applyOdoExact(); break;
    case 'edit-service': openEditServiceSheet(); break;
    case 'save-service-settings': saveServiceSettings(); break;
    case 'done-service': openDoneServiceSheet(false); break;
    case 'add-service-note': openDoneServiceSheet(true); break;
    case 'confirm-done-service': confirmDoneService(el.dataset.logonly === '1'); break;
    case 'delete-car-log': deleteCarLog(id); break;
    case 'delete-fuel': deleteFuel(id); break;
    case 'fuel-recalc':
      e.preventDefault(); // кнопка внутри <label> — не переводить фокус в поле
      state.ui.fuelTotalTouched = false;
      recalcFuelTotal();
      updateFuelHint();
      break;
    case 'go-car': switchTab('car'); break;
    case 'fix-shift-tx': fixShiftTx(id); break;

    /* Календарь */
    case 'cal-prev': calGo(-1); break;
    case 'cal-next': calGo(1); break;
    case 'cal-today': {
      const cur0 = state.ui.calMonth || currentMonthKey();
      const now = currentMonthKey();
      state.ui.calMonth = now;
      renderCalendar(now > cur0 ? 1 : -1);
      break;
    }
    case 'cal-day': openDaySheet(el.dataset.date); break;
    case 'day-add-menu': openDayAddMenu(el.dataset.date); break;
    case 'day-add': addForDay(el.dataset.kind, el.dataset.date); break;

    /* Голос и тост */
    case 'voice': startVoice(); break;
    case 'voice-toggle': toggleVoice(); break;
    case 'voice-insert': voiceInsertText(); break;
    case 'toast-undo': runToastUndo(); break;

    /* Общие и Настройки */
    case 'close-sheet': closeSheet(); break;
    case 'save-settings': saveSettings(); break;
    case 'delete-custom-cat': deleteCustomCat(Number(el.dataset.index)); break;
    case 'export-json': exportJSON(); break;
    case 'import-json': openImportSheet(); break;
    case 'import-pick-file': $('import-file').click(); break;
    case 'import-text': {
      const txt = ($('import-text') && $('import-text').value.trim()) || '';
      if (!txt) toast('Вставьте JSON в поле');
      else importData(txt);
      break;
    }
    case 'clear-all': clearAllData(); break;
    case 'exp-download':
    case 'exp-share':
    case 'exp-copy':
      handleExportAction(action);
      break;
    default: break;
  }
}

function bindEvents() {
  document.addEventListener('click', onClick);

  $('tx-form').addEventListener('submit', onTxSubmit);
  $('quick-form').addEventListener('submit', onQuickSubmit);
  $('quick-input').addEventListener('input', updateQuickPreview);
  $('shift-form').addEventListener('submit', onShiftSubmit);
  ['sh-gross', 'sh-start', 'sh-end', 'sh-km', 'sh-cons'].forEach((id) => {
    $(id).addEventListener('input', updateShiftHint);
    $(id).addEventListener('change', updateShiftHint);
  });

  $('fuel-form').addEventListener('submit', onFuelSubmit);
  ['fu-liters', 'fu-price', 'fu-total', 'fu-odo'].forEach((id) => $(id).addEventListener('input', onFuelInput));

  // Клавиатура: Enter/Space открывают карточку смены (в списке и в шторке дня)
  document.addEventListener('keydown', (e) => {
    const item = e.target.closest && e.target.closest('[data-action="open-shift"]');
    if (item && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openShift(item.dataset.id); }
  });

  setupSheetSwipe();
  setupCalendarSwipe();

  // Пока открыта шторка — фон не прокручивается (без overflow:hidden на body)
  const blockScroll = (e) => e.preventDefault();
  $('sheet-backdrop').addEventListener('wheel', blockScroll, { passive: false });
  $('sheet-backdrop').addEventListener('touchmove', blockScroll, { passive: false });

  $('car-auto-odo').addEventListener('change', (e) => {
    state.car.autoAddShiftKm = e.target.checked;
    Storage.save('car');
    haptic('light');
    toast(e.target.checked ? 'Пробег смен будет прибавляться' : 'Автоприбавление пробега отключено');
  });

  $('custom-cat-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addCustomCategory(); }
  });

  $('import-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      await importData(await file.text());
    } catch (err) {
      tgAlert('Не удалось прочитать файл.');
    }
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) Storage.flush(); });
  window.addEventListener('pagehide', () => Storage.flush());
}

const THEME_PAGE_BG = { light: '#F2F3F5', dark: '#0B0C0E' };

function applyTheme(scheme) {
  const t = scheme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  if (!inTelegram) return;
  const bg = THEME_PAGE_BG[t];
  try { if (tgVersion('6.1')) tg.setHeaderColor(bg); } catch (e) { /* noop */ }
  try { if (tgVersion('6.1')) tg.setBackgroundColor(bg); } catch (e) { /* noop */ }
  try { if (tgVersion('7.10')) tg.setBottomBarColor(bg); } catch (e) { /* noop */ }
}

function setupTelegram() {
  if (!inTelegram) {
    // Браузер: следим за системной темой
    const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    applyTheme(mq && mq.matches ? 'dark' : 'light');
    if (mq && mq.addEventListener) mq.addEventListener('change', (e) => applyTheme(e.matches ? 'dark' : 'light'));
    try { if (tg) tg.ready(); } catch (e) { /* noop */ }
    return;
  }
  try {
    tg.ready();
    tg.expand();
  } catch (e) { /* noop */ }

  applyTheme(tg.colorScheme);
  tg.onEvent('themeChanged', () => applyTheme(tg.colorScheme));

  try { if (tgVersion('7.7')) tg.disableVerticalSwipes(); } catch (e) { /* noop */ }
  try { if (tgVersion('6.1')) tg.BackButton.onClick(closeSheet); } catch (e) { /* noop */ }
}

/* ---------- 21. Запуск ---------- */
async function init() {
  setupTelegram();
  bindEvents();

  try {
    await Storage.init();
    const data = await Storage.load();
    state.settings = data.settings;
    state.car = data.car;
    state.tx = (data.tx || []).map(sanitizeTx).filter(Boolean);
    state.shifts = (data.shifts || []).map(sanitizeShift).filter(Boolean);
    state.fuel = (data.fuel || []).map(sanitizeFuel).filter(Boolean);
  } catch (e) {
    console.error(e);
    toast('⚠️ Не удалось загрузить данные');
  }

  initForms();
  renderAll();
  $('loader').hidden = true;
  $('app').hidden = false;
}

init();