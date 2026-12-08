'use strict';

/* =========================================================
   Финансы + Доставка — Telegram Mini App (Vanilla JS)
   ========================================================= */

/* ---------- 1. Конфигурация (можно менять прямо здесь) ---------- */
const CONFIG = {
  DEFAULT_CURRENCY: 'BYN',
  DEFAULT_FUEL_PRICE: 2.46,   // цена 1 литра топлива по умолчанию
  DEFAULT_GOOD_RATE: 12,      // порог «хорошей» чистой ставки в час
  TAX_RATE: 0.13,             // налог 13%
  NORMAL_RATE_FACTOR: 0.7,    // ≥ 70% порога — «нормальная» смена
  CHUNK_LIMIT: 3900,          // макс. байт на один ключ (лимит CloudStorage — 4096)
  LOCAL_PREFIX: 'fd_',        // префикс ключей в localStorage
  PAGE_SIZE: 50,              // записей истории на «страницу»
  MAX_CUSTOM_CATS: 30,
};

const DEFAULT_CATEGORIES = [
  { name: 'Еда', emoji: '🍔' },
  { name: 'Транспорт', emoji: '🚌' },
  { name: 'Топливо', emoji: '⛽' },
  { name: 'Жилье', emoji: '🏠' },
  { name: 'Связь', emoji: '📱' },
  { name: 'Здоровье', emoji: '💊' },
  { name: 'Развлечения', emoji: '🎮' },
  { name: 'Доставка', emoji: '🛵' },
  { name: 'Зарплата', emoji: '💼' },
  { name: 'Кредит', emoji: '💳' },
  { name: 'Прочее', emoji: '📦' },
];

// Выплата за неделю пн–вс приходит в чт–пт СЛЕДУЮЩЕЙ недели.
// Смещение от понедельника следующей недели: 0 = пн … 3 = чт, 4 = пт
const PAYOUT = { FIRST_DAY: 3, LAST_DAY: 4 };

// Ключевые слова для быстрого ввода (сравнение по началу слова)
const CATEGORY_KEYWORDS = {
  'Зарплата': ['зарплат', 'зп', 'аванс', 'преми', 'оклад'],
  'Кредит': ['кредит', 'рассрочк', 'займ', 'заем', 'заём', 'долг', 'платеж', 'платёж'],
  'Еда': ['кофе', 'кафе', 'еда', 'обед', 'ужин', 'завтрак', 'перекус', 'продукт', 'магазин', 'супермаркет',
    'ресторан', 'пицц', 'шаурм', 'бургер', 'суши', 'хлеб', 'молок', 'чай', 'булк', 'евроопт', 'гиппо',
    'соседи', 'санта', 'корона', 'макдон', 'kfc', 'вкусно', 'столов', 'фрукт', 'овощ', 'мяс'],
  'Транспорт': ['такси', 'метро', 'автобус', 'троллейбус', 'трамвай', 'маршрутк', 'проезд', 'транспорт',
    'билет', 'парковк', 'мойк', 'автомойк', 'шиномонтаж', 'ремонт', 'запчаст', 'поезд', 'электричк', 'каршер'],
  'Топливо': ['бензин', 'топлив', 'заправк', 'азс', 'дизел', 'солярк', 'аи-', 'белоруснефть', 'лукойл', 'газпромнефть'],
  'Жилье': ['аренд', 'квартир', 'коммунал', 'жкх', 'жку', 'свет', 'электричеств', 'отоплен', 'жиль', 'ипотек'],
  'Связь': ['связь', 'телефон', 'мобил', 'интернет', 'а1', 'a1', 'мтс', 'mts', 'life', 'лайф', 'сотов'],
  'Здоровье': ['аптек', 'лекарств', 'таблет', 'врач', 'клиник', 'здоров', 'стомат', 'зуб', 'анализ', 'больниц', 'витамин'],
  'Развлечения': ['кино', 'развлеч', 'игр', 'бар', 'клуб', 'концерт', 'театр', 'подписк', 'netflix', 'spotify',
    'steam', 'боулинг', 'отдых'],
  'Доставка': ['доставк', 'смен', 'курьер', 'яндекс', 'wolt', 'чаевые'],
};

// Слова, означающие доход даже без знака «+»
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
      try { tg.showConfirm(message, (ok) => resolve(!!ok)); return; } catch (e) { /* фолбэк ниже */ }
    }
    resolve(window.confirm(message));
  });
}

function tgAlert(message) {
  return new Promise((resolve) => {
    if (tgVersion('6.2')) {
      try { tg.showAlert(message, () => resolve()); return; } catch (e) { /* фолбэк ниже */ }
    }
    window.alert(message);
    resolve();
  });
}

/** Попап с несколькими кнопками. fallback() вызывается вне Telegram и должен вернуть id кнопки. */
function tgPopup(params, fallback) {
  return new Promise((resolve) => {
    if (tgVersion('6.2')) {
      try { tg.showPopup(params, (id) => resolve(id || null)); return; } catch (e) { /* фолбэк ниже */ }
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

const cur = () => state.settings.currency || CONFIG.DEFAULT_CURRENCY;

function money(n, opts = {}) {
  const v = round2(n);
  const prefix = v < 0 ? '−' : (opts.sign && v > 0 ? '+' : '');
  return `${prefix}${NF2.format(Math.abs(v))} ${cur()}`;
}
const num = (n) => NFX.format(round2(n));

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

/** Длительность смены в минутах с учётом перехода через полночь (18:00 → 02:00 = 480). */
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

/* ---------- 4. Состояние ---------- */
function defaultSettings() {
  return {
    currency: CONFIG.DEFAULT_CURRENCY,
    fuelPrice: CONFIG.DEFAULT_FUEL_PRICE,
    goodRate: CONFIG.DEFAULT_GOOD_RATE,
    consumption: null,     // последний введённый расход л/100 км
    lastStart: '',
    lastEnd: '',
    customCats: [],
  };
}

const state = {
  tx: [],        // { id, type: 'income'|'expense', amount, cat, date, note, ts, shiftId? }
  shifts: [],    // { id, date, start, end, gross, km, cons, fuelPrice, taxRate, txId, ts }
  settings: defaultSettings(),
  ui: {
    tab: 'finance',
    txType: 'expense',
    txCat: 'Еда',
    txFilter: 'all',
    txLimit: CONFIG.PAGE_SIZE,
    lastShiftId: null,
    pendingExport: null,
  },
};

/* ---------- 5. Хранилище: CloudStorage + фолбэк localStorage ---------- */

// localStorage может быть недоступен (приватный режим и т.п.) — тогда держим данные в памяти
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

/** Делит массив на JSON-строки, каждая не больше limit байт. */
function splitIntoChunks(arr, limit = CONFIG.CHUNK_LIMIT) {
  const enc = new TextEncoder();
  const chunks = [];
  let cur = [];
  let size = 2; // скобки []
  for (const item of arr) {
    const s = JSON.stringify(item);
    const len = enc.encode(s).length + 1; // + запятая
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

const OUR_KEY_RE = /^(tx|shifts)_(\d+|n)$|^settings$/;

const Storage = {
  backend: LocalBackend,
  lastChunks: {},     // prefix -> массив сохранённых строк (чтобы писать только изменённые чанки)
  lastSettings: '',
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
    const head = await this.backend.getItems(['tx_n', 'shifts_n', 'settings']);
    let settings = defaultSettings();
    if (head.settings) {
      try { settings = sanitizeSettings(JSON.parse(head.settings)); } catch (e) { console.warn(e); }
      this.lastSettings = head.settings;
    }
    const result = { settings };
    for (const prefix of ['tx', 'shifts']) {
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

  /** Отложенное сохранение (debounce), kind: 'tx' | 'shifts' | 'settings' */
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
    });
  },
};

/* ---------- 6. Валидация данных (загрузка/импорт) ---------- */
function sanitizeSettings(s) {
  const d = defaultSettings();
  if (!s || typeof s !== 'object') return d;
  const fuel = Number(s.fuelPrice);
  const rate = Number(s.goodRate);
  const cons = Number(s.consumption);
  return {
    currency: typeof s.currency === 'string' && s.currency.trim() ? s.currency.trim().slice(0, 5) : d.currency,
    fuelPrice: fuel > 0 ? fuel : d.fuelPrice,
    goodRate: rate > 0 ? rate : d.goodRate,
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
  return {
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

/* ---------- 7. Категории ---------- */
function allCategories() {
  const defaults = new Set(DEFAULT_CATEGORIES.map((c) => c.name.toLowerCase()));
  const custom = (state.settings.customCats || []).filter((c) => !defaults.has(c.name.toLowerCase()));
  return [...DEFAULT_CATEGORIES, ...custom];
}

/* ---------- 7a. Ожидающие выплаты (доход с доставки) ----------
   Доход за неделю пн–вс приходит в чт–пт СЛЕДУЮЩЕЙ недели.
   Пример: смены с 1 (пн) по 7 (вс) → выплата 11 (чт) – 12 (пт). */
const pendingTx = () => state.tx.filter((t) => t.pending).sort(sortByDateDesc);

function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Понедельник недели, в которую была смена */
function weekStartISO(iso) {
  const d = parseISO(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // пн = 0 … вс = 6
  return toISODate(d);
}

/** Рабочая неделя смены и окно её выплаты */
function payoutWindow(iso) {
  const mon = weekStartISO(iso);
  return {
    weekFrom: mon,
    weekTo: addDays(mon, 6),
    from: addDays(mon, 7 + PAYOUT.FIRST_DAY),
    to: addDays(mon, 7 + PAYOUT.LAST_DAY),
  };
}

/** «11–12 декабря», «30 ноября – 1 декабря»; short → «11–12 дек» */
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

/** wait — ещё рано, due — сейчас окно выплаты, late — окно прошло, а подтверждения нет */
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

/** Ожидающие выплаты, сгруппированные по рабочим неделям (старые — первыми) */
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

/** Подтвердить группу выплат (неделю или все сразу) */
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
      <div class="stat-label">⏳ Ожидает выплаты с доставки</div>
      <div class="pending-value">${money(total, { sign: true })}</div>
      <div class="hint">Неделя пн–вс выплачивается в чт–пт следующей недели</div>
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

/** «кофе 5.5» → расход 5.5 Еда; «подарок +100» → доход 100 */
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

/* ---------- 9. Расчёт смены ---------- */
function calcShift(s) {
  const minutes = shiftMinutes(s.start, s.end);
  const hours = minutes / 60;
  const tax = s.gross * s.taxRate;                 // налог = грязный * 0.13
  const afterTax = s.gross - tax;                  // после налога
  const liters = (s.km / 100) * s.cons;
  const fuel = liters * s.fuelPrice;               // топливо = (км / 100) * расход * цена
  const net = afterTax - fuel;                     // чистыми
  return {
    minutes,
    hours,
    tax,
    afterTax,
    liters,
    fuel,
    net,
    perHour: hours > 0 ? net / hours : 0,
    perKm: s.km > 0 ? net / s.km : null,
  };
}

function rateShift(perHour) {
  const good = state.settings.goodRate;
  const factor = CONFIG.NORMAL_RATE_FACTOR;
  const ph = `${money(perHour)}/ч`;
  if (perHour >= good) {
    return {
      level: 'high', emoji: '🔥', label: 'Отличная',
      text: `Отличная смена! Чистыми ${ph} — на уровне или выше вашего порога ${money(good)}/ч.`,
    };
  }
  if (perHour >= good * factor) {
    return {
      level: 'mid', emoji: '👍', label: 'Нормальная',
      text: `Нормальная смена: ${ph}. До «хорошей» ставки не хватает ${money(good - perHour)}/ч.`,
    };
  }
  return {
    level: 'low', emoji: '😕', label: 'Низкая',
    text: `Низкая эффективность: ${ph} — меньше ${Math.round(factor * 100)}% от порога ${money(good)}/ч. `
      + 'Проверьте простои и холостой пробег.',
  };
}

function shiftReportHTML(s, extra = '') {
  const c = calcShift(s);
  const r = rateShift(c.perHour);
  const row = (label, value, cls = '') => `<div class="rrow ${cls}"><span>${label}</span><span class="rv">${value}</span></div>`;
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
        <div class="hint">Чистыми за смену</div>
        <div class="report-net-value ${c.net < 0 ? 'negative' : ''}">${money(c.net)}</div>
      </div>
      <div class="report-tiles">
        <div class="tile"><div class="hint">В час</div><div class="tile-value">${money(c.perHour)}</div></div>
        <div class="tile"><div class="hint">За 1 км</div><div class="tile-value">${c.perKm == null ? '—' : money(c.perKm)}</div></div>
        <div class="tile"><div class="hint">Часов</div><div class="tile-value">${num(c.hours)}</div></div>
      </div>
      <div class="report-rows">
        ${row('Грязными', money(s.gross))}
        ${row(`Налог ${num(s.taxRate * 100)}%`, money(-c.tax), 'neg')}
        ${row('После налога', money(c.afterTax))}
        ${row(`Топливо <span class="hint">(${num(c.liters)} л × ${num(s.fuelPrice)})</span>`, money(-c.fuel), 'neg')}
        ${row('Чистыми', money(c.net), 'total')}
      </div>
      <div class="verdict">${r.text}</div>
      ${extra}
    </div>`;
}

/* ---------- 10. UI: тост, шторка, вкладки ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function openSheet(title, html) {
  $('sheet-title').textContent = title;
  $('sheet-body').innerHTML = html;
  $('sheet').scrollTop = 0;
  $('sheet').classList.add('open');
  $('sheet-backdrop').classList.add('open');
  document.body.classList.add('no-scroll');
  if (tgVersion('6.1')) tg.BackButton.show();
}

function closeSheet() {
  $('sheet').classList.remove('open');
  $('sheet-backdrop').classList.remove('open');
  document.body.classList.remove('no-scroll');
  state.ui.pendingExport = null;
  if (tgVersion('6.1')) tg.BackButton.hide();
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
    // Неподтверждённые выплаты не входят ни в баланс, ни в доходы месяца
    if (t.pending) { pending += t.amount; continue; }
    balance += t.type === 'income' ? t.amount : -t.amount;
    if (t.date.startsWith(month)) {
      if (t.type === 'income') inc += t.amount; else exp += t.amount;
    }
  }
  $('st-balance').textContent = money(balance);
  $('st-balance').classList.toggle('negative', balance < 0);
  $('st-income').textContent = money(inc);
  $('st-expense').textContent = money(exp);
  $('st-pending').hidden = pending <= 0;
  $('st-pending').textContent = `⏳ ${money(pending, { sign: true })} ожидает подтверждения`;

  renderPendingCard();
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
          <span><b>${money(sum)}</b> <span class="bar-pct">${pctLabel}</span></span>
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
            <div class="tx-cat">${esc(t.cat)}${t.shiftId ? '<span class="tag">смена</span>' : ''}${t.pending ? pendingTag(t) : ''}</div>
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
    el.textContent = 'Сумма со знаком «+» — доход, без знака — расход';
    return;
  }
  const p = parseQuick(v);
  if (!p) {
    el.textContent = 'Добавьте сумму, например: кофе 5.5';
    return;
  }
  const isInc = p.type === 'income';
  el.innerHTML = `→ <b class="${isInc ? 'amount-income' : 'amount-expense'}">${isInc ? 'Доход' : 'Расход'} ${money(p.amount)}</b>`
    + ` · ${esc(catEmoji(p.cat))} ${esc(p.cat)}${p.note ? ` · «${esc(p.note)}»` : ''}`;
}

/* ---------- 12. Рендер: Доставка ---------- */
function renderDelivery() {
  // Свежий отчёт
  const last = state.ui.lastShiftId && state.shifts.find((s) => s.id === state.ui.lastShiftId);
  $('shift-result').innerHTML = last
    ? shiftReportHTML(last, '<button type="button" class="btn btn-ghost btn-block" data-action="hide-result">Скрыть отчёт</button>')
    : '';

  // Итоги месяца
  const month = currentMonthKey();
  let count = 0;
  let minutes = 0;
  let net = 0;
  let km = 0;
  for (const s of state.shifts) {
    if (!s.date.startsWith(month)) continue;
    const c = calcShift(s);
    count++;
    minutes += c.minutes;
    net += c.net;
    km += s.km;
  }
  const hours = minutes / 60;
  $('shift-totals').innerHTML = `
    <div class="mini-stats">
      <div class="mini-stat"><div class="hint">Смен</div><b>${count}</b></div>
      <div class="mini-stat"><div class="hint">Часов · км</div><b>${num(hours)} ч · ${num(km)} км</b></div>
      <div class="mini-stat"><div class="hint">Чистыми</div><b class="${net < 0 ? 'negative' : ''}">${money(net)}</b></div>
      <div class="mini-stat"><div class="hint">Средняя ставка</div><b>${hours > 0 ? `${money(net / hours)}/ч` : '—'}</b></div>
    </div>`;

  // История смен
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
      <div class="tx-item clickable" data-action="open-shift" data-id="${esc(s.id)}">
        <div class="tx-icon">${r.emoji}</div>
        <div class="tx-main">
          <div class="tx-cat">${esc(humanDate(s.date))} · ${esc(s.start)}–${esc(s.end)}${status}</div>
          <div class="tx-note">${fmtDuration(c.minutes)} · ${num(s.km)} км · ${money(c.perHour)}/ч</div>
        </div>
        <div class="tx-amount ${c.net >= 0 ? 'income' : 'expense'}">${money(c.net, { sign: true })}</div>
        <button type="button" class="icon-btn" data-action="delete-shift" data-id="${esc(s.id)}" aria-label="Удалить">✕</button>
      </div>`;
  }).join('');
}

function updateShiftHint() {
  const start = $('sh-start').value;
  const end = $('sh-end').value;
  const km = parseNum($('sh-km').value) || 0;
  const cons = parseNum($('sh-cons').value) || 0;
  const price = state.settings.fuelPrice;
  const parts = [];
  if (start && end && start !== end) {
    const min = shiftMinutes(start, end);
    parts.push(`⏱ ${fmtDuration(min)} (${num(min / 60)} ч)${timeToMin(end) <= timeToMin(start) ? ' · через полночь' : ''}`);
  }
  if (km > 0 && cons > 0) {
    const liters = (km / 100) * cons;
    parts.push(`⛽ ${num(liters)} л ≈ ${money(liters * price)}`);
  }
  parts.push(`Топливо ${money(price)}/л · налог ${num(CONFIG.TAX_RATE * 100)}%`);
  $('sh-hint').innerHTML = parts.join('<br>');
}

/* ---------- 13. Рендер: Настройки ---------- */
function fillSettingsForm() {
  $('set-currency').value = state.settings.currency;
  $('set-fuel').value = state.settings.fuelPrice;
  $('set-rate').value = state.settings.goodRate;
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
  $('storage-info').innerHTML = `
    Хранилище: <b>${esc(Storage.backend.name)}</b><br>
    Операций: ${state.tx.length} (ключей: ${txChunks}) · Смен: ${state.shifts.length} (ключей: ${shChunks})`;
}

function renderAll() {
  document.querySelectorAll('.js-month').forEach((el) => { el.textContent = monthName(); });
  document.querySelectorAll('.js-cur').forEach((el) => { el.textContent = cur(); });
  renderFinance();
  renderDelivery();
  renderSettings();
  updateShiftHint();
}

/* ---------- 14. Действия: операции ---------- */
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
  const p = parseQuick($('quick-input').value);
  if (!p) {
    hapticNotify('error');
    toast('Не удалось распознать сумму. Пример: кофе 5.5');
    return;
  }
  addTx({ ...p, date: todayISO() });
  $('quick-input').value = '';
  $('quick-input').blur();
  renderAll();
  hapticNotify('success');
  toast(`${p.type === 'income' ? 'Доход' : 'Расход'}: ${catEmoji(p.cat)} ${p.cat} ${money(p.amount)}`);
}

async function deleteTx(id) {
  const t = state.tx.find((x) => x.id === id);
  if (!t) return;
  const signed = t.type === 'income' ? t.amount : -t.amount;
  const extra = t.shiftId ? '\nСама смена останется в истории доставки.' : '';
  if (!(await tgConfirm(`Удалить запись «${t.cat}: ${money(signed, { sign: true })}»?${extra}`))) return;

  state.tx = state.tx.filter((x) => x.id !== id);
  if (t.shiftId) {
    const s = state.shifts.find((x) => x.id === t.shiftId);
    if (s) { s.txId = null; Storage.save('shifts'); }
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

/* ---------- 15. Действия: смены ---------- */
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
    txId: null,
    ts: Date.now(),
  };
  const c = calcShift(shift);
  const net = round2(c.net);

  // «Чистыми» → в доходы со статусом «ожидает выплаты» (на баланс — после подтверждения в чт–пт).
  // Если смена ушла в минус — сразу записываем как расход.
  if (net !== 0) {
    const t = addTx({
      type: net > 0 ? 'income' : 'expense',
      amount: Math.abs(net),
      cat: 'Доставка',
      date,
      note: `Смена ${num(c.hours)} ч, пробег ${num(shift.km)} км`,
      shiftId: shift.id,
      pending: net > 0,
    });
    shift.txId = t.id;
  }
  state.shifts.push(shift);

  // Запоминаем последние значения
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
  const win = payoutWindow(date);
  toast(net > 0
    ? `Смена сохранена · ${money(net, { sign: true })} придёт ${fmtRange(win.from, win.to)}`
    : 'Смена сохранена');
  requestAnimationFrame(() => $('shift-result').scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function openShift(id) {
  const s = state.shifts.find((x) => x.id === id);
  if (!s) return;
  const linked = s.txId && state.tx.find((t) => t.id === s.txId);
  const confirmBtn = linked && linked.pending
    ? `<div class="verdict">⏳ Выплата ${money(linked.amount, { sign: true })} за неделю ${fmtRange(payoutWindow(s.date).weekFrom, payoutWindow(s.date).weekTo)} — ${payoutStatus(payoutWindow(s.date)).text}. Пока не на балансе.</div>
       <button type="button" class="btn btn-primary btn-block" data-action="confirm-shift" data-id="${esc(linked.id)}">✓ Выплата пришла</button>`
    : '';
  openSheet('Отчёт по смене', shiftReportHTML(s,
    `${confirmBtn}<button type="button" class="btn btn-danger btn-block" data-action="delete-shift" data-id="${esc(s.id)}">Удалить смену</button>`));
}

async function deleteShift(id) {
  const s = state.shifts.find((x) => x.id === id);
  if (!s) return;
  const net = calcShift(s).net;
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

/* ---------- 16. Экспорт / импорт ---------- */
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

/** Шторка экспорта: в WebView Telegram скачивание blob работает не везде, поэтому даём 3 способа. */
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
  if (isText && /^[=+\-@]/.test(s)) s = `'${s}`; // защита от формул в Excel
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
  // BOM + «;» + запятая в дробях — Excel в русской локали откроет корректно
  const csv = '﻿' + rows.join('\r\n');
  const filterNames = { all: 'все', income: 'доходы', expense: 'расходы', month: 'за месяц' };
  openExportSheet('Экспорт в CSV', `finance-${todayISO()}.csv`, csv, 'text/csv;charset=utf-8',
    `Записей: <b>${list.length}</b> (фильтр: ${filterNames[state.ui.txFilter]}). Формат совместим с Excel.`);
}

function exportJSON() {
  const data = {
    app: 'tg-finance-delivery',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    tx: state.tx,
    shifts: state.shifts,
  };
  openExportSheet('Экспорт JSON бэкапа', `finance-backup-${todayISO()}.json`,
    JSON.stringify(data, null, 2), 'application/json',
    `Операций: <b>${state.tx.length}</b>, смен: <b>${state.shifts.length}</b>, своих категорий: <b>${state.settings.customCats.length}</b>.`);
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
    <textarea id="import-text" rows="6" placeholder='{"tx": [...], "shifts": [...]}'></textarea>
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
  if (!obj || typeof obj !== 'object' || (!Array.isArray(obj.tx) && !Array.isArray(obj.shifts))) {
    await tgAlert('Файл не похож на бэкап этого приложения.');
    return;
  }
  const settings = sanitizeSettings(obj.settings || state.settings);
  const tx = (obj.tx || []).map(sanitizeTx).filter(Boolean);
  const shifts = (obj.shifts || []).map(sanitizeShift).filter(Boolean);

  if (!(await tgConfirm(`Импортировать ${tx.length} операций и ${shifts.length} смен?\nТекущие данные будут заменены.`))) return;

  state.settings = settings;
  state.tx = tx;
  state.shifts = shifts;
  state.ui.lastShiftId = null;
  Storage.save('settings');
  Storage.save('tx');
  Storage.save('shifts');
  await Storage.flush();

  closeSheet();
  initForms();
  renderAll();
  hapticNotify('success');
  toast('Данные импортированы');
}

async function clearAllData() {
  const choice = await tgPopup({
    title: 'Очистить все данные?',
    message: 'Будут удалены все операции, смены и настройки. Действие нельзя отменить — сначала сделайте JSON бэкап.',
    buttons: [{ id: 'yes', type: 'destructive', text: 'Удалить всё' }, { type: 'cancel' }],
  }, () => (window.confirm('Удалить ВСЕ операции, смены и настройки? Действие нельзя отменить.') ? 'yes' : null));
  if (choice !== 'yes') return;

  await Storage.clearAll();
  state.tx = [];
  state.shifts = [];
  state.settings = defaultSettings();
  state.ui.lastShiftId = null;
  state.ui.txCat = 'Еда';
  initForms();
  renderAll();
  hapticNotify('warning');
  toast('Все данные удалены');
}

/* ---------- 17. Настройки ---------- */
function saveSettings() {
  const currency = $('set-currency').value.trim().toUpperCase();
  const fuel = parseNum($('set-fuel').value);
  const rate = parseNum($('set-rate').value);
  if (!currency) return failField('Укажите валюту', 'set-currency');
  if (!(fuel > 0)) return failField('Цена топлива должна быть больше нуля', 'set-fuel');
  if (!(rate > 0)) return failField('Порог ставки должен быть больше нуля', 'set-rate');

  state.settings.currency = currency.slice(0, 5);
  state.settings.fuelPrice = Math.round(fuel * 1000) / 1000;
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

/* ---------- 18. События ---------- */
function initForms() {
  const today = todayISO();
  $('tx-date').value = today;
  $('sh-date').value = today;
  $('sh-cons').value = state.settings.consumption != null ? state.settings.consumption : '';
  $('sh-start').value = state.settings.lastStart || '';
  $('sh-end').value = state.settings.lastEnd || '';
  fillSettingsForm();
}

function setTxType(type) {
  state.ui.txType = type;
  document.querySelectorAll('#tx-type .seg').forEach((el) => el.classList.toggle('active', el.dataset.type === type));
}

function onClick(e) {
  // Тактильная отдача на любую кнопку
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
  ['sh-start', 'sh-end', 'sh-km', 'sh-cons'].forEach((id) => {
    $(id).addEventListener('input', updateShiftHint);
    $(id).addEventListener('change', updateShiftHint);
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

  // Сохраняем незаписанные изменения при сворачивании / закрытии
  document.addEventListener('visibilitychange', () => { if (document.hidden) Storage.flush(); });
  window.addEventListener('pagehide', () => Storage.flush());
}

function setupTelegram() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
  } catch (e) { /* noop */ }
  if (!inTelegram) return;

  const applyScheme = () => { document.documentElement.style.colorScheme = tg.colorScheme || 'light'; };
  applyScheme();
  tg.onEvent('themeChanged', applyScheme);

  try { if (tgVersion('6.1')) tg.setHeaderColor('secondary_bg_color'); } catch (e) { /* noop */ }
  try { if (tgVersion('7.7')) tg.disableVerticalSwipes(); } catch (e) { /* noop */ }
  try { if (tgVersion('6.1')) tg.BackButton.onClick(closeSheet); } catch (e) { /* noop */ }
}

/* ---------- 19. Запуск ---------- */
async function init() {
  setupTelegram();
  bindEvents();

  try {
    await Storage.init();
    const data = await Storage.load();
    state.settings = data.settings;
    state.tx = (data.tx || []).map(sanitizeTx).filter(Boolean);
    state.shifts = (data.shifts || []).map(sanitizeShift).filter(Boolean);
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
