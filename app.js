/* ============================================================
   UNI-PAY MW  |  app.js  |  v4
   PayChangu Payment Links Integration
   ─────────────────────────────────────────────────────────
   Three live payment links from PayChangu:
     Union Fee   → https://pay.paychangu.com/SC-xaBFUJ
     Tuition Fee → https://pay.paychangu.com/SC-ItNQk6
     Library Fee → https://pay.paychangu.com/SC-gcgx5f

   Flow:
     1. Student looks up invoice (by invoice no. or reg no.)
     2. Student selects which fee to pay
     3. App saves context to localStorage, redirects to PayChangu
     4. PayChangu processes payment, redirects back with ?status=successful
     5. App detects return, saves transaction, shows receipt
     6. Student can print/download receipt at any time
============================================================ */

/* ── Helpers ─────────────────────────────────────────── */
const $  = id => document.getElementById(id);
const fmw = n  => 'MWK ' + Number(n).toLocaleString('en', { maximumFractionDigits: 0 });
const fdt = s  => s ? new Date(s).toLocaleString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
}) : '—';

/* Stable djb2 password hash — never change this */
// WARNING: This is a simple, non-secure hashing function for demo purposes only.
// DO NOT use this for storing real user passwords in a production environment.
// Use a strong, salted, and iterated hashing algorithm like Argon2 or bcrypt.
const hp = p => {
  let h = 5381;
  for (let i = 0; i < p.length; i++) h = Math.imul(h, 33) ^ p.charCodeAt(i);
  return (h >>> 0).toString(16);
};

const uid = () => 'UPAY-' + Date.now().toString(36).toUpperCase() +
                  Math.random().toString(36).slice(2, 6).toUpperCase();

/* ── PayChangu payment links ─────────────────────────── */
const PC_LINKS = {
  tuition: {
    url:         'https://pay.paychangu.com/SC-ItNQk6',
    label:       'Tuition Fee',
    description: 'Tuition, Examination, Accommodation & Medical',
    icon:        '',
    color:       '#00c9a7',
    keys:        ['Tuition', 'Examination', 'Accommodation', 'Medical']
  },
  library: {
    url:         'https://pay.paychangu.com/SC-gcgx5f',
    label:       'Library Fee',
    description: 'Library access and resource fee',
    icon:        '',
    color:       '#4da6ff',
    keys:        ['Library']
  },
  union: {
    url:         'https://pay.paychangu.com/SC-xaBFUJ',
    label:       'Union Fee',
    description: 'Student union, sports and recreation',
    icon:        '',
    color:       '#f5a623',
    keys:        ['Union & Sports', 'Sports', 'Union']
  }
};

/* ── App Data (moved from index.html) ────────────────── */
const UP_UNIS = [
  {id:"unima",  name:"University of Malawi",                                       short:"UNIMA"},
  {id:"mzuni",  name:"Mzuzu University",                                           short:"MZUNI"},
  {id:"luanar", name:"Lilongwe University of Agriculture and Natural Resources",   short:"LUANAR"},
  {id:"must",   name:"Malawi University of Science and Technology",                short:"MUST"},
  {id:"cunima", name:"Catholic University of Malawi",                              short:"CUNIMA"},
  {id:"unilia", name:"University of Livingstonia",                                 short:"UNILIA"}
];
const UP_INVOICES = [
  {id:"INV-2025-001234",reg:"CS/21/034",  uni:"unima", studentName:"Chisomo Banda",   desc:"2024/25 AY – Semester 1",programme:"BSc Computer Science",       ay:"2024/2025",sem:"Semester 1",fees:{"Tuition":320000,"Accommodation":85000,"Medical":15000,"Library":5000,"Union & Sports":8000,"Examination":12000},total:445000,due:"2025-09-30"},
  {id:"INV-2025-002567",reg:"LAW/20/011", uni:"unima", studentName:"Thandeka Phiri",  desc:"2024/25 AY – Semester 1",programme:"Bachelor of Laws (LLB)",       ay:"2024/2025",sem:"Semester 1",fees:{"Tuition":380000,"Accommodation":90000,"Medical":15000,"Library":5000,"Union & Sports":8000,"Examination":12000},total:510000,due:"2025-09-30"},
  {id:"INV-2025-003890",reg:"MED/22/007", uni:"must",  studentName:"Kondwani Mwale", desc:"2024/25 AY – Semester 1",programme:"MBChB Medicine & Surgery",      ay:"2024/2025",sem:"Semester 1",fees:{"Tuition":550000,"Accommodation":95000,"Medical":20000,"Library":8000,"Union & Sports":10000,"Examination":17000},total:700000,due:"2025-09-30"},
  {id:"INV-2025-004123",reg:"AGR/23/045", uni:"luanar",studentName:"Mercy Chirwa",   desc:"2024/25 AY – Semester 1",programme:"Bachelor of Agriculture",        ay:"2024/2025",sem:"Semester 1",fees:{"Tuition":290000,"Accommodation":75000,"Medical":12000,"Library":5000,"Union & Sports":6000,"Examination":10000},total:398000,due:"2025-09-30"},
  {id:"INV-2025-005678",reg:"NUR/21/019", uni:"mzuni", studentName:"Grace Tembo",    desc:"2024/25 AY – Semester 2",programme:"BSc Nursing",                    ay:"2024/2025",sem:"Semester 2",fees:{"Tuition":300000,"Accommodation":80000,"Medical":15000,"Library":5000,"Union & Sports":8000,"Examination":12000},total:420000,due:"2026-02-28"},
  {id:"INV-2025-006789",reg:"ENG/22/028", uni:"cunima",studentName:"Patrick Nkhoma", desc:"2024/25 AY – Semester 1",programme:"BEng Civil Engineering",         ay:"2024/2025",sem:"Semester 1",fees:{"Tuition":410000,"Accommodation":88000,"Medical":15000,"Library":6000,"Union & Sports":8000,"Examination":13000},total:540000,due:"2025-09-30"},
  {id:"INV-2025-007890",reg:"EDU/20/056", uni:"unilia",studentName:"Stella Gondwe",  desc:"2024/25 AY – Semester 1",programme:"BEd Primary Education",          ay:"2024/2025",sem:"Semester 1",fees:{"Tuition":250000,"Accommodation":65000,"Medical":10000,"Library":4000,"Union & Sports":6000,"Examination":9000},total:344000,due:"2025-09-30"},
  {id:"INV-2025-008901",reg:"BUS/21/088", uni:"unima", studentName:"Dalitso Kapito", desc:"2024/25 AY – Semester 2",programme:"BSc Business Administration",    ay:"2024/2025",sem:"Semester 2",fees:{"Tuition":310000,"Accommodation":82000,"Medical":14000,"Library":5000,"Union & Sports":7000,"Examination":11000},total:429000,due:"2026-02-28"}
];

/* ── DB version — bump to reset stale localStorage ──── */
const DB_VER = 'upay_v4';

/* ── localStorage helpers ────────────────────────────── */
const LS = {
  get: k  => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k,v) => localStorage.setItem(k, JSON.stringify(v)),
  del: k  => localStorage.removeItem(k)
};

function ensureDB() {
  if (localStorage.getItem('up_db_ver') !== DB_VER) {
    ['up_students','up_tx','up_invoices','up_pending','up_last_rcpt'].forEach(k => localStorage.removeItem(k));
    sessionStorage.clear();
    localStorage.setItem('up_db_ver', DB_VER);
  }
}

const getStu  = ()  => LS.get('up_students') || [];
const getTx   = ()  => LS.get('up_tx')       || [];
const getInvs = ()  => LS.get('up_invoices') || UP_INVOICES;
const getLinks= ()  => LS.get('up_links')    || [];
const saveStu = d   => LS.set('up_students', d);
const saveTx  = d   => LS.set('up_tx', d);
const saveInvs= d   => LS.set('up_invoices', d);
const saveLinks= d  => LS.set('up_links', d);

const getSess = ()  => { try { return JSON.parse(sessionStorage.getItem('up_sess')); } catch { return null; } };
const setSess = u   => sessionStorage.setItem('up_sess', JSON.stringify(u));
const delSess = ()  => sessionStorage.removeItem('up_sess');

/* ── App state ───────────────────────────────────────── */
const A = {
  user:   null,   // logged-in user
  inv:    null,   // current invoice object
  lt:     'invoice', // lookup type
  timer:  null,
  history: [],
  current: null,
  charts: {}, // To hold chart instances
  cap: 0      // Current captcha answer
};

/* ── Toast notification ──────────────────────────────── */
function toast(msg, type = 'info') {
  const el = $('toast');
  const ic = { success: '', error: '', info: '' };
  el.className = 'toast toast-' + type;
  el.textContent = (ic[type] || '') + msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 4500);
}

/* ── Screen / panel navigation ───────────────────────── */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('screen-' + id).classList.add('active');
}

function go(panel, isBack = false) {
  if (!isBack && A.current && A.current !== panel) {
    A.history.push(A.current);
  }
  A.current = panel;
  
  const backBtn = $('back-btn');
  const mBackBtn = $('m-back-btn');
  if (backBtn)  backBtn.style.display  = A.history.length > 0 ? 'flex' : 'none';
  if (mBackBtn) mBackBtn.style.display = A.history.length > 0 ? 'flex' : 'none';

  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  const el = $('p-' + panel);
  if (el) el.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n =>
    n.classList.toggle('active', n.dataset.panel === panel)
  );
  if (panel === 'dashboard') loadDashboard();
  if (panel === 'history')   loadHistory();
  if (panel === 'adash')     loadAdash();
  if (panel === 'atx')       loadAtx();
  if (panel === 'astudents') loadAstudents();
  if (panel === 'alinks')    loadAlinks();
  if (panel === 'links')     loadLinks();
  if (panel === 'settings')  loadSettings();
  closeSidebar();
}

function goBack() {
  if (A.history.length > 0) {
    const prev = A.history.pop();
    go(prev, true);
  }
}

/* ── Sidebar ─────────────────────────────────────────── */
function toggleSidebar() { $('sidebar').classList.contains('open') ? closeSidebar() : openSidebar(); }
function openSidebar()   { $('sidebar').classList.add('open');    $('sb-overlay').classList.add('active'); }
function closeSidebar()  { $('sidebar').classList.remove('open'); $('sb-overlay').classList.remove('active'); }

/* ── Session timer (30 min inactivity logout) ─────────── */
function resetTimer() {
  clearTimeout(A.timer);
  A.timer = setTimeout(() => {
    toast('Session expired — signing out.', 'info');
    setTimeout(doLogout, 2000);
  }, 30 * 60 * 1000);
}

/* ── Uni helpers ─────────────────────────────────────── */
function uniName(id)  { return (UP_UNIS || []).find(u => u.id === id)?.name  || id; }
function uniShort(id) { return (UP_UNIS || []).find(u => u.id === id)?.short || id; }

/* ============================================================
   BOOT — first function that runs
   Hides loader immediately, then sets up app
============================================================ */
function boot() {
  /* 0. wipe stale data */
  ensureDB();

  /* 1. hide loader — instant, no network wait */
  $('loader').style.display = 'none';

  /* 2. seed data into false cloud (Local DB) */
  seedDatabase();

  /* 3. populate university dropdowns */
  fillUniDropdowns();

  /* 4. card input formatting */
  const pcn = $('card-number');
  const pce = $('card-expiry');
  if (pcn) pcn.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim().slice(0, 19);
  });
  if (pce) pce.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').replace(/^(\d{2})(\d)/, '$1/$2').slice(0, 5);
  });

  /* 5. check for PayChangu return URL
        PayChangu hosted links redirect back with:
          ?status=successful&tx_ref=...&transaction_id=...
        We also support a manual ?up_confirm=1 fallback for
        cases where the redirect doesn't fire cleanly.          */
  const params = new URLSearchParams(window.location.search);
  const status = params.get('status');
  const txRef  = params.get('tx_ref') ||
                 params.get('transaction_id') ||
                 params.get('trxref') ||
                 ('PC-' + Date.now());

  const isReturn  = status === 'successful' || status === 'success' || status === 'completed';
  const isManual  = params.get('up_confirm') === '1';
  const isGuest   = params.get('guest_pay') === '1';

  if (isReturn || isManual) {
    /* Clean URL immediately */
    history.replaceState({}, '', window.location.pathname);

    const pend = LS.get('up_pending');
    
    /* Handle Guest Return */
    if (isGuest && pend) {
      finalizeGuest(txRef, pend);
      return;
    }

    if (pend && pend.user && pend.inv) {
      A.user   = pend.user;
      A.inv    = pend.inv;
      setSess(A.user);
      startApp();
      /* Short delay so app shell renders first */
      setTimeout(() => finalisePayment(txRef, pend), 400);
      return;
    }
  }

  /* 5b. Check for Shared Payment Link (Guest Mode) */
  if (params.get('pay_req') === '1') {
    const details = {
      name: params.get('n'),
      reg:  params.get('r'),
      desc: params.get('d'),
      amt:  Number(params.get('a')),
      uni:  params.get('u')
    };
    loadGuestPay(details);
    return;
  }

  /* 6. resume saved session */
  const saved = getSess();
  if (saved) { A.user = saved; startApp(); return; }

  /* 7. show login */
  showScreen('auth');
}

function seedDatabase() {
  /* 1. Invoices: Seed static data into LocalStorage so it persists and is editable */
  if (!LS.get('up_invoices')) {
    LS.set('up_invoices', UP_INVOICES);
  }

  /* 2. Students: Ensure demo account exists */
  const stus = LS.get('up_students') || [];
  if (!stus.find(s => s.email === 'chisomo@student.mw')) {
    stus.push({
      id: 'STU0001', name: 'Chisomo Banda', reg: 'CS/21/034',
      uni: 'unima',  email: 'chisomo@student.mw',
      phone: '+265991234567', pw: hp('demo123'), verified: true,
      active: true,
      created: new Date().toISOString()
    });
    LS.set('up_students', stus);
  }

  /* 3. Ensure other collections are initialized */
  if (!LS.get('up_tx'))    LS.set('up_tx', []);
  if (!LS.get('up_links')) LS.set('up_links', []);
}

function fillUniDropdowns() {
  const unis = UP_UNIS || [];
  ['reg-uni', 'inv-uni'].forEach(id => {
    const sel = $(id);
    if (!sel) return;
    unis.forEach(u => {
      const o = document.createElement('option');
      o.value = u.id;
      o.textContent = u.short + ' – ' + u.name;
      sel.appendChild(o);
    });
  });
}

function startApp() {
  const u = A.user;
  $('sb-name').textContent  = u.name;
  $('sb-role').textContent  = u.role === 'admin' ? 'Administrator' : uniShort(u.uni);
  
  /* Render Avatar */
  const avEl = $('sb-avatar');
  avEl.innerHTML = ''; 
  if (u.avatar) avEl.innerHTML = `<img src="${u.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  else avEl.textContent = u.name.charAt(0).toUpperCase();

  $('student-nav').style.display = u.role === 'admin' ? 'none' : 'block';
  $('admin-nav').style.display   = u.role === 'admin' ? 'block' : 'none';
  showScreen('app');
  document.addEventListener('click', resetTimer);
  resetTimer();

  /* Lock Invoice Lookup University for Students */
  if (u.role === 'student') {
    const uniSel = $('inv-uni');
    if (uniSel) {
      uniSel.value = u.uni;
      uniSel.disabled = false;
    }
    /* Default to searching by Registration Number for students */
    setLookupType('reg');
  }

  /* restore last receipt if any, and if it belongs to current user */
  const lr = LS.get('up_last_rcpt');
  if (lr && lr.stuId === u.id) {
    fillReceipt(lr);
  } else if (lr) {
    // Clean up last receipt if it belongs to another user
    LS.del('up_last_rcpt');
  }

  u.role === 'admin' ? go('adash') : go('dashboard');
}

/* ── Captcha Generator ───────────────────────────────── */
function genCaptcha() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  A.cap = code;

  const el = $('cap-q');
  if (el) el.textContent = code;
  
  const inp = $('cap-ans');
  if (inp) inp.value = '';
}

/* ============================================================
   AUTH
============================================================ */
function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((b, i) =>
    b.classList.toggle('active', (i === 0 && tab === 'login') || (i === 1 && tab === 'register'))
  );
  $('form-login').classList.toggle('active',    tab === 'login');
  $('form-register').classList.toggle('active', tab === 'register');
  $('form-verify').classList.toggle('active',   tab === 'verify');
  
  if (tab === 'login') genCaptcha();
}

function fillDemo(role) {
  if (role === 'student') {
    $('login-email').value = 'chisomo@student.mw';
    $('login-pw').value    = 'demo123';
  } else {
    $('login-email').value = 'admin@unipay.mw';
    $('login-pw').value    = 'admin123';
  }
  toast('Demo credentials filled!', 'info');
}

function doLogin(e) {
  e.preventDefault();
  const email = $('login-email').value.trim().toLowerCase();
  const pw    = $('login-pw').value;

  /* Captcha check */
  const ans = $('cap-ans').value.trim().toUpperCase();
  if (ans !== A.cap) {
    toast('Incorrect security code.', 'error');
    genCaptcha();
    return;
  }

  /* admin hard-coded check */
  if (email === 'admin@unipay.mw' && pw === 'admin123') {
    A.user = { role: 'admin', name: 'Administrator', email, id: 'ADMIN' };
    setSess(A.user); startApp(); return;
  }

  /* student lookup */
  const stus = getStu();
  const stu  = stus.find(s => s.email === email && s.pw === hp(pw));

  if (!stu) { toast('Invalid email or password.', 'error'); return; }
  if (stu.verified === false) { toast('Please verify your account first.', 'error'); switchAuthTab('verify'); $('verify-email-display').textContent = email; return; }
  
  if (stu.active === false) {
    if (!confirm('Your account is currently deactivated. Would you like to reactivate it and sign in?')) {
      toast('Account remains deactivated.', 'error'); return;
    }
    stu.active = true;
    saveStu(stus);
    toast('Welcome back! Account reactivated.', 'success');
  }

  A.user = { role: 'student', ...stu };
  setSess(A.user); startApp();
}

function doRegister(e) {
  e.preventDefault();
  const email = $('reg-email').value.trim().toLowerCase();
  const stus  = getStu();
  if (stus.find(s => s.email === email)) { toast('Email already registered.', 'error'); return; }

  const stu = {
    id:      'STU' + String(stus.length + 1).padStart(4, '0'),
    name:    $('reg-name').value.trim(),
    reg:     $('reg-regno').value.trim(),
    uni:     $('reg-uni').value,
    email,
    phone:   $('reg-phone').value.trim(),
    pw:      hp($('reg-pw').value),
    verified: false,
    active:  true,
    vCode:   '123456', // MOCK: For demo, code is static. In production, generate a random code and send via email.
    created: new Date().toISOString()
  };
  stus.push(stu); saveStu(stus);
  
  toast('Confirmation code sent: 123456', 'info'); // Show code for demo purposes
  $('verify-email-display').textContent = email;
  switchAuthTab('verify');
}

function doVerify(e) {
  e.preventDefault();
  const code  = $('verify-code').value.trim();
  const email = $('verify-email-display').textContent;
  const stus  = getStu();
  const idx   = stus.findIndex(s => s.email === email);

  if (idx === -1) { toast('Account not found.', 'error'); switchAuthTab('register'); return; }
  if (stus[idx].vCode !== code) { toast('Invalid verification code.', 'error'); return; }

  stus[idx].verified = true;
  saveStu(stus);
  toast('Account verified! Please sign in.', 'success');
  switchAuthTab('login');
  $('login-email').value = email;
}

function doLogout() {
  A.user = null; A.inv = null;
  A.history = []; A.current = null;
  clearTimeout(A.timer);
  delSess();
  LS.del('up_last_rcpt'); // Clear last viewed receipt on logout

  /* Unlock university dropdown */
  const uniSel = $('inv-uni');
  if (uniSel) uniSel.disabled = false;

  showScreen('auth');
  switchAuthTab('login'); // Reset to login tab and regenerate captcha
  toast('Signed out.', 'info');
}

/* ============================================================
   DASHBOARD
============================================================ */
function loadDashboard() {
  const u = A.user;
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  $('dash-welcome').textContent = `${greet}, ${u.name.split(' ')[0]}`;
  $('dash-uni').textContent     = uniShort(u.uni) || '—';

  const txs   = getTx().filter(t => t.stuId === u.id);
  const total = txs.reduce((s, t) => s + t.grand, 0);
  $('dash-total').textContent = fmw(total);
  $('dash-count').textContent = txs.length;

  /* Spending Chart */
  if (A.charts.stu) { A.charts.stu.destroy(); A.charts.stu = null; }
  const chartCard = $('dash-chart-card');

  if (txs.length > 0 && chartCard && typeof Chart !== 'undefined') {
    chartCard.style.display = 'block';
    const fees = {};
    txs.forEach(t => { const k = t.feeType || 'Other'; fees[k] = (fees[k] || 0) + t.amount; });
    
    const ctx = $('stu-chart').getContext('2d');
    A.charts.stu = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(fees),
        datasets: [{
          data: Object.values(fees),
          backgroundColor: ['#00c9a7', '#4da6ff', '#f5a623', '#ff6b6b', '#a855f7', '#6366f1'],
          borderColor: '#0e1c34',
          borderWidth: 4,
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { color: '#8ba3be', usePointStyle: true, font: {size:11}, padding: 20 } },
          tooltip: {
            backgroundColor: '#0e1c34', bodyColor: '#e2eaf4', borderColor: 'rgba(100,180,255,0.2)', borderWidth: 1, padding: 10,
            callbacks: { label: c => ` ${c.label}: ${fmw(c.parsed)}` }
          }
        },
        layout: { padding: { left: 10, right: 10 } },
        cutout: '75%'
      }
    });
  } else if (chartCard) { chartCard.style.display = 'none'; }

  const tbody = $('dash-tbody');
  if (!txs.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><span></span><p>No transactions yet — pay your first invoice!</p></div></td></tr>';
    return;
  }
  tbody.innerHTML = [...txs].reverse().slice(0, 5).map(txRow).join('');
}

function txRow(t) {
  return `<tr onclick="viewHistoryReceipt('${t.id}')" title="Click to view receipt">
    <td class="primary mono small">${t.id}</td>
    <td class="small">${t.feeType || t.desc || '—'}</td>
    <td class="mono teal">${fmw(t.grand)}</td>
    <td>${t.method || 'PayChangu'}</td>
    <td class="small">${fdt(t.ts)}</td>
    <td><span class="badge badge-ok">Paid</span></td>
  </tr>`;
}

/* ============================================================
   INVOICE LOOKUP
============================================================ */
function setLookupType(type) {
  A.lt = type;
  $('toggle-inv').classList.toggle('active', type === 'invoice');
  $('toggle-reg').classList.toggle('active', type === 'reg');
  const inv = type === 'invoice';
  $('lookup-label').textContent = inv ? 'Invoice Number' : 'Registration / Student Number';
  $('lookup-input').placeholder = inv ? 'e.g. INV-2025-001234' : 'e.g. CS/21/034';
  $('lookup-hint').textContent  = inv
    ? 'Enter the invoice number from your fee statement.'
    : 'Enter your student registration number e.g. CS/21/034.';

  /* Auto-fill Reg Number for logged-in students to show balance immediately */
  const inp = $('lookup-input');
  if (type === 'reg' && A.user && A.user.role === 'student') {
    inp.value = A.user.reg;
  } else {
    inp.value = '';
  }
}

function setStep(n) {
  for (let i = 1; i <= 4; i++) {
    const dot  = $('step-' + i);
    const lbl  = $('step-lbl-' + i);
    const line = $('step-line-' + i);
    if (!dot) continue;
    dot.className   = 'step-dot' + (i < n ? ' done' : i === n ? ' active' : '');
    dot.textContent = i < n ? '✓' : i;
    if (lbl)  lbl.className  = 'step-label' + (i === n ? ' active' : '');
    if (line) line.className = 'step-line'   + (i <= n ? ' done' : '');
  }
}

function lookupInvoice() {
  const uniId = $('inv-uni').value;
  const val   = $('lookup-input').value.trim();
  if (!uniId) { toast('Please select a university.', 'error'); return; }

  if (!val)   { toast('Please enter a lookup value.', 'error'); return; }

  const invs = getInvs();
  const inv  = A.lt === 'invoice'
    ? invs.find(x => x.id.toUpperCase()  === val.toUpperCase() && x.uni === uniId)
    : invs.find(x => x.reg.toUpperCase() === val.toUpperCase() && x.uni === uniId);

  if (!inv) { toast('No invoice found. Check the university and number entered.', 'error'); return; }

  /* Check if all fees are paid */
  const paidKeys = getPaidFeeKeys(inv.id);
  const allKeys  = Object.keys(inv.fees);
  if (paidKeys.length >= allKeys.length) {
    toast('All fees on this invoice have been paid!', 'info');
  }

  const fee   = Math.round(inv.total * 0.0045);
  A.inv = { ...inv, uniName: uniName(inv.uni), unipayFee: fee, grand: inv.total + fee };

  renderInvoiceDetails(A.inv);
  $('step-lookup').style.display  = 'none';
  $('step-details').style.display = 'block';
  setStep(2);
}

/* Return fee keys that have already been paid for this invoice */
function getPaidFeeKeys(invId) {
  return getTx()
    .filter(t => t.invId === invId && t.stuId === (A.user?.id))
    .map(t => t.feeType);
}

function renderInvoiceDetails(inv) {
  $('inv-d-name').textContent   = inv.studentName;
  $('inv-d-uni').textContent    = inv.uniName;
  $('inv-d-prog').textContent   = inv.programme || '';
  $('inv-d-id').textContent     = inv.id;
  $('inv-d-reg').textContent    = inv.reg;
  $('inv-d-period').textContent = inv.ay + ' · ' + inv.sem;
  $('inv-d-due').innerHTML      = '<span class="badge badge-warn">Due: ' + inv.due + '</span>';

  const paidKeys = getPaidFeeKeys(inv.id);

  /* Build fee breakdown rows */
  $('inv-d-fees').innerHTML = Object.entries(inv.fees).map(([k, v]) => {
    const paid = paidKeys.includes(k);
    return `<div class="fee-row">
      <span class="fee-label">${k}</span>
      <span class="fee-amt">${fmw(v)} ${paid ? '<span class="badge badge-ok" style="margin-left:6px">Paid</span>' : ''}</span>
    </div>`;
  }).join('');

  $('inv-d-fee').textContent   = fmw(inv.unipayFee);
  $('inv-d-total').textContent = fmw(inv.grand);
}

function resetLookup() {
  $('step-lookup').style.display  = 'block';
  $('step-details').style.display = 'none';
  A.inv = null;
  setStep(1);
}

function proceedToPayment() {
  if (!A.inv) return;
  setStep(3);
  go('payment');
  renderPaymentOptions(A.inv);
}

/* ============================================================
   PAYMENT PANEL — PayChangu Link Integration
============================================================ */
function renderPaymentOptions(inv) {
  $('pay-inv-ref').textContent  = inv.id + ' · ' + inv.reg;
  $('pay-inv-name').textContent = inv.studentName + ' | ' + inv.uniName;
  $('pay-inv-total').textContent = fmw(inv.grand);

  const paidKeys = getPaidFeeKeys(inv.id);

  /* Build the three payment option cards */
  const cards = Object.entries(PC_LINKS).map(([key, link]) => {
    /* Determine which fees this link covers and their sum */
    const coveredFees = Object.entries(inv.fees)
      .filter(([fk]) => link.keys.some(lk => fk.toLowerCase().includes(lk.toLowerCase()) || lk.toLowerCase().includes(fk.toLowerCase())))
      .map(([fk, fv]) => ({ name: fk, amount: fv, paid: paidKeys.includes(fk) }));

    const total    = coveredFees.reduce((s, f) => s + f.amount, 0);
    const allPaid  = coveredFees.length > 0 && coveredFees.every(f => f.paid);
    const hasFees  = coveredFees.length > 0 && total > 0;

    if (!hasFees) return ''; /* skip if no fees map to this link */

    const feeList = coveredFees.map(f =>
      `<div class="pc-fee-row">
         <span>${f.name}</span>
         <span class="mono">${fmw(f.amount)}${f.paid ? ' <span class="badge badge-ok">Paid</span>' : ''}</span>
       </div>`
    ).join('');

    return `
      <div class="pc-card ${allPaid ? 'pc-card-paid' : ''}">
        <div class="pc-card-header" style="border-left:4px solid ${link.color}">
          <div class="pc-card-icon">${link.icon}</div>
          <div>
            <div class="pc-card-title">${link.label}</div>
            <div class="pc-card-sub">${link.description}</div>
          </div>
          <div class="pc-card-amount" style="color:${link.color}">${fmw(total)}</div>
        </div>
        <div class="pc-fee-list">${feeList}</div>
        ${allPaid
          ? `<div class="pc-paid-badge">Already Paid</div>`
          : `<button class="btn btn-pay" style="background:${link.color};color:${key==='union'?'#060d1a':'#fff'}"
               onclick="redirectToPayChangu('${key}', '${inv.id}', ${total})">
               Pay ${link.label} — ${fmw(total)}
             </button>`
        }
      </div>`;
  }).join('');

  $('pc-options').innerHTML = cards ||
    '<div class="empty-state"><span></span><p>No payment options available for this invoice.</p></div>';
}

/* ── Redirect to PayChangu payment link ─────────────────── */
function redirectToPayChangu(linkKey, invId, amount) {
  if (!A.user || !A.inv) { toast('Session error. Please search again.', 'error'); return; }

  const link       = PC_LINKS[linkKey];
  const txRef      = uid();
  const unipayFee  = Math.round(amount * 0.0045);
  const grand      = amount + unipayFee;

  /* Return URL — PayChangu will append status, tx_ref, transaction_id */
  const base      = window.location.href.split('?')[0];
  const returnURL = base + '?status=successful&tx_ref=' + encodeURIComponent(txRef);

  /* Manual confirm URL — shown as fallback button if redirect fails */
  const manualURL = base + '?up_confirm=1&tx_ref=' + encodeURIComponent(txRef);

  /* Save everything needed to finalise after redirect */
  LS.set('up_pending', {
    txRef, invId,
    feeType:   link.label,
    linkKey,
    amount,
    unipayFee,
    grand,
    inv:       A.inv,
    user:      A.user,
    manualURL
  });

  /* Show the "opening PayChangu" overlay with fallback button */
  showRedirectOverlay(link, fmw(grand), manualURL);

  /* Redirect after short delay so the overlay is visible */
  setTimeout(() => {
    /* Append pre-fill params to the PayChangu link */
    const nameParts  = (A.user.name || '').trim().split(' ');
    const payURL     = link.url
      + '?return_url=' + encodeURIComponent(returnURL)
      + '&email='      + encodeURIComponent(A.user.email || '')
      + '&first_name=' + encodeURIComponent(nameParts[0] || '')
      + '&last_name='  + encodeURIComponent(nameParts.slice(1).join(' ') || '')
      + '&tx_ref='     + encodeURIComponent(txRef);

    window.location.href = payURL;
  }, 1200);
}

/* ── Redirect overlay — shown while navigating to PayChangu ─ */
function showRedirectOverlay(link, amountStr, manualURL) {
  /* Remove any existing overlay */
  const old = document.getElementById('redirect-overlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.id = 'redirect-overlay';
  overlay.style.cssText = `
    position:fixed;inset:0;background:rgba(6,13,26,.95);backdrop-filter:blur(8px);
    z-index:9998;display:flex;align-items:center;justify-content:center;flex-direction:column;
    gap:16px;padding:24px;text-align:center;
  `;
  overlay.innerHTML = `
    <div style="font-size:2.8rem">${link.icon}</div>
    <div style="font-size:1.15rem;font-weight:800;color:#e2eaf4">${link.label}</div>
    <div style="font-size:.85rem;color:#8ba3be">Redirecting to PayChangu secure payment…</div>
    <div style="width:44px;height:44px;border-radius:50%;border:3px solid rgba(0,201,167,.15);border-top-color:#00c9a7;animation:spin .85s linear infinite"></div>
    <div style="font-size:1.4rem;font-weight:800;color:#00c9a7;font-family:monospace">${amountStr}</div>
    <div style="margin-top:8px;padding:12px 16px;background:rgba(77,166,255,.08);border:1px solid rgba(77,166,255,.2);border-radius:10px;max-width:340px;font-size:.77rem;color:#8ba3be;line-height:1.6">
      After paying, you will be automatically brought back.<br>
      If not redirected automatically, click the button below.
    </div>
    <a href="${manualURL}" style="display:inline-flex;align-items:center;gap:8px;padding:12px 24px;background:linear-gradient(135deg,#00c9a7,#00a888);color:#060d1a;font-weight:800;font-size:.9rem;border-radius:8px;text-decoration:none;margin-top:4px">
      I have paid — Get My Receipt
    </a>
  `;
  document.body.appendChild(overlay);
}

/* ── Called after PayChangu returns ─────────────────────── */
function finalisePayment(txRef, pend) {
  const inv     = pend.inv;
  const user    = pend.user;

  if (!inv || !user) {
    toast('Could not complete payment — session data missing.', 'error');
    go('invoice'); return;
  }

  const tx = {
    id:       uid(),
    payRef:   txRef,
    invId:    inv.id,
    reg:      inv.reg,
    stuId:    user.id,
    stuName:  user.name,
    uniId:    inv.uni,
    uniName:  inv.uniName || uniName(inv.uni),
    feeType:  pend.feeType,
    linkKey:  pend.linkKey,
    method:   'PayChangu',
    amount:   pend.amount,
    fee:      pend.unipayFee,
    grand:    pend.grand,
    desc:     inv.desc,
    prog:     inv.programme,
    ay:       inv.ay,
    sem:      inv.sem,
    ts:       new Date().toISOString()
  };

  /* Save transaction */
  const txs = getTx(); txs.push(tx); saveTx(txs);

  /* Clear pending */
  LS.del('up_pending');
  LS.set('up_last_rcpt', tx);

  /* Reset state */
  A.inv = null;

  /* Show receipt */
  fillReceipt(tx);
  setStep(4);
  go('receipt');
  toast('Payment successful! Your receipt is ready.', 'success');
}

/* ============================================================
   RECEIPT
============================================================ */
function fillReceipt(tx) {
  $('no-receipt').style.display  = 'none';
  $('has-receipt').style.display = 'block';

  /* Header */
  $('r-txid').textContent  = tx.id;
  $('r-payref').textContent = tx.payRef || '—';
  $('r-uni').textContent   = tx.uniName;

  /* Details */
  $('r-name').textContent  = tx.stuName;
  $('r-inv').textContent   = tx.invId;
  $('r-reg').textContent   = tx.reg;
  $('r-prog').textContent  = tx.prog  || '—';
  $('r-per').textContent   = (tx.ay   || '') + ' · ' + (tx.sem || '');
  $('r-fee-type').textContent = tx.feeType || '—';
  $('r-method').textContent = tx.method || 'PayChangu';
  $('r-amount').textContent = fmw(tx.amount);
  $('r-fee').textContent   = fmw(tx.fee);
  $('r-total').textContent = fmw(tx.grand);
  $('r-ts').textContent    = fdt(tx.ts);
  $('r-ref').textContent   = 'Ref: ' + (tx.id || '').slice(-8);

  /* Real QR Code Generation */
  const qrContainer = $('qr-container');
  qrContainer.innerHTML = ''; // Clear previous
  qrContainer.style.display = 'flex';
  qrContainer.style.justifyContent = 'center';
  
  if (typeof QRCode !== 'undefined') {
    new QRCode(qrContainer, {
      text: `https://unipay.mw/verify?tx=${tx.id}&amt=${tx.grand}`,
      width: 100,
      height: 100,
      colorDark : "#000000",
      colorLight : "#ffffff",
      correctLevel : QRCode.CorrectLevel.H
    });
  }

  // Show/hide admin-only actions on the receipt
  const emailBtn = $('email-receipt-btn');
  if (emailBtn) {
    emailBtn.style.display = (A.user && A.user.role === 'admin') ? 'inline-flex' : 'none';
  }
}

/**
 * Downloads the current receipt as a PDF file.
 * NOTE: This requires the jsPDF and html2canvas libraries to be included in your HTML file.
 * e.g., in your <head>:
 * <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
 * <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
 *
 * You would also add a "Download PDF" button in your HTML, for example, next to the "Print" button:
 * <button class="btn" onclick="downloadReceiptPDF()">📄 Download PDF</button>
 */
async function downloadReceiptPDF(btn) {
  if (typeof html2canvas === 'undefined' || (typeof window.jspdf === 'undefined')) {
    toast('PDF generation library not loaded.', 'error');
    console.error('Please include html2canvas and jsPDF libraries in your HTML file.');
    return;
  }

  const originalContent = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span style="display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:spin .8s linear infinite;margin-right:5px"></span> Generating...`;
  }

  toast('Generating PDF, please wait...', 'info');

  // Create a temporary, off-screen container for rendering the print version of the receipt
  const container = document.createElement('div');
  container.style.position = 'absolute';
  container.style.left = '0';
  container.style.top = '0';
  container.style.zIndex = '-9999';
  container.style.width = '620px'; // A reasonable width for rendering

  // Get the HTML content of the receipt, but without the action buttons
  const receiptNode = $('receipt-printable').cloneNode(true);
  // Assuming buttons are in a div with class 'receipt-actions'. Adjust if necessary.
  const actions = receiptNode.querySelector('.receipt-actions');
  if (actions) actions.remove();

  // Add Watermark
  const watermark = document.createElement('div');
  watermark.className = 'watermark';
  watermark.textContent = 'PAID';
  receiptNode.style.position = 'relative';
  receiptNode.appendChild(watermark);

  // Professional Receipt Styles
  const printStyles = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@500&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter', sans-serif;background:#fff;color:#111}
    
    .receipt-card { 
      padding: 40px; background: #fff; position: relative; overflow: hidden; 
      border-radius: 0; border: none;
    }
    
    .receipt-header { text-align: center; border-bottom: 2px solid #111; padding-bottom: 20px; margin-bottom: 30px; }
    .receipt-header h3 { font-size: 24px; font-weight: 800; text-transform: uppercase; color: #111; margin-bottom: 5px; letter-spacing: -0.5px; }
    .receipt-header p { font-size: 13px; text-transform: uppercase; color: #555; font-weight: 600; letter-spacing: 1px; }
    .receipt-header .check, .receipt-header::after { display: none; }

    .receipt-txid {
      background: #f4f4f5; border: 1px solid #e4e4e7; color: #111;
      font-family: 'JetBrains Mono', 'Courier New', monospace; font-weight: 600; font-size: 13px;
      padding: 12px; text-align: center; border-radius: 6px; margin-bottom: 25px;
    }

    .receipt-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e5e5e5; }
    .receipt-row:last-child { border-bottom: none; }
    .receipt-row .rl { color: #666; font-size: 13px; font-weight: 500; }
    .receipt-row .rv { color: #111; font-size: 14px; font-weight: 600; font-family: 'JetBrains Mono', monospace; text-align: right; }

    .receipt-total { 
      background: #111; color: #fff; padding: 16px 20px; border-radius: 8px; margin-top: 25px;
      display: flex; justify-content: space-between; align-items: center; 
    }
    .receipt-total .rl { color: #fff; font-size: 14px; font-weight: 700; text-transform: uppercase; }
    .receipt-total .rv { color: #fff; font-size: 22px; font-weight: 700; font-family: 'JetBrains Mono', monospace; }

    .receipt-qr { margin-top: 30px; text-align: center; }
    .receipt-qr img { width: 90px !important; height: 90px !important; }
    .receipt-qr p { display: none; }

    .receipt-footer { margin-top: 30px; padding-top: 15px; border-top: 1px solid #eee; text-align: center; font-size: 10px; color: #888; line-height: 1.5; }

    .watermark {
      position: absolute; top: 45%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg);
      font-size: 100px; font-weight: 900; color: rgba(0,0,0,0.04); border: 8px solid rgba(0,0,0,0.04);
      padding: 10px 40px; pointer-events: none; z-index: 0; text-transform: uppercase;
    }
    .print-hide { display: none !important; }
  `;

  container.innerHTML = `<style>${printStyles}</style>`;
  container.appendChild(receiptNode);
  document.body.appendChild(container);

  try {
    const { jsPDF } = window.jspdf;
    const canvas = await html2canvas(receiptNode, { scale: 3, useCORS: true, backgroundColor: '#ffffff' });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'pt', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const imgProps = pdf.getImageProperties(imgData);
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);

    const tx = LS.get('up_last_rcpt');
    const fileName = `UNI-PAY-Receipt-${tx ? tx.id : 'unknown'}.pdf`;
    pdf.save(fileName);

  } catch (error) {
    console.error('Error generating PDF:', error);
    toast('Failed to generate PDF.', 'error');
  } finally {
    document.body.removeChild(container);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalContent;
    }
  }
}

/* ── Email Receipt (Simulation) ──────────────────────── */
async function emailReceipt(btn) {
  // Get the current transaction from localStorage to find the student's email
  const tx = LS.get('up_last_rcpt');
  if (!tx) { toast('No receipt data found to email.', 'error'); return; }

  const student = getStu().find(s => s.id === tx.stuId);
  const studentEmail = student?.email;

  if (!studentEmail) {
    toast('Student email not found for this transaction.', 'error');
    return;
  }

  // UI Loading State
  const originalContent = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span style="display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:spin .8s linear infinite;margin-right:5px"></span> Sending...`;

  // SIMULATION: Mock a backend API call to send the email.
  await new Promise(resolve => setTimeout(resolve, 2000));

  toast(`Receipt emailed to ${studentEmail}`, 'success');
  btn.innerHTML = '✓ Sent';

  setTimeout(() => { btn.disabled = false; btn.innerHTML = originalContent; }, 3000);
}

/* ============================================================
   PAYMENT LINKS (Student Side)
============================================================ */
function loadLinks() {
  const links = getLinks().filter(l => l.stuId === A.user.id).reverse();
  const tbody = $('links-tbody');
  
  // Render created links
  if (!links.length) {
    tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><span></span><p>You haven\'t created any payment links yet.</p></div></td></tr>';
  } else {
    tbody.innerHTML = links.map(l => `<tr>
      <td class="primary">${l.desc}</td>
      <td class="mono teal">${fmw(l.amount)}</td>
      <td class="small">${fdt(l.date)}</td>
      <td><button class="btn btn-ghost btn-xs" onclick="copyLink('${l.url}')">Copy URL</button></td>
      <td><button class="btn btn-ghost btn-xs" style="color:var(--red);border-color:rgba(255,107,107,.3)" onclick="deleteLink('${l.id}')">Delete</button></td>
    </tr>`).join('');
  }
}

function createLink() {
  const desc = $('pl-desc').value.trim();
  const amt  = Number($('pl-amount').value);

  if (!desc) { toast('Please enter a description.', 'error'); return; }
  if (!amt || amt <= 0) { toast('Please enter a valid amount.', 'error'); return; }

  // Generate URL parameters
  const params = new URLSearchParams({
    pay_req: '1',
    n: A.user.name,
    r: A.user.reg,
    u: A.user.uni,
    d: desc,
    a: amt
  });

  const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  const id  = Date.now().toString(36);

  const links = getLinks();
  links.push({
    id,
    stuId: A.user.id,
    desc,
    amount: amt,
    url,
    date: new Date().toISOString()
  });
  saveLinks(links);

  $('pl-desc').value = '';
  $('pl-amount').value = '';
  toast('Payment link created!', 'success');
  loadLinks();
  
  // Show the user the link immediately
  prompt('Link created! Share this URL:', url);
}

function copyLink(url) {
  navigator.clipboard.writeText(url).then(() => toast('Link copied to clipboard!', 'success'));
}

function deleteLink(id) {
  if(!confirm('Delete this link?')) return;
  const links = getLinks().filter(l => l.id !== id);
  saveLinks(links);
  loadLinks();
  toast('Link deleted.', 'info');
}

/* ============================================================
   GUEST PAY (External Side)
============================================================ */
function loadGuestPay(d) {
  // Hide loader, show Guest Screen
  $('loader').style.display = 'none';
  showScreen('guest');

  // Render Details
  $('gp-name').textContent = d.name;
  $('gp-reg').textContent  = d.reg;
  $('gp-uni').textContent  = uniName(d.uni);
  $('gp-desc').textContent = d.desc;
  $('gp-amt').textContent  = fmw(d.amt);
  $('gp-total').textContent = fmw(d.amt + Math.round(d.amt * 0.0045)); // approximate total

  // Bind Pay Button
  const btn = $('gp-pay-btn');
  btn.onclick = () => payGuest(d);
}

function payGuest(d) {
  const linkKey = 'tuition'; // Default fallback for generic links
  const link    = PC_LINKS[linkKey];
  const txRef   = uid();
  const fee     = Math.round(d.amt * 0.0045);
  const grand   = d.amt + fee;

  // Build return URL with guest_pay flag and original params to reconstruct receipt
  const base = window.location.href.split('?')[0];
  const returnURL = base + `?status=successful&guest_pay=1&tx_ref=${txRef}&n=${encodeURIComponent(d.name)}&r=${d.reg}&d=${encodeURIComponent(d.desc)}&a=${d.amt}&u=${d.uni}`;
  
  // Save pending state just in case (though cross-device this won't help, the URL params will)
  LS.set('up_pending', { txRef, isGuest: true, grand, fee, ...d });

  // Construct PayChangu URL
  const payURL = link.url + `?return_url=${encodeURIComponent(returnURL)}&email=guest@unipay.mw&tx_ref=${txRef}`;

  // UI Feedback
  $('gp-pay-btn').innerHTML = 'Redirecting...';
  $('gp-pay-btn').disabled = true;
  
  setTimeout(() => window.location.href = payURL, 800);
}

function finalizeGuest(txRef, pend) {
  // If we don't have LS pending (cross-device), we reconstruct from URL params
  const params = new URLSearchParams(window.location.search);
  const name = params.get('n') || pend.name;
  const reg  = params.get('r') || pend.reg;
  const desc = params.get('d') || pend.desc;
  const amt  = Number(params.get('a') || pend.amt || 0);
  const uni  = params.get('u') || pend.uni;
  const fee  = Math.round(amt * 0.0045);
  const grand= amt + fee;

  const tx = {
    id: uid(), payRef: txRef,
    invId: 'LINK-PAY', reg, stuId: 'GUEST', stuName: name,
    uniId: uni, uniName: uniName(uni),
    feeType: 'Payment Link', linkKey: 'tuition', method: 'PayChangu',
    amount: amt, fee, grand, desc,
    ts: new Date().toISOString()
  };

  // Show Guest Receipt
  $('loader').style.display = 'none';
  showScreen('guest');
  $('guest-pay-form').style.display = 'none';
  $('guest-receipt').style.display = 'block';

  // Fill Guest Receipt
  $('gr-id').textContent = tx.id;
  $('gr-name').textContent = name;
  $('gr-desc').textContent = desc;
  $('gr-amt').textContent = fmw(grand);
  $('gr-date').textContent = fdt(tx.ts);
  
  toast('Payment Successful!', 'success');
}

/* ============================================================
   HISTORY
============================================================ */
function loadHistory() {
  const txs   = getTx().filter(t => t.stuId === A.user.id).reverse();
  const tbody = $('hist-tbody');
  if (!txs.length) {
    tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state"><span></span><p>No transactions yet.</p></div></td></tr>';
    return;
  }
  tbody.innerHTML = txs.map(t => `<tr>
    <td class="primary mono small">${t.id}</td>
    <td class="small">${t.desc || '—'}</td>
    <td class="mono small">${t.invId}</td>
    <td class="small">${t.feeType || '—'}</td>
    <td class="mono teal">${fmw(t.grand)}</td>
    <td class="small">${fdt(t.ts)}</td>
    <td><span class="badge badge-ok">Paid</span></td>
    <td><button class="btn btn-ghost btn-xs" onclick="viewHistoryReceipt('${t.id}')">Receipt</button></td>
  </tr>`).join('');
}

function viewHistoryReceipt(txId) {
  const tx = getTx().find(t => t.id === txId);
  if (!tx) { toast('Receipt not found.', 'error'); return; }

  /* Privacy Check: Students can only view their own receipts */
  if (A.user.role === 'student' && tx.stuId !== A.user.id) {
    toast('Access denied. This receipt belongs to another account.', 'error');
    return;
  }

  LS.set('up_last_rcpt', tx);
  fillReceipt(tx);
  go('receipt');
}

/* ============================================================
   ADMIN
============================================================ */
function loadAdash() {
  const txs  = getTx();
  const stus = getStu();
  const vol  = txs.reduce((a, t) => a + t.amount, 0);
  const fees = txs.reduce((a, t) => a + t.fee, 0);
  $('a-vol').textContent  = fmw(vol);
  $('a-fees').textContent = fmw(fees);
  $('a-txc').textContent  = txs.length;
  $('a-stu').textContent  = stus.length;

  // Destroy old charts before redrawing to prevent memory leaks and rendering issues
  if (A.charts.uni) A.charts.uni.destroy();
  if (A.charts.fee) A.charts.fee.destroy();

  if (typeof Chart === 'undefined') {
    console.error('Chart.js not loaded. Please include it in your HTML.');
    return;
  }

  // Chart colors from CSS variables for a consistent theme
  const chartColors = {
    teal: 'rgba(0, 201, 167, 0.8)',
    blue: 'rgba(77, 166, 255, 0.8)',
    amber: 'rgba(245, 166, 35, 0.8)',
    red: 'rgba(255, 107, 107, 0.8)',
    purple: 'rgba(168, 85, 247, 0.8)',
    indigo: 'rgba(99, 102, 241, 0.8)',
    grid: 'rgba(100, 180, 255, 0.1)',
    text: '#8ba3be',
    cardBg: '#0e1c34'
  };

  // --- University Breakdown Chart (Bar) ---
  const ubr = {};
  txs.forEach(t => {
    const shortName = uniShort(t.uniId);
    if (!ubr[shortName]) ubr[shortName] = { vol: 0 };
    ubr[shortName].vol += t.amount;
  });
  const uniLabels = Object.keys(ubr);
  const uniData = uniLabels.map(l => ubr[l].vol);
  const bgColors = [chartColors.teal, chartColors.blue, chartColors.amber, chartColors.red, chartColors.purple, chartColors.indigo];

  const uniCtx = $('uni-chart').getContext('2d');
  A.charts.uni = new Chart(uniCtx, {
    type: 'bar',
    data: {
      labels: uniLabels,
      datasets: [{
        label: 'Volume',
        data: uniData,
        backgroundColor: bgColors,
        borderRadius: 4,
        barPercentage: 0.6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: {
          backgroundColor: chartColors.cardBg,
          titleColor: '#e2eaf4',
          bodyColor: '#8ba3be',
          borderColor: 'rgba(100,180,255,0.2)',
          borderWidth: 1,
          padding: 10,
          callbacks: { label: ctx => ' Volume: ' + fmw(ctx.parsed.y) }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: chartColors.text, font: {size: 11}, callback: v => fmw(v).replace('MWK ', '') },
          grid: { color: chartColors.grid, drawBorder: false }
        },
        x: {
          ticks: { color: chartColors.text, font: {size: 11, weight:'600'} },
          grid: { display: false }
        }
      }
    }
  });

  // --- Fee Type Breakdown Chart (Doughnut) ---
  const fbr = {};
  txs.forEach(t => { fbr[t.feeType] = (fbr[t.feeType] || 0) + 1; });
  const feeLabels = Object.keys(fbr);
  const feeData = feeLabels.map(l => fbr[l]);

  const feeCtx = $('fee-chart').getContext('2d');
  A.charts.fee = new Chart(feeCtx, {
    type: 'doughnut',
    data: {
      labels: feeLabels,
      datasets: [{
        data: feeData,
        backgroundColor: bgColors,
        borderColor: chartColors.cardBg,
        borderWidth: 4,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { position: 'bottom', labels: { color: chartColors.text, usePointStyle: true, padding: 20, font: {size:11} } },
        tooltip: {
          backgroundColor: chartColors.cardBg,
          bodyColor: '#e2eaf4',
          borderColor: 'rgba(100,180,255,0.2)',
          borderWidth: 1,
          padding: 10,
          callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed} txs` }
        }
      },
      cutout: '70%'
    }
  });

  /* Recent */
  const rtb = $('a-recent');
  rtb.innerHTML = [...txs].reverse().slice(0, 8).map(t => `<tr>
    <td class="primary mono small">${t.id}</td>
    <td>${t.stuName}</td>
    <td>${t.uniName || uniName(t.uniId)}</td>
    <td>${t.feeType || '—'}</td>
    <td class="mono teal">${fmw(t.grand)}</td>
    <td class="small">${fdt(t.ts)}</td>
    <td><span class="badge badge-ok">Paid</span></td>
  </tr>`).join('') || '<tr><td colspan="7"><div class="empty-state"><span></span><p>No transactions</p></div></td></tr>';
}

function loadAtx() {
  A._allTx = [...getTx()].reverse();
  renderAtx(A._allTx);
}
function filterAtx() {
  const q = ($('a-search').value || '').toLowerCase();
  renderAtx(q ? A._allTx.filter(t =>
    (t.id||'').toLowerCase().includes(q) ||
    (t.stuName||'').toLowerCase().includes(q) ||
    (t.invId||'').toLowerCase().includes(q) ||
    (t.reg||'').toLowerCase().includes(q) ||
    (t.feeType||'').toLowerCase().includes(q) ||
    (t.uniName||'').toLowerCase().includes(q)
  ) : A._allTx);
}
function renderAtx(txs) {
  A._filteredTx = txs; // Store filtered list for CSV export
  $('a-all-tbody').innerHTML = txs.length
    ? txs.map(t => `<tr>
        <td class="primary mono small">${t.id}</td>
        <td>${t.stuName}</td>
        <td class="mono small">${t.reg}</td>
        <td>${t.uniName || uniName(t.uniId)}</td>
        <td>${t.feeType || '—'}</td>
        <td class="mono teal">${fmw(t.amount)}</td>
        <td class="mono amber">${fmw(t.fee)}</td>
        <td class="small">${fdt(t.ts)}</td>
        <td><button class="btn btn-ghost btn-xs" onclick="viewHistoryReceipt('${t.id}')">Receipt</button></td>
      </tr>`).join('')
    : '<tr><td colspan="9"><div class="empty-state"><span></span><p>No results.</p></div></td></tr>';
}

function exportTxCSV() {
  const data = A._filteredTx || A._allTx || [];
  if (!data.length) { toast('No transactions to export.', 'error'); return; }

  const headers = ['Transaction ID', 'Student Name', 'Reg No', 'University', 'Fee Type', 'Amount (MWK)', 'Fee (MWK)', 'Total Paid', 'Date', 'Status', 'PayChangu Ref'];
  
  const rows = data.map(t => [
    t.id, t.stuName, t.reg, t.uniName || uniName(t.uniId), t.feeType, t.amount, t.fee, t.grand,
    t.ts.substring(0, 10), 'Paid', t.payRef || ''
  ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `UNI-PAY_Transactions_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function loadAstudents() {
  A._allStu = [...getStu()].reverse();
  renderAstudents(A._allStu);
}

function filterAstudents() {
  const q = ($('as-search').value || '').toLowerCase();
  renderAstudents(q ? A._allStu.filter(s =>
    (s.id||'').toLowerCase().includes(q) ||
    (s.name||'').toLowerCase().includes(q) ||
    (s.reg||'').toLowerCase().includes(q) ||
    (s.email||'').toLowerCase().includes(q) ||
    (uniName(s.uni)||'').toLowerCase().includes(q)
  ) : A._allStu);
}

function renderAstudents(stus) {
  $('as-tbody').innerHTML = stus.length
    ? stus.map(s => `<tr>
        <td class="primary mono small">${s.id}</td>
        <td>${s.name}</td>
        <td class="mono small">${s.reg}</td>
        <td>${uniShort(s.uni)}</td>
        <td>${s.email}</td>
        <td class="mono small">${s.phone}</td>
        <td class="small">${fdt(s.created)}${s.verified===false ? ' <span class="badge badge-warn">Unverified</span>' : ''}</td>
      </tr>`).join('')
    : '<tr><td colspan="7"><div class="empty-state"><span></span><p>No students found.</p></div></td></tr>';
}

function loadAlinks() {
  const links = getLinks().reverse();
  const stus  = getStu();
  const tbody = $('alinks-tbody');

  if (!links.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><span></span><p>No active payment links found.</p></div></td></tr>';
    return;
  }

  tbody.innerHTML = links.map(l => {
    const s = stus.find(x => x.id === l.stuId) || { name: 'Unknown', reg: '—' };
    return `<tr>
      <td class="primary mono small">${l.id}</td>
      <td>${s.name}<div class="small muted">${s.reg}</div></td>
      <td>${l.desc}</td>
      <td class="mono teal">${fmw(l.amount)}</td>
      <td class="small">${fdt(l.date)}</td>
      <td><button class="btn btn-ghost btn-xs" onclick="deleteLinkAsAdmin('${l.id}')" style="color:var(--red);border-color:rgba(255,107,107,.3)">Delete</button></td>
    </tr>`;
  }).join('');
}

function deleteLinkAsAdmin(id) {
  if(!confirm('Delete this payment link? It will no longer work for the student.')) return;
  const links = getLinks().filter(l => l.id !== id);
  saveLinks(links);
  loadAlinks();
  toast('Payment link removed.', 'info');
}

/* ============================================================
   SETTINGS
============================================================ */
function loadSettings() {
  const u = A.user;
  if (!u) return;
  
  // Pre-fill form
  $('set-name').value  = u.name;
  $('set-phone').value = u.phone;
  $('set-email').value = u.email;
  $('set-reg').value   = u.reg;
  $('set-uni').value   = uniName(u.uni);
  
  const prev = $('set-avatar-prev');
  prev.innerHTML = '';
  if (u.avatar) prev.innerHTML = `<img src="${u.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  else prev.textContent = u.name.charAt(0).toUpperCase();
}

async function updateProfile(e) {
  e.preventDefault();
  const newName  = $('set-name').value.trim();
  const newPhone = $('set-phone').value.trim();
  const newEmail = $('set-email').value.trim();
  const fileIn   = $('set-file');

  if (!newName || !newPhone || !newEmail) { toast('All fields are required.', 'error'); return; }

  let avatarData = A.user.avatar;

  /* Handle Image Upload */
  if (fileIn && fileIn.files[0]) {
    const file = fileIn.files[0];
    if (file.size > 2 * 1024 * 1024) { toast('Image too large (max 2MB).', 'error'); return; }
    
    try {
      avatarData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    } catch (err) { toast('Failed to process image.', 'error'); return; }
  }

  // Update local session user
  A.user.name  = newName;
  A.user.phone = newPhone;
  A.user.email = newEmail;
  A.user.avatar= avatarData;
  setSess(A.user);

  // Update DB
  const stus = getStu();
  const idx = stus.findIndex(s => s.id === A.user.id);
  if (idx !== -1) {
    stus[idx].name  = newName;
    stus[idx].phone = newPhone;
    stus[idx].email = newEmail;
    stus[idx].avatar= avatarData;
    saveStu(stus);
  }

  // UI updates
  $('sb-name').textContent = newName;
  
  const avEl = $('sb-avatar');
  avEl.innerHTML = '';
  if (avatarData) avEl.innerHTML = `<img src="${avatarData}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  else avEl.textContent = newName.charAt(0).toUpperCase();
  
  loadSettings(); // Refresh preview
  toast('Profile updated successfully!', 'success');
}

function askDeactivate() {
  if (!confirm('Are you sure you want to deactivate your account? You will not be able to log in until an admin reactivates it.')) return;
  
  const pw = prompt('Please enter your password to confirm deactivation:');
  if (!pw) return;
  if (hp(pw) !== A.user.pw) { toast('Incorrect password.', 'error'); return; }

  const stus = getStu();
  const idx = stus.findIndex(s => s.id === A.user.id);
  if (idx !== -1) { stus[idx].active = false; saveStu(stus); }
  toast('Account deactivated.', 'info');
  setTimeout(doLogout, 1000);
}

function askDelete() {
  if (!confirm('WARNING: This will permanently delete your account and login access. Transactions will be preserved for auditing. Continue?')) return;
  
  const pw = prompt('Please enter your password to confirm deletion:');
  if (!pw) return;
  if (hp(pw) !== A.user.pw) { toast('Incorrect password.', 'error'); return; }

  const stus = getStu().filter(s => s.id !== A.user.id);
  saveStu(stus);
  toast('Account deleted.', 'info');
  setTimeout(doLogout, 1000);
}

/* ── Init ─────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', boot);
