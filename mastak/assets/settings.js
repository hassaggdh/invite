/* settings.js — كل كلام الدعوة ومواعيدها في مكان واحد.
   index.html يعرضها، admin.html يعدّلها، و event.json هو النسخة المنشورة منها.
   الترتيب وقت العرض: النص الأصلي هنا ← المنشور في event.json ← التعديلات اللي داخل الرابط. */
(function () {
'use strict';

/* المفتاح، رمزه داخل الرابط (فاضي = ما ينحط في الرابط)، النص الأصلي */
const TABLE = [
  /* المناسبة */
  ['event',   'ev', 'الحفل الختامي'],
  ['date',    'dt', '2026-12-06'],
  ['time',    'tm', '10:00'],
  ['place',   'pl', 'قاعة الملك عبدالعزيز المساندة'],
  ['note',    'nt', 'إلزامي: التقيد بالزي الرسمي'],
  ['when',    'wn', '{اليوم} {التاريخ} · {الوقت}'],
  ['code',    'cd', 'CA26'],
  ['wa',      'wa', ''],
  /* الشكل */
  ['theme',   'th', 'tw'],
  ['by1',     'b1', 'نادي طويق'],
  ['by2',     'b2', 'نادي الحاسبات'],
  ['logo1',   '',   'assets/logos/tuwaiq.webp'],
  ['logo2',   '',   'assets/logos/hasibat.webp'],
  /* نصوص ثابتة لكل الضيوف */
  ['kicker',  'kk', 'دعوة خاصة'],
  ['ask',     'ak', 'اكتب اسمك'],
  ['next',    'nx', 'التالي'],
  ['decline', 'dc', 'أعتذر عن الحضور'],
  ['ticket',  'tk', 'تذكرة حضور'],
  ['ok',      'ok', 'حضور مؤكد'],
  ['save',    'sv', 'حمّل الصورة'],
  ['change',  'ch', 'تغيير الرد'],
  ['back',    'bk', 'غيّرت رأيي'],
  /* نص الطلاب */
  ['st_gem1', 's1', 'هذي ماستك.'],
  ['st_gem2', 's2', 'محد عنده وحدة مثلها.'],
  ['st_line', 's3', 'الماسة تكتمل بثلاث تواقيع… باقي توقيعك.'],
  ['st_hold', 's4', 'اضغط مطوّل لتأكيد حضورك'],
  ['st_head', 's5', 'الحفل ما يكمل إلا فيك.'],
  ['st_sub',  's6', 'ننتظرك {اليوم}.'],
  ['st_no1',  's7', 'ماستك محفوظة باسمك.'],
  ['st_no2',  's8', 'نشوفك في الجاية.'],
  /* نص الدكاترة */
  ['dr_gem1', 'd1', 'هذه ماستكم…'],
  ['dr_gem2', 'd2', 'لا تشبهها أي ماسة.'],
  ['dr_line', 'd3', 'الماسة تكتمل بثلاث تواقيع'],
  ['dr_hold', 'd4', 'اضغطوا مطوّلًا لتأكيد حضوركم'],
  ['dr_head', 'd5', 'سعادة د. {الاسم}، حضوركم يشرّفنا.'],
  ['dr_sub',  'd6', ''],
  ['dr_no1',  'd7', 'شكرًا لكم،'],
  ['dr_no2',  'd8', 'ونتطلع لحضوركم في فعالياتنا القادمة.']
];
const KEYS = TABLE.map(r => r[0]);
const DEFAULTS = Object.freeze(Object.fromEntries(TABLE.map(r => [r[0], r[2]])));
const CODE = Object.fromEntries(TABLE.filter(r => r[1]).map(r => [r[0], r[1]]));
const KEY = Object.fromEntries(TABLE.filter(r => r[1]).map(r => [r[1], r[0]]));
const VARS = ['الاسم', 'اليوم', 'التاريخ', 'الهجري', 'الوقت', 'المكان', 'المناسبة'];

/* ---------- تنظيف ---------- */
const line = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, n || 160);
const LOGO = /^(?:assets\/[\w./-]+|data:image\/(?:png|webp|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+)$/;
function valid(k, v) {
  if (typeof v !== 'string') return false;
  if (k === 'date') return /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(day(v));
  if (k === 'time') return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  if (k === 'theme') return v === 'tw' || v === 'cc';
  if (k === 'logo1' || k === 'logo2') return v === '' || LOGO.test(v);
  return true;
}
/* يرجّع المفاتيح المعروفة والسليمة فقط */
function pick(o) {
  const out = {};
  if (o && typeof o === 'object') KEYS.forEach(k => {
    if (Object.prototype.hasOwnProperty.call(o, k) && valid(k, o[k])) out[k] = k.startsWith('logo') ? o[k] : line(o[k]);
  });
  return out;
}
const merge = (...layers) => Object.assign({}, DEFAULTS, ...layers.map(pick));
function diff(a, b) { const out = {}; KEYS.forEach(k => { if (a[k] !== b[k]) out[k] = a[k]; }); return out; }

/* ---------- التاريخ والوقت ---------- */
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function day(iso) {   // منتصف النهار بالتوقيت المحلي، فما يزحف اليوم مع فروق التوقيت
  const [y, m, d] = iso.split('-').map(Number), t = new Date(y, m - 1, d, 12);
  return t.getMonth() === m - 1 && t.getDate() === d ? t : new Date(NaN);
}
function hijri(d) {
  try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long' }).format(d); } catch (e) { return ''; }
}
function clock(hm) { const [h, m] = hm.split(':'); return ((+h % 12) || 12) + ':' + m + (+h < 12 ? ' ص' : ' م'); }

/* ---------- الأسماء ---------- */
const TITLE = /^(سعادة\s+)?(الدكتورة|الدكتور|دكتورة|دكتور|د\s*\.|Dr\.?)\s*/i;
const bare = n => n.replace(TITLE, '').trim();
const titled = n => TITLE.test(n);
const called = (n, kind) => kind === 'dr' ? 'د. ' + bare(n) : n;

/* ---------- تعبئة المتغيرات {اليوم} {التاريخ} … ---------- */
function vars(s, name) {
  const d = day(s.date), v = Object.create(null);
  v['الاسم'] = bare(name || ''); v['اليوم'] = DAYS[d.getDay()]; v['التاريخ'] = d.getDate() + ' ' + MONTHS[d.getMonth()];
  v['الهجري'] = hijri(d); v['الوقت'] = clock(s.time); v['المكان'] = s.place; v['المناسبة'] = s.event;
  return v;
}
const fill = (t, v) => line(String(t || '').replace(/\{\s*([^{}]{1,12}?)\s*\}/g, (m, k) => k in v ? v[k] : m), 240);

/* كل النصوص جاهزة للعرض لضيف معيّن */
function text(s, kind, name) {
  const v = vars(s, name), p = kind === 'dr' ? 'dr_' : 'st_', out = {};
  KEYS.forEach(k => { if (!/^(st|dr)_|^(date|time|theme|logo\d|wa)$/.test(k)) out[k] = fill(s[k], v); });
  ['gem1', 'gem2', 'line', 'hold', 'head', 'sub', 'no1', 'no2'].forEach(k => { out[k] = fill(s[p + k], v); });
  out.name = called(name || '', kind);
  return out;
}

/* ---------- الروابط ----------
   كل حرف عربي يصير بايت واحد بدل اثنين، فالرابط يطلع أقصر بكثير من ‎?n=%D8%AD… */
const enc = new TextEncoder(), dec = new TextDecoder();
function pack(s) {
  const o = [];
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c === 10 || (c >= 32 && c < 127)) o.push(c);
    else if (c >= 0x600 && c < 0x680) o.push(c - 0x600 + 128);
    else { const u = enc.encode(ch); if (u.length > 1) o.push(u.length, ...u); }
  }
  let b = ''; o.forEach(x => { b += String.fromCharCode(x); });
  return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpack(t) {
  const b = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = Uint8Array.from(b, c => c.charCodeAt(0));
  let s = '';
  for (let i = 0; i < u.length;) {
    const c = u[i++];
    if (c >= 2 && c <= 4) { s += dec.decode(u.subarray(i, i + c)); i += c; }
    else s += String.fromCharCode(c >= 128 ? c - 128 + 0x600 : c);
  }
  return s;
}
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), x => 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]).join('');

/* guest: {n:الاسم, t:'st'|'dr', th:'tw'|'cc'|'', id} — over: تعديلات تنشال داخل الرابط */
function makeLink(base, guest, over) {
  const L = [];
  if (guest.n) L.push('n=' + line(guest.n, 60));
  if (guest.t === 'dr') L.push('t=d');
  if (guest.th) L.push('h=' + guest.th);
  if (guest.id) L.push('i=' + guest.id);
  Object.entries(over || {}).forEach(([k, v]) => { if (CODE[k]) L.push(CODE[k] + '=' + line(v)); });
  return base + '#g-' + pack(L.join('\n'));
}
function readLink(loc) {
  const q = new URLSearchParams(loc.search), raw = {}, over = {};
  let g = { n: q.get('n'), t: q.get('t'), th: q.get('th'), id: q.get('id') };          // نفس صيغة الروابط الأصلية
  const m = /^#g-([\w-]+)$/.exec(loc.hash || '');
  if (m) try {
    unpack(m[1]).split('\n').forEach(r => { const i = r.indexOf('='); if (i > 0) raw[r.slice(0, i)] = r.slice(i + 1); });
    g = { n: raw.n, t: raw.t === 'd' ? 'dr' : 'st', th: raw.h, id: raw.i };
    Object.keys(raw).forEach(c => { if (KEY[c]) over[KEY[c]] = raw[c]; });
  } catch (e) { /* رابط ناقص: تفتح الدعوة وتسأل عن الاسم */ }
  return {
    n: line(g.n, 60), t: g.t === 'dr' ? 'dr' : 'st', th: g.th === 'cc' || g.th === 'tw' ? g.th : '',
    id: String(g.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32), over: pick(over)
  };
}

/* ---------- النسخة المنشورة ---------- */
async function published() {
  const c = new AbortController(), to = setTimeout(() => c.abort(), 4000);
  try { const r = await fetch('event.json', { cache: 'no-cache', signal: c.signal }); return r.ok ? await r.json() : {}; }
  catch (e) { return {}; } finally { clearTimeout(to); }
}

/* ---------- واتساب ---------- */
function phone(s) {
  let d = String(s || '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/\D/g, '').replace(/^00/, '');
  if (/^05\d{8}$/.test(d)) d = '966' + d.slice(1); else if (/^5\d{8}$/.test(d)) d = '966' + d;
  return d.length >= 8 && d.length <= 15 ? d : '';
}
const waLink = (num, msg) => 'https://wa.me/' + (num || '') + '?text=' + encodeURIComponent(msg);

window.Invite = { DEFAULTS, KEYS, VARS, CODE, pick, merge, diff, line, valid, day, hijri, vars, fill, text, bare, titled, called, makeLink, readLink, newId, published, phone, waLink };
})();
