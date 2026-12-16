/* Browser smoke test: drives the real pages over CDP, seeds a month of data,
   and checks render, add/edit/delete, week selection and the mobile layout.
   Needs a running server (npm run preview) and Chrome or Edge.

   Usage: npm run build && npm run preview  (in another terminal)
          npm run test:smoke
   Override with SMOKE_BASE, SMOKE_PORT and BROWSER. */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LESSONS } from '../../src/js/content/lessons.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUTPUT = join(HERE, 'output');

const BROWSER = [
  process.env.BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
]
  .filter(Boolean)
  .find((path) => existsSync(path));

if (!BROWSER) {
  console.error('No Chrome or Edge binary found. Set BROWSER to the executable path.');
  process.exit(1);
}

const BASE = process.env.SMOKE_BASE || 'http://localhost:4173';
const PORT = Number(process.env.SMOKE_PORT || 9333);

mkdirSync(OUTPUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'budget-hp-smoke-'));
const browser = spawn(
  BROWSER,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--window-size=1280,1000',
    'about:blank'
  ],
  { stdio: 'ignore' }
);

process.on('exit', () => browser.kill());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targetUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* browser still starting */
    }
    await sleep(200);
  }
  throw new Error('Browser did not expose a debugging target');
}

class CDP {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.events = [];
  }

  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
        return;
      }
      if (msg.method) {
        this.events.push(msg);
        const list = this.listeners.get(msg.method) || [];
        list.forEach((fn) => fn(msg.params));
      }
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout waiting for ' + method)), timeout);
      const fn = (params) => {
        clearTimeout(timer);
        const list = this.listeners.get(method) || [];
        this.listeners.set(
          method,
          list.filter((f) => f !== fn)
        );
        resolve(params);
      };
      this.listeners.set(method, [...(this.listeners.get(method) || []), fn]);
    });
  }

  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (exceptionDetails) {
      throw new Error(
        exceptionDetails.exception?.description || exceptionDetails.text || 'evaluate failed'
      );
    }
    return result.value;
  }

  async goto(path) {
    const loaded = this.once('Page.loadEventFired');
    await this.send('Page.navigate', { url: BASE + path });
    await loaded;
    await sleep(150);
  }

  async reload() {
    const loaded = this.once('Page.loadEventFired');
    await this.send('Page.reload', { ignoreCache: true });
    await loaded;
    await sleep(200);
  }
}

const failures = [];
function check(name, condition, detail) {
  if (condition) console.log('ok   ' + name);
  else {
    console.log('FAIL ' + name + (detail === undefined ? '' : ' -> ' + JSON.stringify(detail)));
    failures.push(name);
  }
}

const cdp = new CDP(await targetUrl());
await cdp.connect();
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Log.enable');
cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false
});

const runtimeErrors = [];
const errorEvents = ['Runtime.exceptionThrown', 'Log.entryAdded', 'Runtime.consoleAPICalled'];
for (const name of errorEvents) {
  cdp.listeners.set(name, [
    (params) => {
      if (name === 'Runtime.exceptionThrown') runtimeErrors.push(params.exceptionDetails.text);
      if (name === 'Log.entryAdded' && params.entry.level === 'error')
        runtimeErrors.push(params.entry.text);
      if (name === 'Runtime.consoleAPICalled' && params.type === 'error')
        runtimeErrors.push(params.args.map((a) => a.value || a.description).join(' '));
    }
  ]);
}

/* Seed a realistic month in the same profile the pages will use. */
await cdp.goto('/index.html');
const seed = await cdp.evaluate(`(() => {
  const now = new Date();
  const y = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const today = y + '-' + mm + '-' + dd;
  const mk = y + '-' + mm;
  const prev = new Date(y, now.getMonth() - 1, 1);
  const lastProcessed = prev.getFullYear() + '-' + String(prev.getMonth() + 1).padStart(2, '0');
  const db = {
    version: 1,
    settings: { startDate: today, budgets: { [mk]: 3100000 } },
    transactions: [
      { id: 't1', amount: 25000, category: 'food', note: 'warung', date: today, regretTag: null, createdAt: 1 },
      { id: 't2', amount: 80000, category: 'fun', note: 'cinema', date: today, regretTag: 'regret', createdAt: 2 }
    ],
    game: { xp: 0, streak: 0, longestStreak: 0, lastProcessedMonth: lastProcessed }
  };
  localStorage.setItem('budget-hp.v1', JSON.stringify(db));
  return { today, mk };
})()`);
console.log('seeded for', seed.today);

await cdp.reload();

const board = await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  return {
    hp: document.querySelector('#hp-num span').textContent,
    math: document.querySelector('#hp-math').textContent,
    lines: document.querySelectorAll('#today-lines li.line').length,
    level: document.querySelector('#stat-level').textContent,
    strip: document.querySelectorAll('#strip button').length,
    lineSvg: !!document.querySelector('#chart-line svg'),
    donut: !!document.querySelectorAll('#chart-donut svg circle').length,
    calendar: !!document.querySelector('#chart-calendar table'),
    budgetMeta: document.querySelector('#budget-meta').textContent,
    railDisplay: getComputedStyle(document.querySelector('.rail')).display,
    tabsDisplay: getComputedStyle(document.querySelector('.tabs')).display,
    tabLinks: document.querySelectorAll('.tabs a').length,
    bodyClass: document.body.className,
    navCurrent: document.querySelector('[data-nav="board"]').getAttribute('aria-current'),
    legacyNormalized:
      !!raw.learning && !!raw.notif && !!raw.quests && raw.profile === null &&
      raw.transactions.length === 2,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    banner: (() => {
      const el = document.querySelector('#notice-banner .notice-banner');
      return { shown: !!el, text: el ? el.textContent : '' };
    })(),
    cardWithBanner: !!document.querySelector('#literacy-card .literacy-card')
  };
})()`);

check('board HP = budget - spend', board.hp === '2.995.000', board.hp);
check(
  'board shows the spent math',
  board.math.includes('3.100.000') && board.math.includes('105.000'),
  board.math
);
check('board lists today purchases', board.lines === 2, board.lines);
check('header level renders', board.level === '1', board.level);
check('week strip renders seven days', board.strip === 7, board.strip);
check('line chart renders', board.lineSvg === true);
check('donut renders', board.donut === true);
check('calendar renders', board.calendar === true);
check('budget meta renders', board.budgetMeta.includes('105.000 terpakai'), board.budgetMeta);
check('desktop shows week rail', board.railDisplay === 'block', board.railDisplay);
check('desktop shows the four nav tabs', board.tabsDisplay === 'flex' && board.tabLinks === 4, {
  display: board.tabsDisplay,
  links: board.tabLinks
});
check('desktop header has no horizontal overflow', board.overflow <= 1, board.overflow);
check('board gets page class', board.bodyClass.includes('page-board'), board.bodyClass);
check('nav marks current page', board.navCurrent === 'page', board.navCurrent);
check('old seed normalizes new fields on load', board.legacyNormalized === true);
check(
  'board shows the in-app notice banner',
  board.banner.shown && board.banner.text.includes('tanpa tag'),
  board.banner.text
);
check('board hides the literacy card while a notice shows', board.cardWithBanner === false);

/* Close the notice: it stays hidden for the rest of the day. */
await cdp.evaluate(`document.querySelector('#notice-banner .notice-banner button').click()`);
await sleep(120);
const noticeClosed = await cdp.evaluate(`(() => ({
  hidden: document.querySelector('#notice-banner').hidden,
  count: document.querySelectorAll('#notice-banner .notice-banner').length,
  card: !!document.querySelector('#literacy-card .literacy-card'),
  last: JSON.parse(localStorage.getItem('budget-hp.v1')).notif.last
}))()`);
check(
  'closing the notice dismisses it for today',
  noticeClosed.hidden && noticeClosed.count === 0 && noticeClosed.last.dismissed === true,
  noticeClosed
);
check('closing the notice brings in the literacy card', noticeClosed.card === true);

/* Add flow. */
await cdp.goto('/add.html');
const addReady = await cdp.evaluate(`(() => ({
  focused: document.activeElement.id,
  chips: document.querySelectorAll('#cat-chips input').length,
  title: document.querySelector('#entry-h').textContent,
  rail: getComputedStyle(document.querySelector('.rail')).display
}))()`);
check('add page focuses the heading', addReady.focused === 'entry-h', addReady.focused);
check('add page builds six category chips', addReady.chips === 6, addReady.chips);
check('add page keeps desktop rail', addReady.rail === 'block', addReady.rail);

const addNavigation = cdp.once('Page.loadEventFired');
await cdp.evaluate(`(() => {
  const form = document.querySelector('#entry');
  form.amount.value = '15000';
  form.amount.dispatchEvent(new Event('input', { bubbles: true }));
  form.note.value = 'kopi';
  form.querySelector('[type="submit"]').click();
  return true;
})()`);
await addNavigation;
await sleep(250);

const afterAdd = await cdp.evaluate(`(() => ({
  url: location.pathname + location.search,
  hp: document.querySelector('#hp-num span').textContent,
  lines: document.querySelectorAll('#today-lines li.line').length,
  status: document.querySelector('#status').textContent
}))()`);
check(
  'saving returns to the board with added flag',
  afterAdd.url.startsWith('/index.html'),
  afterAdd.url
);
check('saved purchase updates HP', afterAdd.hp === '2.980.000', afterAdd.hp);
check('saved purchase appears in today lines', afterAdd.lines === 3, afterAdd.lines);
check(
  'arrival announces the new purchase',
  afterAdd.status.includes('Pengeluaran ditambahkan'),
  afterAdd.status
);

/* Edit flow: open the newest line, change the amount, save. */
const editNavigation = cdp.once('Page.loadEventFired');
await cdp.evaluate(`document.querySelectorAll('.l-edit')[2].click()`);
await editNavigation;
await sleep(200);

const editReady = await cdp.evaluate(`(() => ({
  title: document.querySelector('#entry-h').textContent,
  amount: document.querySelector('#entry').amount.value,
  deleteVisible: !document.querySelector('#entry-delete').hidden
}))()`);
check(
  'edit opens the entry page in edit mode',
  editReady.title.startsWith('Ubah pengeluaran'),
  editReady.title
);
check('edit prefills the amount', editReady.amount === '15.000', editReady.amount);
check('edit exposes delete', editReady.deleteVisible === true);

const saveNavigation = cdp.once('Page.loadEventFired');
await cdp.evaluate(`(() => {
  const form = document.querySelector('#entry');
  form.amount.value = '30000';
  form.amount.dispatchEvent(new Event('input', { bubbles: true }));
  form.querySelector('[type="submit"]').click();
  return true;
})()`);
await saveNavigation;
await sleep(250);

const afterEdit = await cdp.evaluate(`(() => ({
  hp: document.querySelector('#hp-num span').textContent,
  lines: document.querySelectorAll('#today-lines li.line').length
}))()`);
check('editing rewrites the transaction', afterEdit.hp === '2.965.000', afterEdit.hp);
check('editing keeps one line for the purchase', afterEdit.lines === 3, afterEdit.lines);

/* Delete flow with a native confirm. */
cdp.send('Page.enable');
cdp.listeners.set('Page.javascriptDialogOpening', [
  () => cdp.send('Page.handleJavaScriptDialog', { accept: true })
]);
const editAgain = cdp.once('Page.loadEventFired');
await cdp.evaluate(`document.querySelectorAll('.l-edit')[2].click()`);
await editAgain;
await sleep(200);
const deleteNavigation = cdp.once('Page.loadEventFired');
await cdp.evaluate(`document.querySelector('#entry-delete').click()`);
await deleteNavigation;
await sleep(250);

const afterDelete = await cdp.evaluate(`(() => ({
  lines: document.querySelectorAll('#today-lines li.line').length,
  status: document.querySelector('#status').textContent,
  url: location.search
}))()`);
check('delete removes the purchase', afterDelete.lines === 2, afterDelete.lines);
check('delete is announced', afterDelete.status.includes('dihapus'), afterDelete.status);
check('delete flag is consumed from the URL', afterDelete.url === '', afterDelete.url);

/* Settings: notification toggles, thresholds, reminder time and .ics button. */
await cdp.goto('/settings.html');
const settingsReady = await cdp.evaluate(`(() => ({
  heading: document.querySelector('#settings-h').textContent,
  toggles: document.querySelectorAll('#settings-toggles input[type="checkbox"]').length,
  thresholds: document.querySelectorAll('#settings-thresholds input[type="number"]').length,
  reminder: document.querySelector('#settings-reminder-time').value,
  ics: !!document.querySelector('#settings-ics'),
  nav: document.querySelector('[data-nav="settings"]').getAttribute('aria-current')
}))()`);
check(
  'settings page renders seven toggles and three thresholds',
  settingsReady.heading === 'Pengaturan notifikasi' &&
    settingsReady.toggles === 7 &&
    settingsReady.thresholds === 3 &&
    settingsReady.reminder === '20:00' &&
    settingsReady.ics === true,
  settingsReady
);
check('settings nav marks current page', settingsReady.nav === 'page', settingsReady.nav);

const settingsLayout = await cdp.evaluate(`(() => {
  const box = document.querySelector('.settings-view').getBoundingClientRect();
  const viewport = document.documentElement.clientWidth;
  return {
    width: box.width,
    left: box.left,
    right: viewport - box.right,
    viewport
  };
})()`);
check(
  'settings content is centered on desktop',
  settingsLayout.width >= 600 && Math.abs(settingsLayout.left - settingsLayout.right) <= 1,
  settingsLayout
);

await cdp.evaluate(`(() => {
  const hp = document.querySelector('input[name="notif-hp"]');
  hp.checked = false;
  document.querySelector('input[name="reminderTime"]').value = '07:30';
  document.querySelector('#settings-save').click();
  return true;
})()`);
await sleep(120);
const settingsSaved = await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  return {
    hp: raw.notif.enabled.hp,
    reminder: raw.notif.reminderTime,
    savedShown: !document.querySelector('#settings-saved').hidden
  };
})()`);
check(
  'saving settings persists the toggle and reminder time',
  settingsSaved.hp === false && settingsSaved.reminder === '07:30' && settingsSaved.savedShown,
  settingsSaved
);

/* Week page: day selection through the query string. */
await cdp.goto('/week.html');
const week = await cdp.evaluate(`(() => ({
  strip: document.querySelectorAll('#strip button').length,
  selected: document.querySelector('#strip button[aria-pressed="true"]').dataset.day,
  add: document.querySelector('#foot-add').getAttribute('href'),
  regret: document.querySelector('.regret-block').textContent.length,
  title: document.querySelector('#week-h').textContent,
  current: document.querySelector('[data-nav="week"]').getAttribute('aria-current')
}))()`);
check('week page renders the strip', week.strip === 7, week.strip);
check('week page marks today', week.selected === seed.today, week.selected);
check(
  'week add link carries the day',
  week.add.includes('from=week') && week.add.includes(seed.today),
  week.add
);
check('regret panel renders', week.regret > 0, week.regret);
check('week nav marks current page', week.current === 'page', week.current);

const otherDay = await cdp.evaluate(`(() => {
  const buttons = document.querySelectorAll('#strip button');
  buttons[0].click();
  return buttons[0].dataset.day;
})()`);
await sleep(200);
const weekAfterSelect = await cdp.evaluate(`(() => ({
  search: location.search,
  heading: document.querySelector('#day .d-date').textContent,
  add: document.querySelector('#foot-add').getAttribute('href')
}))()`);
check(
  'selecting a day updates the URL',
  weekAfterSelect.search.includes('day=' + otherDay),
  weekAfterSelect.search
);
check(
  'selecting a day rerenders the panel',
  weekAfterSelect.heading.length > 0,
  weekAfterSelect.heading
);
check(
  'add link follows the selected day',
  weekAfterSelect.add.includes(otherDay),
  weekAfterSelect.add
);

/* Regret Coach: window needs at least five tagged purchases in 28 days. */
await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  const add = (daysAgo, amount, category, regretTag) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
    raw.transactions.push({
      id: 'coach-' + daysAgo,
      amount,
      category,
      note: 'seed',
      date,
      regretTag,
      createdAt: 10 + daysAgo
    });
  };
  add(1, 90000, 'food', 'regret');
  add(2, 40000, 'food', 'regret');
  add(3, 20000, 'food', 'worth');
  add(4, 15000, 'transport', 'neutral');
  add(5, 30000, 'fun', 'regret');
  add(8, 12000, 'food', 'worth');
  localStorage.setItem('budget-hp.v1', JSON.stringify(raw));
  return raw.transactions.length;
})()`);
await cdp.goto('/week.html');
const coach = await cdp.evaluate(`(() => ({
  cards: document.querySelectorAll('#coach .coach-card').length,
  placeholders: document.querySelectorAll('#coach .coach-placeholder').length,
  text: document.querySelector('#coach').textContent,
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
}))()`);
check(
  'regret coach shows one to three insights',
  coach.cards >= 1 && coach.cards <= 3 && coach.text.includes('Pelatih Penyesalan'),
  coach.cards
);
check(
  'coach tips carry the placeholder label',
  coach.placeholders === coach.cards && coach.text.includes('Contoh, belum divalidasi'),
  coach.placeholders
);
check('week page has no horizontal overflow on desktop', coach.overflow <= 1, coach.overflow);

/* Belajar: kartu ajakan di papan, daftar terkunci, kuis, dan syarat post-test. */
await cdp.goto('/index.html');
const boardCard = await cdp.evaluate(`(() => {
  const card = document.querySelector('#literacy-card .literacy-card');
  return { shown: !!card, text: card ? card.textContent : '' };
})()`);
check(
  'board shows the pre-test invite',
  boardCard.shown && boardCard.text.includes('Mulai pre-test'),
  boardCard.text
);

await cdp.goto('/belajar.html');
const study = await cdp.evaluate(`(() => ({
  heading: (document.querySelector('#study-root h1') || {}).textContent || '',
  cards: document.querySelectorAll('.study-card').length,
  readLinks: document.querySelectorAll('.study-card a').length,
  invite: document.querySelectorAll('.study-invite').length,
  onboarding: !!document.querySelector('.study-profile form.profile-form'),
  profileQuestions: document.querySelectorAll('.profile-question').length,
  sources: document.querySelectorAll('input[name="profile-source"]').length,
  housings: document.querySelectorAll('input[name="profile-housing"]').length,
  skip: !!([...document.querySelectorAll('.profile-actions button')].find((b) => b.textContent === 'Lewati')),
  nav: document.querySelector('[data-nav="belajar"]').getAttribute('aria-current')
}))()`);
check(
  'belajar renders the lesson list',
  study.heading === 'Literasi keuangan' && study.cards === LESSONS.length,
  study
);
check(
  'belajar locks lessons before the pre-test',
  study.invite === 1 && study.readLinks === 0,
  study
);
check('belajar nav marks current page', study.nav === 'page', study.nav);
check(
  'profile onboarding appears before the pre-test',
  study.onboarding &&
    study.profileQuestions === 2 &&
    study.sources === 4 &&
    study.housings === 2 &&
    study.skip,
  study
);

await cdp.evaluate(`(() => {
  [...document.querySelectorAll('.profile-actions button')].find((b) => b.textContent === 'Lewati').click();
  return true;
})()`);
await sleep(100);
const skippedProfile = await cdp.evaluate(`(() => ({
  form: !!document.querySelector('.study-profile form.profile-form'),
  summary: (document.querySelector('.study-profile-summary') || {}).textContent || '',
  fillBtn: !!([...document.querySelectorAll('.study-profile-summary button')]
    .find((b) => b.textContent === 'Isi profil')),
  cards: document.querySelectorAll('.study-card').length,
  readLinks: document.querySelectorAll('.study-card a').length
}))()`);
check(
  'profile onboarding can be skipped',
  !skippedProfile.form &&
    skippedProfile.fillBtn &&
    skippedProfile.cards === LESSONS.length &&
    skippedProfile.readLinks === 0 &&
    skippedProfile.summary.includes('Belum diisi'),
  skippedProfile
);

await cdp.evaluate(`(() => {
  [...document.querySelectorAll('.study-profile-summary button')]
    .find((b) => b.textContent === 'Isi profil').click();
  return true;
})()`);
await sleep(100);
const editProfile = await cdp.evaluate(`(() => ({
  form: !!document.querySelector('.study-profile form.profile-form'),
  title: (document.querySelector('.study-profile h2') || {}).textContent || ''
}))()`);
check(
  'profile can be opened from the study page',
  editProfile.form && editProfile.title === 'Ubah profil',
  editProfile
);

await cdp.evaluate(`(() => {
  const form = document.querySelector('.profile-form');
  form.querySelector('input[name="profile-source"][value="kiriman"]').click();
  form.querySelector('input[name="profile-housing"][value="kos"]').click();
  form.querySelector('button[type="submit"]').click();
  return true;
})()`);
await sleep(150);
const savedProfile = await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  return {
    profile: raw.profile,
    pre: raw.learning.pre,
    titles: [...document.querySelectorAll('.study-card h3')].map((n) => n.textContent),
    form: !!document.querySelector('.profile-form'),
    summary: (document.querySelector('.study-profile-summary') || {}).textContent || '',
    editBtn: !!([...document.querySelectorAll('.study-profile-summary button')]
      .find((b) => b.textContent === 'Ubah profil'))
  };
})()`);
check(
  'saving profile persists it without touching learning',
  savedProfile.profile &&
    savedProfile.profile.source === 'kiriman' &&
    savedProfile.profile.housing === 'kos' &&
    savedProfile.pre === null,
  savedProfile.profile
);
check(
  'profile orders kos-kuota then budgeting-kiriman at the top',
  savedProfile.titles[0] === 'Biaya rutin: kos dan kuota' &&
    savedProfile.titles[1] === 'Ngatur uang kiriman bulanan',
  savedProfile.titles
);
check(
  'saved profile shows the summary and edit control',
  !savedProfile.form && savedProfile.editBtn && savedProfile.summary.includes('Kiriman'),
  savedProfile.summary
);

const studyShot = await cdp.send('Page.captureScreenshot', {
  format: 'png',
  captureBeyondViewport: true
});
writeFileSync(join(OUTPUT, 'belajar.png'), Buffer.from(studyShot.data, 'base64'));

await cdp.goto('/belajar.html?quiz=pre');
const preForm = await cdp.evaluate(`(() => ({
  heading: (document.querySelector('#study-root h1') || {}).textContent || '',
  questions: document.querySelectorAll('.study-question').length,
  text: document.querySelector('#study-root').textContent
}))()`);
check(
  'pre-test renders every question',
  preForm.heading === 'Pre-test' && preForm.questions === 10,
  preForm
);
check(
  'pre-test questions come from the journal material',
  preForm.text.includes('Khan dkk.') && !preForm.text.includes('[PLACEHOLDER]'),
  preForm.text.slice(0, 160)
);

/* Tulis learning langsung supaya syarat post-test bisa diuji tanpa 14 hari nyata. */
const seedLearning = (readCount) =>
  cdp.evaluate(`(() => {
    const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
    const pre = new Date();
    pre.setDate(pre.getDate() - 20);
    const takenAt = pre.getFullYear() + '-' + String(pre.getMonth() + 1).padStart(2, '0') + '-' +
      String(pre.getDate()).padStart(2, '0');
    const ids = ['dana-darurat', 'impulsive-buying', 'budgeting-kiriman', 'kos-kuota',
      'paylater', 'pinjol-ilegal', 'investasi-bodong'];
    const lessons = {};
    ids.slice(0, ${readCount}).forEach((id) => {
      lessons[id] = { shownAt: takenAt, readAt: takenAt, dismissedAt: null };
    });
    raw.learning = {
      pre: { score: 40, correct: 4, total: 10, answers: {}, takenAt },
      post: null,
      lessons,
      lastShownDate: null,
      preInviteDismissedAt: null
    };
    localStorage.setItem('budget-hp.v1', JSON.stringify(raw));
    return true;
  })()`);

await seedLearning(3);
await cdp.goto('/belajar.html');
const lockedPost = await cdp.evaluate(`(() => ({
  text: (document.querySelector('.study-post') || {}).textContent || '',
  link: !!document.querySelector('.study-post a[href*="quiz=post"]')
}))()`);
check(
  'post-test lists the missing requirements',
  lockedPost.text.includes('materi dibaca') && !lockedPost.link,
  lockedPost.text
);

await seedLearning(5);
await cdp.goto('/belajar.html');
const openPost = await cdp.evaluate(`(() => ({
  text: (document.querySelector('.study-post') || {}).textContent || '',
  link: !!document.querySelector('.study-post a[href*="quiz=post"]')
}))()`);
check('post-test opens after 5 lessons and 14 days', openPost.link, openPost.text);

await cdp.goto('/belajar.html?quiz=post');
const postForm = await cdp.evaluate(`(() => ({
  heading: (document.querySelector('#study-root h1') || {}).textContent || '',
  questions: document.querySelectorAll('.study-question').length
}))()`);
check(
  'post-test renders the questions',
  postForm.heading === 'Post-test' && postForm.questions === 10,
  postForm
);

/* Alur pre-test penuh: jawab semua, submit, skor tampil tanpa kunci. */
await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  raw.learning = null;
  localStorage.setItem('budget-hp.v1', JSON.stringify(raw));
  return true;
})()`);
await cdp.goto('/belajar.html?quiz=pre');
await cdp.evaluate(`(() => {
  document.querySelectorAll('.study-question').forEach((q) => {
    const input = q.querySelector('input');
    if (input) input.click();
  });
  const submit = document.querySelector('.study-quiz button');
  if (submit) submit.click();
  return true;
})()`);
await sleep(250);
const preDone = await cdp.evaluate(`(() => ({
  heading: (document.querySelector('#study-root h1') || {}).textContent || '',
  text: document.querySelector('#study-root').textContent,
  keys: document.querySelectorAll('.study-answer-card').length
}))()`);
check(
  'pre-test shows the score without the key',
  preDone.heading === 'Hasil pre-test' && preDone.text.includes('Skor Anda') && preDone.keys === 0,
  preDone.heading
);

await cdp.goto('/belajar.html');
const unlocked = await cdp.evaluate(`(() => ({
  readLinks: document.querySelectorAll('.study-card a').length,
  listButtons: document.querySelectorAll('.study-card button').length,
  score: (document.querySelector('.study-score-value') || {}).textContent || ''
}))()`);
check('pre-test unlocks the lessons', unlocked.readLinks === LESSONS.length, unlocked.readLinks);
check('lesson list has no mark-as-read button', unlocked.listButtons === 0, unlocked.listButtons);
check('list shows the pre-test score', unlocked.score.length > 0, unlocked.score);

/* Materi yang sudah bersumber tidak lagi memakai label placeholder. */
await cdp.goto('/belajar.html?id=dana-darurat');
const reading = await cdp.evaluate(`(() => ({
  text: document.querySelector('#study-root').textContent,
  paragraphs: document.querySelectorAll('#study-root > p').length,
  badge: document.querySelectorAll('.study-placeholder').length
}))()`);
check(
  'lesson body comes from the journal material',
  reading.text.includes('Khan dkk.') && reading.paragraphs >= 4,
  reading.paragraphs
);
check('sourced lesson drops the placeholder label', reading.badge === 0, reading.badge);
await cdp.goto('/belajar.html');

/* Quest mingguan: klaim yang memenuhi syarat memberi 5 XP dan memperbarui header. */
const quests = await cdp.evaluate(`(() => ({
  cards: document.querySelectorAll('.study-quest-card').length,
  enabled: document.querySelectorAll('.study-quest-card .btn:not(:disabled)').length
}))()`);
check('weekly quest section lists four quests', quests.cards === 4 && quests.enabled >= 1, quests);

for (const title of ['Sisihkan 10%', 'Cek 3 langganan']) {
  await cdp.evaluate(`(() => {
    const cards = [...document.querySelectorAll('.study-quest-card')];
    const target = cards.find((c) => c.textContent.includes(${JSON.stringify(title)}));
    if (target) target.querySelector('button').click();
    return true;
  })()`);
  await sleep(120);
}
const claimedQuests = await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  return {
    claims: raw.quests.claims.map((c) => c.id),
    xp: raw.game.xp,
    headerXp: document.querySelector('#stat-xp').textContent,
    done: document.querySelectorAll('.study-quest-card.is-done').length
  };
})()`);
check(
  'claiming two quests adds 5 XP each',
  claimedQuests.xp === 10 && claimedQuests.claims.length === 2 && claimedQuests.done === 2,
  claimedQuests
);
check(
  'header XP updates after quest claims',
  claimedQuests.headerXp === '10',
  claimedQuests.headerXp
);

/* Simulator cicilan (F9): tanpa bunga default, tidak disimpan, error bukan NaN. */
await cdp.goto('/belajar.html?tool=cicilan');
const simReady = await cdp.evaluate(`(() => ({
  heading: (document.querySelector('#study-root h1') || {}).textContent || '',
  fields: document.querySelectorAll('.sim-field input').length,
  price: document.querySelector('#sim-price').value,
  rate: document.querySelector('#sim-rate').value,
  admin: document.querySelector('#sim-admin').value,
  note: document.querySelector('#study-root').textContent
}))()`);
check(
  'simulator renders with empty inputs and no default rate',
  simReady.heading === 'Simulator cicilan paylater' &&
    simReady.fields === 4 &&
    simReady.price === '' &&
    simReady.rate === '' &&
    simReady.admin === '',
  simReady
);
check(
  'simulator states the flat-interest caveat',
  simReady.note.includes('bunga flat') && simReady.note.includes('penyedia asli'),
  simReady.note.slice(0, 120)
);

await cdp.evaluate(`document.querySelector('.sim-form button[type="submit"]').click()`);
await sleep(100);
const simEmpty = await cdp.evaluate(`(() => ({
  error: (document.querySelector('.sim-error') || {}).textContent || '',
  result: !!document.querySelector('.sim-result'),
  nan: document.querySelector('#study-root').textContent.includes('NaN')
}))()`);
check(
  'simulator rejects empty input with messages, not NaN',
  simEmpty.error.length > 0 && !simEmpty.result && !simEmpty.nan,
  simEmpty
);

await cdp.evaluate(`(() => {
  const set = (id, value) => {
    const input = document.getElementById(id);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  set('sim-price', '1000000');
  set('sim-tenor', '12');
  set('sim-rate', '2');
  set('sim-admin', '50000');
  document.querySelector('.sim-form button[type="submit"]').click();
  return true;
})()`);
await sleep(150);
const simResult = await cdp.evaluate(`(() => ({
  text: (document.querySelector('.sim-result') || {}).textContent || '',
  keys: Object.keys(localStorage)
}))()`);
check(
  'simulator computes monthly, total, cash diff and budget share',
  simResult.text.includes('Rp 107.500') &&
    simResult.text.includes('Rp 1.290.000') &&
    simResult.text.includes('Rp 290.000') &&
    simResult.text.includes('3%'),
  simResult.text
);
check(
  'simulator does not save to storage',
  simResult.keys.length === 1 && simResult.keys[0] === 'budget-hp.v1',
  simResult.keys
);

await cdp.goto('/belajar.html?id=paylater');
const paylaterLink = await cdp.evaluate(`(() => {
  const link = document.querySelector('.study-tool-link');
  return {
    href: link ? link.getAttribute('href') : '',
    text: link ? link.textContent : ''
  };
})()`);
check(
  'paylater lesson links to the simulator',
  paylaterLink.href.includes('tool=cicilan') && paylaterLink.text.length > 0,
  paylaterLink
);
await cdp.goto('/belajar.html?id=dana-darurat');
const noToolLink = await cdp.evaluate(`!!document.querySelector('.study-tool-link')`);
check('other lessons do not link to the simulator', noToolLink === false);

const lessonSources = await cdp.evaluate(`(() => {
  const d = document.querySelector('.study-sources');
  return { shown: !!d, items: d ? d.querySelectorAll('li').length : 0, text: d ? d.textContent : '' };
})()`);
check(
  'lesson shows its sources',
  lessonSources.shown &&
    lessonSources.items === LESSONS.find((l) => l.id === 'dana-darurat').source.length &&
    lessonSources.text.includes('Khan'),
  lessonSources
);

/* Hasil post-test tetap bisa dibuka lagi setelah halaman dimuat ulang. */
await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  raw.learning.post = { score: 70, correct: 7, total: 10, answers: {}, takenAt: raw.learning.pre.takenAt };
  localStorage.setItem('budget-hp.v1', JSON.stringify(raw));
  return true;
})()`);
await cdp.goto('/belajar.html?quiz=post');
const storedPost = await cdp.evaluate(`(() => ({
  text: document.querySelector('#study-root').textContent,
  keys: document.querySelectorAll('.study-answer-card').length
}))()`);
check(
  'stored post-test shows pre, post, diff and key',
  storedPost.text.includes('Skor pre-test') &&
    storedPost.text.includes('Selisih') &&
    storedPost.keys === 10,
  storedPost.keys
);

/* Post-test dengan jawaban tercatat: jawaban Anda, benar/salah, dan tautan materi. */
await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  const answers = {};
  for (let i = 1; i <= 10; i++) answers['q' + String(i).padStart(2, '0')] = 0;
  raw.learning.post.answers = answers;
  localStorage.setItem('budget-hp.v1', JSON.stringify(raw));
  return true;
})()`);
await cdp.goto('/belajar.html?quiz=post');
const reviewed = await cdp.evaluate(`(() => ({
  mine: document.querySelectorAll('.study-answer-mine').length,
  wrong: document.querySelectorAll('.study-answer-card.is-wrong').length,
  right: document.querySelectorAll('.study-answer-card.is-right').length,
  links: [...document.querySelectorAll('.study-answer-card.is-wrong .study-answer-lesson')]
    .filter((a) => a.getAttribute('href').includes('id=')).length
}))()`);
check(
  'post-test review shows your answer and right or wrong',
  reviewed.mine === 10 && reviewed.wrong + reviewed.right === 10 && reviewed.wrong > 0,
  reviewed
);
check(
  'wrong answers link to a lesson on the same topic',
  reviewed.links >= reviewed.wrong,
  reviewed
);

/* Pilihan diacak, tapi nilai tiap input tetap indeks pilihan asli. */
await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  raw.learning.post = null;
  localStorage.setItem('budget-hp.v1', JSON.stringify(raw));
  return true;
})()`);
await cdp.goto('/belajar.html?quiz=post');
const shuffledForm =
  await cdp.evaluate(`(() => [...document.querySelectorAll('.study-question')].every((q) => {
  const values = [...q.querySelectorAll('input')].map((i) => Number(i.value)).sort((a, b) => a - b);
  return values.length > 1 && values.every((v, i) => v === i);
}))()`);
check('shuffled options keep their original answer index', shuffledForm === true);

/* Mobile layout: rail is off-canvas, tabs are the navigation. */
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true
});
await cdp.goto('/index.html');
const mobile = await cdp.evaluate(`(() => ({
  rail: getComputedStyle(document.querySelector('.rail')).display,
  tabs: getComputedStyle(document.querySelector('.tabs')).display,
  tabsAtTop: (() => {
    const t = document.querySelector('.tabs').getBoundingClientRect();
    const m = document.querySelector('.meta').getBoundingClientRect();
    return t.top > m.top;
  })(),
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
}))()`);
check('mobile hides the week rail', mobile.rail === 'none', mobile.rail);
check('mobile shows the tabs', mobile.tabs === 'grid', mobile.tabs);
check('mobile tabs sit under the stats', mobile.tabsAtTop === true);
check('mobile has no horizontal overflow', mobile.overflow <= 1, mobile.overflow);

const shot = await cdp.send('Page.captureScreenshot', {
  format: 'png',
  captureBeyondViewport: true
});
writeFileSync(join(OUTPUT, 'mobile.png'), Buffer.from(shot.data, 'base64'));

await cdp.goto('/belajar.html');
const studyMobile = await cdp.evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  cards: document.querySelectorAll('.study-card').length,
  profile: !!document.querySelector('.study-profile')
}))()`);
check(
  'belajar has no horizontal overflow on mobile',
  studyMobile.overflow <= 1,
  studyMobile.overflow
);
check(
  'belajar still lists lessons on mobile',
  studyMobile.cards === LESSONS.length,
  studyMobile.cards
);
check('belajar keeps the profile summary on mobile', studyMobile.profile === true);

await cdp.goto('/settings.html');
const settingsMobile = await cdp.evaluate(`(() => {
  const ics = document.querySelector('#settings-ics').getBoundingClientRect();
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    icsFits: ics.right <= window.innerWidth + 1 && ics.left >= -1
  };
})()`);
check(
  'settings has no horizontal overflow on mobile',
  settingsMobile.overflow <= 1 && settingsMobile.icsFits,
  settingsMobile
);

await cdp.goto('/week.html');
const weekMobile = await cdp.evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  coachCards: document.querySelectorAll('#coach .coach-card').length
}))()`);
check(
  'week coach has no horizontal overflow on mobile',
  weekMobile.overflow <= 1 && weekMobile.coachCards >= 1,
  weekMobile
);

await cdp.goto('/belajar.html?tool=cicilan');
await cdp.evaluate(`(() => {
  const set = (id, value) => {
    const input = document.getElementById(id);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  set('sim-price', '1000000');
  set('sim-tenor', '12');
  set('sim-rate', '2');
  set('sim-admin', '50000');
  document.querySelector('.sim-form button[type="submit"]').click();
  return true;
})()`);
await sleep(120);
const simMobile = await cdp.evaluate(`(() => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  result: !!document.querySelector('.sim-result')
}))()`);
check(
  'simulator result has no horizontal overflow on mobile',
  simMobile.overflow <= 1 && simMobile.result,
  simMobile
);

/* Small phones (320px): every new page still avoids sideways scroll. */
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 320,
  height: 640,
  deviceScaleFactor: 2,
  mobile: true
});
const narrow = {};
for (const path of [
  '/index.html',
  '/week.html',
  '/belajar.html',
  '/belajar.html?tool=cicilan',
  '/settings.html'
]) {
  await cdp.goto(path);
  narrow[path] = await cdp.evaluate(
    `document.documentElement.scrollWidth - document.documentElement.clientWidth`
  );
}
const narrowOverflow = Object.entries(narrow).filter(([, v]) => v > 1);
check('no horizontal overflow at 320px on all views', narrowOverflow.length === 0, narrowOverflow);

/* Desktop 1024px: the nav tabs remain visible and nothing overflows. */
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 1024,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false
});
await cdp.goto('/index.html');
const desktop1024 = await cdp.evaluate(`(() => ({
  tabs: getComputedStyle(document.querySelector('.tabs')).display,
  links: [...document.querySelectorAll('.tabs a')].map((a) => a.textContent),
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  headerOverflow: document.querySelector('.top').scrollWidth - document.querySelector('.top').clientWidth
}))()`);
check(
  '1024px desktop keeps all four nav links visible',
  desktop1024.tabs === 'flex' &&
    desktop1024.links.length === 4 &&
    desktop1024.overflow <= 1 &&
    desktop1024.headerOverflow <= 1,
  desktop1024
);

await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false
});
await cdp.goto('/index.html');
const desktopShot = await cdp.send('Page.captureScreenshot', {
  format: 'png',
  captureBeyondViewport: true
});
writeFileSync(join(OUTPUT, 'desktop.png'), Buffer.from(desktopShot.data, 'base64'));

/* Import backup lama lewat UI: file Fase 1 (tanpa learning/notif/quests/profile). */
const [yy, mm] = seed.mk.split('-').map(Number);
const prevMonth = new Date(yy, mm - 2, 1);
const prevKey = prevMonth.getFullYear() + '-' + String(prevMonth.getMonth() + 1).padStart(2, '0');
const legacyPath = join(OUTPUT, 'legacy-backup.json');
writeFileSync(
  legacyPath,
  JSON.stringify(
    {
      version: 1,
      settings: { startDate: seed.today, budgets: { [seed.mk]: 1000000 } },
      transactions: [
        {
          id: 'legacy-1',
          amount: 50000,
          category: 'food',
          note: 'warung lama',
          date: seed.today,
          regretTag: 'worth',
          createdAt: 1
        }
      ],
      game: { xp: 120, streak: 2, longestStreak: 3, lastProcessedMonth: prevKey }
    },
    null,
    2
  )
);
await cdp.send('DOM.enable');
const dom = await cdp.send('DOM.getDocument', { depth: 1 });
const fileInput = await cdp.send('DOM.querySelector', {
  nodeId: dom.root.nodeId,
  selector: '#import-file'
});
await cdp.send('DOM.setFileInputFiles', { nodeId: fileInput.nodeId, files: [legacyPath] });
await sleep(700);
const imported = await cdp.evaluate(`(() => {
  const raw = JSON.parse(localStorage.getItem('budget-hp.v1'));
  return {
    txs: raw.transactions.length,
    txId: raw.transactions[0] && raw.transactions[0].id,
    learning: raw.learning && raw.learning.pre === null && raw.learning.post === null,
    notif: raw.notif && raw.notif.enabled.hp === true && raw.notif.reminderTime === '20:00',
    quests: raw.quests && Array.isArray(raw.quests.claims),
    profile: raw.profile,
    xp: raw.game.xp,
    hp: document.querySelector('#hp-num span').textContent,
    status: document.querySelector('#status').textContent
  };
})()`);
check(
  'legacy backup import via file restores data and adds defaults',
  imported.txs === 1 &&
    imported.txId === 'legacy-1' &&
    imported.learning === true &&
    imported.notif === true &&
    imported.quests === true &&
    imported.profile === null &&
    imported.xp === 120,
  imported
);
check(
  'legacy backup import refreshes the board',
  imported.hp === '950.000' && imported.status.includes('Impor selesai'),
  { hp: imported.hp, status: imported.status }
);

check('no runtime errors in the console', runtimeErrors.length === 0, runtimeErrors);

console.log(failures.length ? `\n${failures.length} failure(s)` : '\nall smoke checks passed');
process.exit(failures.length ? 1 : 0);
