import * as api from './api.js';
import { DEFAULT_BASE_URL, STATS_DATE_FORMAT, getBaseUrl, setBaseUrl } from './config.js';
import { validateCredentials, validateSettings, validateUrlValue } from './validate.js';

const $ = (sel) => document.querySelector(sel);
const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const faDateTime = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'medium' });

const STATUS = {
  up: { label: 'در دسترس', icon: '●' },
  down: { label: 'از دسترس خارج', icon: '▲' },
  pending: { label: 'در انتظار اولین بررسی', icon: '◌' },
};

const state = { urls: [], alertsRun: 0, editing: null };

/* ---------- small helpers ---------- */

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

// Shows (or hides, when text is empty) a message box. kind: info | ok | error | loading
function say(selector, text, kind = 'info') {
  const el = $(selector);
  el.textContent = text;
  el.dataset.kind = kind;
  el.hidden = !text;
}

function showFieldErrors(form, errors) {
  form.querySelectorAll('[data-error-for]').forEach((el) => { el.textContent = errors[el.dataset.errorFor] || ''; });
  form.querySelectorAll('input[name]').forEach((input) => input.toggleAttribute('aria-invalid', Boolean(errors[input.name])));
}

async function withBusy(button, label, task) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = label;
  try { return await task(); } finally { button.disabled = false; button.textContent = original; }
}

function errorText(err, context = '') {
  if (err.status === 0) return 'ارتباط با سرور برقرار نشد. مطمئن شوید سرور اجرا شده و آدرس سرور (پایین صفحه) درست است.';
  if (err.status === 401) return context === 'login' ? 'نام کاربری یا گذرواژه نادرست است.' : 'نشست شما پایان یافته است. دوباره وارد شوید.';
  if (err.code === 'url_limit_reached') return 'به سقف ۲۰ آدرس رسیده‌اید و امکان ثبت آدرس جدید نیست.';
  if (err.status === 409) return 'این نام کاربری قبلاً ثبت شده است. نام کاربری دیگری انتخاب کنید.';
  if (err.status === 404) return 'آدرس موردنظر پیدا نشد. فهرست را دوباره دریافت کنید.';
  if (err.status === 400 || err.status === 422) return `سرور داده‌های ارسالی را نپذیرفت${err.message ? ` (${err.message})` : ''}.`;
  if (err.status === 415) return 'سرور فقط درخواست‌های JSON را می‌پذیرد.';
  if (err.status >= 500) return 'خطای داخلی سرور رخ داد. کمی بعد دوباره تلاش کنید.';
  return `خطای ناشناخته (${err.status}).`;
}

/* ---------- views ---------- */

function enterAuth(text = '', kind = 'info') {
  $('#auth-view').hidden = false;
  $('#dash-view').hidden = true;
  $('#session').hidden = true;
  say('#auth-msg', text, kind);
}

function enterDashboard() {
  $('#auth-view').hidden = true;
  $('#dash-view').hidden = false;
  $('#session').hidden = false;
  $('#whoami').textContent = api.session.username;
  loadUrls();
}

/* ---------- authentication ---------- */

$('#register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const username = form.elements.username.value.trim();
  const password = form.elements.password.value;
  const errors = validateCredentials(username, password);
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return;

  say('#register-msg', 'در حال ثبت‌نام…', 'loading');
  try {
    const user = await withBusy(e.submitter, 'در حال ارسال…', () => api.register(username, password));
    say('#register-msg', `ثبت‌نام انجام شد: کاربر «${user.username}» با شناسه ${fa(user.id)} ایجاد شد. اکنون می‌توانید وارد شوید.`, 'ok');
    $('#login-username').value = user.username;
    form.reset();
  } catch (err) {
    say('#register-msg', errorText(err, 'register'), 'error');
  }
});

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const username = form.elements.username.value.trim();
  const password = form.elements.password.value;
  const errors = validateCredentials(username, password);
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return;

  say('#auth-msg', 'در حال ورود…', 'loading');
  try {
    const result = await withBusy(e.submitter, 'در حال ورود…', () => api.login(username, password));
    api.session.start(result.access_token, username);
    form.reset();
    enterDashboard();
  } catch (err) {
    say('#auth-msg', errorText(err, 'login'), 'error');
  }
});

$('#logout').addEventListener('click', () => {
  api.session.end();
  enterAuth('از حساب کاربری خارج شدید.');
});

// Any 401 from a protected route ends the session and returns to the login form.
api.onUnauthorized(() => enterAuth('نشست شما پایان یافته است. دوباره وارد شوید.', 'error'));

/* ---------- URL list ---------- */

async function loadUrls() {
  say('#urls-msg', 'در حال دریافت فهرست آدرس‌ها…', 'loading');
  try {
    state.urls = await api.listUrls();
    say('#urls-msg', '');
    renderUrls();
    loadAlerts();
  } catch (err) {
    say('#urls-msg', errorText(err), 'error');
  }
}

function upsertUrl(url) {
  const i = state.urls.findIndex((u) => u.id === url.id);
  if (i >= 0) state.urls[i] = url; else state.urls.push(url);
}

function fact(label, value) {
  return h('div', {}, h('dt', {}, label), h('dd', {}, value));
}

function urlCard(u) {
  const status = STATUS[u.status] || STATUS.pending;
  const lastCheck = u.last_checked_at
    ? h('span', { title: u.last_checked_at }, `${faDateTime.format(new Date(u.last_checked_at))} — کد ${u.last_status_code == null ? 'نامشخص' : fa(u.last_status_code)}`)
    : h('span', { class: 'muted' }, 'هنوز بررسی‌ای انجام نشده است');
  const label = /^https?:\/\//.test(u.url)
    ? h('a', { class: 'url-text', href: u.url, target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' }, u.url)
    : h('span', { class: 'url-text', dir: 'ltr' }, u.url);

  return h('article', { class: `url-card ${u.status}` },
    h('div', { class: 'url-head' },
      h('span', { class: `badge ${u.status}` }, h('span', { 'aria-hidden': 'true' }, `${status.icon} `), status.label),
      label),
    h('dl', { class: 'facts' },
      fact('بازه پایش', `${fa(u.interval_seconds)} ثانیه`),
      fact('آستانه خطا', fa(u.failure_threshold)),
      fact('خطاهای متوالی', fa(u.consecutive_failures)),
      fact('آخرین بررسی', lastCheck)),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'ghost', onclick: () => openEdit(u) }, 'ویرایش تنظیمات'),
      h('button', { type: 'button', class: 'ghost', onclick: () => selectForMonitoring(u.id) }, 'آمار و هشدارها')));
}

function renderUrls() {
  const list = $('#url-list');
  list.replaceChildren();
  $('#url-count').textContent = `${fa(state.urls.length)} از ${fa(20)} آدرس`;
  if (!state.urls.length) list.append(h('p', { class: 'empty' }, 'هنوز آدرسی ثبت نکرده‌اید. با فرم زیر اولین آدرس را اضافه کنید.'));
  state.urls.forEach((u) => list.append(urlCard(u)));

  const select = $('#mon-url');
  const previous = select.value;
  select.replaceChildren(...state.urls.map((u) => h('option', { value: u.id }, u.url)));
  if (state.urls.some((u) => String(u.id) === previous)) select.value = previous;
}

$('#refresh').addEventListener('click', (e) => withBusy(e.currentTarget, 'در حال دریافت…', loadUrls));

/* ---------- add URL ---------- */

$('#add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const url = form.elements.url.value.trim();
  const interval = form.elements.interval.value.trim();
  const threshold = form.elements.threshold.value.trim();
  const errors = validateSettings(interval, threshold);
  const urlError = validateUrlValue(url);
  if (urlError) errors.url = urlError;
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return;

  say('#add-msg', 'در حال ثبت آدرس…', 'loading');
  try {
    const created = await withBusy(e.submitter, 'در حال ثبت…',
      () => api.createUrl({ url, interval_seconds: Number(interval), failure_threshold: Number(threshold) }));
    upsertUrl(created);
    renderUrls();
    form.reset();
    say('#add-msg', `آدرس ثبت شد (شناسه ${fa(created.id)}، وضعیت: ${STATUS[created.status]?.label ?? created.status}، بازه ${fa(created.interval_seconds)} ثانیه، آستانه ${fa(created.failure_threshold)}).`, 'ok');
  } catch (err) {
    say('#add-msg', errorText(err), 'error');
  }
});

/* ---------- edit settings ---------- */

function openEdit(u) {
  state.editing = u;
  const form = $('#edit-form');
  $('#edit-url').textContent = u.url;
  form.elements.interval.value = u.interval_seconds;
  form.elements.threshold.value = u.failure_threshold;
  showFieldErrors(form, {});
  say('#edit-msg', '');
  $('#edit-dialog').showModal();
}

$('#edit-cancel').addEventListener('click', () => $('#edit-dialog').close());

$('#edit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const interval = form.elements.interval.value.trim();
  const threshold = form.elements.threshold.value.trim();
  const errors = validateSettings(interval, threshold);
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return;

  // PATCH only the fields that changed; the URL itself can't be edited.
  const body = {};
  if (Number(interval) !== state.editing.interval_seconds) body.interval_seconds = Number(interval);
  if (Number(threshold) !== state.editing.failure_threshold) body.failure_threshold = Number(threshold);
  if (!Object.keys(body).length) return say('#edit-msg', 'مقداری تغییر نکرده است.', 'error');

  try {
    const updated = await withBusy(e.submitter, 'در حال ذخیره…', () => api.updateUrl(state.editing.id, body));
    upsertUrl(updated);
    renderUrls();
    $('#edit-dialog').close();
    say('#urls-msg', `تنظیمات ذخیره شد. مقدارهای دریافتی از سرور: بازه ${fa(updated.interval_seconds)} ثانیه، آستانه خطا ${fa(updated.failure_threshold)}.`, 'ok');
  } catch (err) {
    say('#edit-msg', errorText(err), 'error');
  }
});

/* ---------- statistics & alerts ---------- */

function selectForMonitoring(id) {
  $('#mon-url').value = String(id);
  $('#stats').replaceChildren();
  say('#stats-msg', '');
  loadAlerts();
  $('#mon-title').scrollIntoView({ behavior: 'smooth' });
}

$('#mon-url').addEventListener('change', () => {
  $('#stats').replaceChildren();
  say('#stats-msg', '');
  loadAlerts();
});

const toDateParam = (iso) => (STATS_DATE_FORMAT === 'DD-MM-YYYY' ? iso.split('-').reverse().join('-') : iso);
const percent = (part, total) => `${fa(Math.round((part / total) * 100))}٪`;

function renderStats(s) {
  const { total_checks: total, successful_checks: ok, failed_checks: bad } = s;
  const box = $('#stats');
  box.replaceChildren(
    h('div', { class: 'numbers' },
      h('div', {}, 'کل بررسی‌ها', h('strong', {}, fa(total))),
      h('div', { class: 'ok' }, 'موفق', h('strong', {}, fa(ok))),
      h('div', { class: 'bad' }, 'ناموفق', h('strong', {}, fa(bad)))));

  if (total === 0) {
    box.append(h('p', { class: 'empty' }, `در تاریخ ${s.date} (UTC) هیچ بررسی‌ای انجام نشده است.`));
    return;
  }
  box.append(
    h('div', { class: 'bar', role: 'img', 'aria-label': `${percent(ok, total)} موفق، ${percent(bad, total)} ناموفق` },
      h('span', { class: 'ok', style: `width:${(ok / total) * 100}%` }),
      h('span', { class: 'bad', style: `width:${(bad / total) * 100}%` })),
    h('p', { class: 'legend' }, `سبز: موفق (${percent(ok, total)})  |  قرمز: ناموفق (${percent(bad, total)})`));
}

$('#stats-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#mon-url').value;
  const date = $('#stats-date').value;
  if (!id) return say('#stats-msg', 'ابتدا یک آدرس ثبت کنید.', 'error');
  if (!date) return say('#stats-msg', 'یک تاریخ انتخاب کنید.', 'error');

  say('#stats-msg', 'در حال دریافت آمار…', 'loading');
  try {
    const stats = await withBusy(e.submitter, 'در حال دریافت…', () => api.getStatistics(id, toDateParam(date)));
    say('#stats-msg', '');
    renderStats(stats);
  } catch (err) {
    $('#stats').replaceChildren();
    say('#stats-msg', errorText(err), 'error');
  }
});

function renderAlerts(alerts) {
  const box = $('#alerts');
  if (!alerts.length) return box.replaceChildren(h('p', { class: 'empty' }, 'برای این آدرس هنوز هشداری ایجاد نشده است.'));
  const rows = alerts.map((a) => h('tr', {},
    h('td', { title: a.created_at }, faDateTime.format(new Date(a.created_at))),
    h('td', {}, fa(a.failure_count)),
    h('td', {}, fa(a.failure_threshold))));
  box.replaceChildren(h('div', { class: 'table-wrap' },
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'زمان ایجاد هشدار'), h('th', {}, 'خطاهای ثبت‌شده'), h('th', {}, 'آستانه در زمان هشدار'))),
      h('tbody', {}, ...rows))));
}

async function loadAlerts() {
  const id = $('#mon-url').value;
  if (!id) { $('#alerts').replaceChildren(); say('#alerts-msg', ''); return; }
  const run = ++state.alertsRun; // ignore out-of-order responses after switching URLs
  say('#alerts-msg', 'در حال دریافت هشدارها…', 'loading');
  try {
    const alerts = await api.listAlerts(id);
    if (run !== state.alertsRun) return;
    say('#alerts-msg', '');
    renderAlerts(alerts);
  } catch (err) {
    if (run !== state.alertsRun) return;
    $('#alerts').replaceChildren();
    say('#alerts-msg', errorText(err), 'error');
  }
}

$('#alerts-refresh').addEventListener('click', (e) => withBusy(e.currentTarget, 'در حال دریافت…', loadAlerts));

/* ---------- server address setting ---------- */

$('#base-url').value = getBaseUrl();

$('#base-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const value = $('#base-url').value.trim().replace(/\/+$/, '');
  const error = validateUrlValue(value);
  $('#base-err').textContent = error;
  if (error) return;
  setBaseUrl(value === DEFAULT_BASE_URL ? '' : value);
  api.session.end(); // a token belongs to one server
  location.reload();
});

$('#base-reset').addEventListener('click', () => {
  setBaseUrl('');
  api.session.end();
  location.reload();
});

/* ---------- start ---------- */

// Default statistics date: today in UTC (the server computes statistics by UTC day).
$('#stats-date').value = new Date().toISOString().slice(0, 10);

if (api.session.token) enterDashboard();
else enterAuth();
