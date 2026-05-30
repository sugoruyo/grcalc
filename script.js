// ── Event bus ─────────────────────────────────────────────────

const _listeners = {};
function on(event, fn)   { (_listeners[event] = _listeners[event] || []).push(fn); }
function emit(event, d)  { (_listeners[event] || []).forEach(fn => fn(d)); }

// ── 2026 Greek Income Tax — Employees over 30 ─────────────────

const EFKA_RATE        = 0.1337;
const EFKA_MONTHLY_CAP = 7572.62;

const BRACKETS = [
  { size: 10000,    rates: [ 9,  9,  9,  9,  0,  0,  0] },
  { size: 10000,    rates: [20, 18, 16,  9,  0,  0,  0] },
  { size: 10000,    rates: [26, 24, 22, 20, 18, 16, 14] },
  { size: 10000,    rates: [34, 34, 34, 34, 34, 34, 34] },
  { size: 20000,    rates: [39, 39, 39, 39, 39, 39, 39] },
  { size: Infinity, rates: [44, 44, 44, 44, 44, 44, 44] },
];

const REDUCTION_BASE      = [777, 900, 1120, 1340, 1580, 1780, 2000];
const REDUCTION_THRESHOLD = 12000;
const REDUCTION_TAPER     = 20;

function calcProgressiveTax(income, numChildren) {
  const col = Math.min(numChildren, 6);
  let tax = 0, remaining = income;
  for (const b of BRACKETS) {
    if (remaining <= 0) break;
    const slice = isFinite(b.size) ? Math.min(remaining, b.size) : remaining;
    tax += slice * (b.rates[col] / 100);
    remaining -= slice;
  }
  return tax;
}

function calcReduction(taxableIncome, numChildren) {
  const base   = REDUCTION_BASE[Math.min(numChildren, 6)];
  const excess = Math.max(0, taxableIncome - REDUCTION_THRESHOLD);
  return Math.max(0, base - (excess / 1000) * REDUCTION_TAPER);
}

function calcIncomeTax(grossAnnual, employmentType, numChildren, efkaManual, taxResidence) {
  const efka          = employmentType === 'employee'
    ? Math.min(grossAnnual, EFKA_MONTHLY_CAP * 12) * EFKA_RATE : efkaManual;
  const baseNet       = Math.max(0, grossAnnual - efka);
  const taxableIncome = taxResidence ? baseNet * 0.5 : baseNet;
  const rawTax        = calcProgressiveTax(taxableIncome, numChildren);
  const reduction     = calcReduction(taxableIncome, numChildren);
  const incomeTax     = Math.max(0, rawTax - reduction);
  const netAnnual     = grossAnnual - efka - incomeTax;
  return { efka, taxableIncome, rawTax, reduction, incomeTax, netAnnual,
           effectiveRate: taxableIncome > 0 ? (incomeTax / taxableIncome) * 100 : 0 };
}

// ── Formatting ────────────────────────────────────────────────

function fmt(v)    { return '€' + Math.round(v).toLocaleString('el-GR'); }
function fmtPct(v) { return v.toFixed(1) + '%'; }
function set(id,t) { const el = document.getElementById(id); if (el) el.textContent = t; }


function fmtRange(lo, hi) {
  return Math.abs(lo - hi) < 0.5 ? fmt(lo) : fmt(lo) + ' – ' + fmt(hi);
}

function fmtMonths(m) {
  if (m <= 0) return '—';
  const y = Math.floor(m / 12), mo = m % 12;
  if (y === 0) return mo + ' months';
  return y + 'yr' + (mo > 0 ? ' ' + mo + 'mo' : '');
}

// ── Tax section ───────────────────────────────────────────────

function runTaxCalc() {
  const grossAnnual    = parseFloat(document.getElementById('gross-annual').value) || 0;
  const employmentType = document.getElementById('employment-type').value;
  const numChildren    = parseInt(document.getElementById('dependent-children').value, 10);
  const efkaManual     = parseFloat(document.getElementById('efka-annual').value) || 0;
  const numSalaries    = parseInt(document.getElementById('annual-salaries').value, 10);
  const taxResidence   = document.getElementById('tax-residence-transfer').checked;

  const IDS = ['res-efka','res-taxable','res-raw-tax','res-reduction',
               'res-income-tax','res-effective-rate','res-net-annual','res-net-monthly'];

  if (grossAnnual <= 0) { IDS.forEach(id => set(id, '—')); return; }

  const r = calcIncomeTax(grossAnnual, employmentType, numChildren, efkaManual, taxResidence);
  set('res-efka',           fmt(r.efka));
  set('res-taxable',        fmt(r.taxableIncome));
  set('res-raw-tax',        fmt(r.rawTax));
  set('res-reduction',      '−' + fmt(r.reduction).slice(1));
  set('res-income-tax',     fmt(r.incomeTax));
  set('res-effective-rate', fmtPct(r.effectiveRate));
  set('res-net-annual',     fmt(r.netAnnual));
  set('res-net-monthly',    fmt(r.netAnnual / numSalaries));

  const netMonthly = r.netAnnual / numSalaries;
  emit('taxUpdate', { netMonthly, netAnnual: r.netAnnual, payPeriods: numSalaries });
}

// ── Tax wiring ────────────────────────────────────────────────

document.getElementById('gross-annual').addEventListener('input', function () {
  const v = parseFloat(this.value);
  const n = parseInt(document.getElementById('annual-salaries').value, 10);
  document.getElementById('gross-monthly').value = v > 0 ? Math.round(v / n) : '';
  runTaxCalc();
});

document.getElementById('gross-monthly').addEventListener('input', function () {
  const v = parseFloat(this.value);
  const n = parseInt(document.getElementById('annual-salaries').value, 10);
  document.getElementById('gross-annual').value = v > 0 ? Math.round(v * n) : '';
  runTaxCalc();
});

document.getElementById('annual-salaries').addEventListener('change', function () {
  const annual = parseFloat(document.getElementById('gross-annual').value) || 0;
  const n = parseInt(this.value, 10);
  if (annual > 0) document.getElementById('gross-monthly').value = Math.round(annual / n);
  runTaxCalc();
});

document.getElementById('employment-type').addEventListener('change', function () {
  document.getElementById('efka-manual-field').style.display =
    this.value === 'employee' ? 'none' : '';
  runTaxCalc();
});

document.getElementById('dependent-children').addEventListener('change', runTaxCalc);
document.getElementById('efka-annual').addEventListener('input', runTaxCalc);
document.getElementById('tax-residence-transfer').addEventListener('change', runTaxCalc);

// ── Pay period helpers ────────────────────────────────────────
// When income = 12: all blocks locked to 12, pp-rows hidden.
// When income = 14: each block shows an "Only 12 regular payments" checkbox.
//   Unchecked → use all 14 payments (full netAnnual).
//   Checked   → use 12 × (netAnnual/14) — the 12 regular payments only.

let incomePayPeriods = 14;
let taxNetAnnual     = 0;
let taxNetPerPeriod  = 0;  // = netAnnual / incomePayPeriods

let _summaryMortPmtMonthly = 0;
let _summaryOpMonthlyEquiv = 0;
let _summaryIntSaved       = 0;

function isSectionEnabled(id) {
  const el = document.getElementById(id);
  return !el || el.checked;
}

// Returns { annual, perPeriod, pp } for a block given its "only12" checkbox id.
function blockBudget(only12Id) {
  const only12 = incomePayPeriods === 14 && !!document.getElementById(only12Id)?.checked;
  if (only12) {
    const annual = taxNetPerPeriod * 12;
    return { annual, perPeriod: annual / 12, pp: 12 };
  }
  return { annual: taxNetAnnual, perPeriod: taxNetPerPeriod, pp: incomePayPeriods };
}

function updatePPRows(incomePP) {
  const show = incomePP === 14;
  ['dp','mort','op','ef'].forEach(p => {
    const row = document.getElementById(`${p}-pp-row`);
    if (row) row.style.display = show ? '' : 'none';
  });
}

// Wire "Only 12" checkboxes
[
  { id: 'dp-only12',   calc: () => runDownpaymentCalc()  },
  { id: 'mort-only12', calc: () => runMortgageCalc()     },
  { id: 'op-only12',   calc: () => { if (opLinked) opSetFromPct(); runOverpaymentCalc(); } },
  { id: 'ef-only12',   calc: () => { if (efLinked) efSetFromPct(); runEmergencyFundCalc(); } },
].forEach(({ id, calc }) => {
  document.getElementById(id)?.addEventListener('change', calc);
});

// ── Mortgage — math ───────────────────────────────────────────

function annuityPayment(principal, annualRatePct, totalMonths) {
  if (annualRatePct <= 0) return principal / totalMonths;
  const r = annualRatePct / 100 / 12;
  return principal * r / (1 - Math.pow(1 + r, -totalMonths));
}

function calcMortgage(principal, totalYears, fixYears, fixRate, varMin, varMax) {
  const totalMonths = totalYears * 12;
  const fixMonths   = fixYears   * 12;
  const varMonths   = totalMonths - fixMonths;

  if (fixYears === 0) {
    const pmtLo = annuityPayment(principal, varMin, totalMonths);
    const pmtHi = annuityPayment(principal, varMax, totalMonths);
    return { hasFixed: false, pmtFix: null, pmtVarLo: pmtLo, pmtVarHi: pmtHi,
             intLo: pmtLo * totalMonths - principal,
             intHi: pmtHi * totalMonths - principal };
  }

  const pmtFix = annuityPayment(principal, fixRate, totalMonths);

  if (varMonths === 0) {
    const intTotal = pmtFix * totalMonths - principal;
    return { hasFixed: true, pmtFix, pmtVarLo: pmtFix, pmtVarHi: pmtFix,
             intLo: intTotal, intHi: intTotal };
  }

  const r1     = fixRate / 100 / 12;
  const bal    = principal * Math.pow(1 + r1, fixMonths)
               - pmtFix * (Math.pow(1 + r1, fixMonths) - 1) / r1;

  const pmtVarLo = annuityPayment(bal, varMin, varMonths);
  const pmtVarHi = annuityPayment(bal, varMax, varMonths);
  return { hasFixed: true, pmtFix, pmtVarLo, pmtVarHi,
           intLo: pmtFix * fixMonths + pmtVarLo * varMonths - principal,
           intHi: pmtFix * fixMonths + pmtVarHi * varMonths - principal };
}

// ── Mortgage — amortization data ─────────────────────────────

function generateAmortData(principal, totalMonths, fixRate, fixMonths, varRate) {
  const pmtFix = (fixMonths > 0 && fixRate > 0)
    ? annuityPayment(principal, fixRate, totalMonths) : 0;
  let pmtVar = fixMonths === 0
    ? annuityPayment(principal, varRate, totalMonths) : 0;

  const data = [];
  let balance = principal, cumInterest = 0;

  for (let m = 0; m <= totalMonths; m++) {
    if (m % 12 === 0)
      data.push({ year: m / 12, balance: Math.max(0, balance), cumInterest });
    if (m >= totalMonths) break;

    if (m === fixMonths && fixMonths > 0)
      pmtVar = annuityPayment(Math.max(0, balance), varRate, totalMonths - fixMonths);

    const inFixed  = fixMonths > 0 && m < fixMonths;
    const r        = (inFixed ? fixRate : varRate) / 100 / 12;
    const pmt      = inFixed ? pmtFix : pmtVar;
    const interest = Math.max(0, balance) * r;
    cumInterest   += interest;
    balance       -= (pmt - interest);
  }
  return data;
}


function fmtScenario(e) {
  const fix = (e.fixYears > 0 && e.fixRate)
    ? `${e.fixYears}yr @ ${e.fixRate}%` : 'no fix';
  return `${fix} | ${e.varMin}–${e.varMax}%`;
}

function loadScenario(e) {
  const sel = document.getElementById('fix-years');
  if ([...sel.options].some(o => o.value === String(e.fixYears))) sel.value = e.fixYears;
  if (e.fixRate) document.getElementById('fix-rate').value = e.fixRate;
  document.getElementById('var-min').value = e.varMin;
  document.getElementById('var-max').value = e.varMax;
  runMortgageCalc();
}

// ── Mortgage — chart helpers ──────────────────────────────────

const fixPeriodLinePlugin = {
  id: 'fixPeriodLine',
  afterDraw(chart) {
    const year = chart.options.plugins.fixPeriodLine?.year;
    if (!year) return;
    const { ctx, chartArea, scales } = chart;
    const x = scales.x.getPixelForValue(year);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x, chartArea.top); ctx.lineTo(x, chartArea.bottom);
    ctx.strokeStyle = 'rgba(80,80,80,0.25)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]); ctx.stroke();
    ctx.fillStyle = 'rgba(80,80,80,0.5)'; ctx.font = '10px system-ui';
    ctx.setLineDash([]);
    ctx.fillText('fix ends', x + 4, chartArea.top + 13);
    ctx.restore();
  }
};
Chart.register(fixPeriodLinePlugin);

function line(label, data, color, dashed) {
  return { label, data, borderColor: color,
    borderWidth: dashed ? 1.5 : 2.5,
    borderDash: dashed ? [6, 4] : [],
    fill: false, pointRadius: 0, tension: 0.3 };
}

function makeChartOptions(fixYear) {
  return {
    responsive: true, maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 18, font: { size: 11 }, padding: 10 } },
      tooltip: { callbacks: {
        label: c => `${c.dataset.label}: €${Math.round(c.parsed.y).toLocaleString('el-GR')}`,
      }},
      fixPeriodLine: { year: fixYear || 0 },
    },
    scales: {
      x: { title: { display: true, text: 'Year', font: { size: 11 } },
           ticks: { stepSize: 5, font: { size: 10 } }, grid: { color: 'rgba(0,0,0,0.05)' } },
      y: { ticks: { callback: v => '€' + Math.round(v / 1000) + 'k', font: { size: 10 } },
           grid: { color: 'rgba(0,0,0,0.05)' } },
    },
  };
}

// ── Mortgage — display ────────────────────────────────────────

let mortgageChart = null;

function runMortgageCalc() {
  const mortSection = document.getElementById('mortgage');
  if (!isSectionEnabled('mort-enabled')) {
    mortSection?.classList.add('section-disabled');
    ['res-loan-amount','res-monthly-payment','res-total-interest','res-total-cost','res-fixed-pmt']
      .forEach(id => set(id, '—'));
    ['res-row-fixed-pmt','res-row-var-interest','res-row-interest-diff','res-row-mort-left-fix']
      .forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    set('res-mort-left', '—');
    if (mortgageChart) { mortgageChart.destroy(); mortgageChart = null; }
    _summaryMortPmtMonthly = 0;
    emit('mortgageUpdate', { principal: 0 });
    return;
  }
  mortSection?.classList.remove('section-disabled');
  const price    = parseFloat(document.getElementById('property-price').value) || 0;
  const down     = parseFloat(document.getElementById('down-payment').value)   || 0;
  const term     = parseInt(document.getElementById('loan-term').value, 10);
  const fixYears = parseInt(document.getElementById('fix-years').value, 10);
  const fixRate  = parseFloat(document.getElementById('fix-rate').value);
  let   varMin   = parseFloat(document.getElementById('var-min').value);
  let   varMax   = parseFloat(document.getElementById('var-max').value);

  const principal = price - down;
  if (varMin > varMax) [varMin, varMax] = [varMax, varMin];

  const BLANKS = ['res-loan-amount','res-monthly-payment','res-total-interest',
                  'res-total-cost','res-fixed-pmt'];
  const hasVar = varMin > 0 && varMax > 0 && !isNaN(varMin) && !isNaN(varMax);
  const hasFix = fixYears === 0 || (fixRate > 0 && !isNaN(fixRate) && fixYears <= term);

  if (principal <= 0 || !hasVar || !hasFix) {
    BLANKS.forEach(id => set(id, '—'));
    ['res-row-fixed-pmt','res-row-var-interest','res-row-interest-diff','res-row-mort-left-fix']
      .forEach(id => { const e = document.getElementById(id); if(e) e.style.display='none'; });
    set('res-mort-left', '—');
    if (mortgageChart) { mortgageChart.destroy(); mortgageChart = null; }
    _summaryMortPmtMonthly = 0;
    emit('mortgageUpdate', { principal: 0 });
    return;
  }

  const r      = calcMortgage(principal, term, fixYears, fixRate, varMin, varMax);
  const avgVar = (varMin + varMax) / 2;

  set('res-loan-amount', fmt(principal));
  set('res-total-cost',  fmtRange(principal + r.intLo, principal + r.intHi));

  if (fixYears === 0) {
    document.getElementById('res-row-fixed-pmt').style.display    = 'none';
    document.getElementById('res-row-var-interest').style.display  = 'none';
    document.getElementById('res-row-interest-diff').style.display = 'none';
    document.getElementById('res-var-pmt-label').textContent = 'Monthly payment';
    set('res-monthly-payment', fmtRange(r.pmtVarLo, r.pmtVarHi));
    set('res-total-interest',  fmtRange(r.intLo, r.intHi));

    const dMin = generateAmortData(principal, term * 12, 0, 0, varMin);
    const dMax = varMin !== varMax ? generateAmortData(principal, term * 12, 0, 0, varMax) : null;
    const labels   = Array.from({ length: term + 1 }, (_, i) => i);
    const datasets = dMax
      ? [line('Principal (best)', dMin.map(d=>d.balance), '#4a7fcb', false),
         line('Principal (worst)', dMax.map(d=>d.balance), 'rgba(74,127,203,0.45)', true),
         line('Interest paid (best)', dMin.map(d=>d.cumInterest), '#e06030', false),
         line('Interest paid (worst)', dMax.map(d=>d.cumInterest), 'rgba(224,96,48,0.45)', true)]
      : [line('Principal remaining', dMin.map(d=>d.balance), '#4a7fcb', false),
         line('Interest paid', dMin.map(d=>d.cumInterest), '#e06030', false)];

    if (mortgageChart) mortgageChart.destroy();
    mortgageChart = new Chart(
      document.getElementById('mortgage-chart').getContext('2d'),
      { type: 'line', data: { labels, datasets }, options: makeChartOptions(0) }
    );
  } else {
    const rVar   = calcMortgage(principal, term, 0, 0, avgVar, avgVar);
    const diff   = ((r.intLo + r.intHi) / 2) - rVar.intLo;

    document.getElementById('res-row-fixed-pmt').style.display    = '';
    document.getElementById('res-row-var-interest').style.display  = '';
    document.getElementById('res-row-interest-diff').style.display = '';
    document.getElementById('res-fixed-pmt-label').textContent     = `Monthly (years 1–${fixYears}, fixed)`;
    document.getElementById('res-var-pmt-label').textContent        = `Monthly (after year ${fixYears})`;

    set('res-fixed-pmt',       fmt(r.pmtFix));
    set('res-monthly-payment', fmtRange(r.pmtVarLo, r.pmtVarHi));
    set('res-total-interest',  fmtRange(r.intLo, r.intHi));
    set('res-var-interest',    fmt(rVar.intLo));
    set('res-interest-diff',
        (diff >= 0 ? '+' : '−') + fmt(Math.abs(diff)).slice(1) + ' vs variable avg');

    const dFix   = generateAmortData(principal, term*12, fixRate, fixYears*12, avgVar);
    const dVar   = generateAmortData(principal, term*12, 0, 0, avgVar);
    const labels = Array.from({ length: term + 1 }, (_, i) => i);
    const datasets = [
      line('Principal (fixed+var)', dFix.map(d=>d.balance), '#4a7fcb', false),
      line('Principal (var only)',  dVar.map(d=>d.balance), 'rgba(74,127,203,0.45)', true),
      line('Interest paid (fixed+var)', dFix.map(d=>d.cumInterest), '#e06030', false),
      line('Interest paid (var only)',  dVar.map(d=>d.cumInterest), 'rgba(224,96,48,0.45)', true),
    ];
    if (mortgageChart) mortgageChart.destroy();
    mortgageChart = new Chart(
      document.getElementById('mortgage-chart').getContext('2d'),
      { type: 'line', data: { labels, datasets }, options: makeChartOptions(fixYears) }
    );
  }

  const pmtForEF = r.pmtFix || (r.pmtVarLo + r.pmtVarHi) / 2;
  _summaryMortPmtMonthly = pmtForEF;

  // Take-home left per pay period after mortgage payment
  {
    const budget = blockBudget('mort-only12');
    const pp     = budget.pp;
    const fixLab = document.getElementById('res-mort-left-fix-label');
    const varLab = document.getElementById('res-mort-left-label');
    if (fixLab) fixLab.textContent = `Left per period (fixed pmt, ÷${pp})`;
    if (varLab) varLab.textContent = `Left per period (÷${pp})`;
    if (budget.perPeriod > 0) {
      if (fixYears === 0) {
        document.getElementById('res-row-mort-left-fix').style.display = 'none';
        const lo = budget.perPeriod - r.pmtVarLo * 12 / pp;
        const hi = budget.perPeriod - r.pmtVarHi * 12 / pp;
        set('res-mort-left', varMin === varMax ? fmt(lo) : fmtRange(Math.min(lo, hi), Math.max(lo, hi)));
      } else {
        document.getElementById('res-row-mort-left-fix').style.display = '';
        set('res-mort-left-fix', fmt(budget.perPeriod - r.pmtFix * 12 / pp));
        const lo = budget.perPeriod - r.pmtVarLo * 12 / pp;
        const hi = budget.perPeriod - r.pmtVarHi * 12 / pp;
        set('res-mort-left', varMin === varMax ? fmt(lo) : fmtRange(Math.min(lo, hi), Math.max(lo, hi)));
      }
    } else {
      document.getElementById('res-row-mort-left-fix').style.display = 'none';
      set('res-mort-left', '—');
    }
  }

  emit('mortgageUpdate', {
    principal, term, fixYears,
    fixRate: fixYears > 0 ? fixRate : 0,
    varMin, varMax, avgVar,
    pmtFixed: r.pmtFix, pmtVarLo: r.pmtVarLo, pmtVarHi: r.pmtVarHi,
    pmtForEF,
  });
}

// ── Mortgage — fix-years options ──────────────────────────────

function updateFixYearsOptions() {
  const term    = parseInt(document.getElementById('loan-term').value, 10) || 25;
  const current = parseInt(document.getElementById('fix-years').value, 10);
  const base    = [0, 1, 3, 5, 10, 15, 20, 25, 30, 35, 40].filter(y => y < term);
  const opts    = base.includes(term) ? base : [...base, term];
  const sel     = document.getElementById('fix-years');
  sel.innerHTML = '';
  opts.forEach(y => {
    const o = document.createElement('option');
    o.value = y;
    o.textContent = y === 0 ? 'No fix' : y === 1 ? '1 year' : `${y} years`;
    sel.appendChild(o);
  });
  sel.value = opts.includes(current) ? current : 0;
}

// ── Mortgage — wiring ─────────────────────────────────────────

document.getElementById('loan-term').addEventListener('input', function () {
  document.getElementById('loan-term-display').textContent = this.value + ' years';
  updateFixYearsOptions();
  runMortgageCalc();
});

function syncDownPct() {
  const price = parseFloat(document.getElementById('property-price').value) || 0;
  const down  = parseFloat(document.getElementById('down-payment').value)   || 0;
  const pct   = price > 0 ? Math.round(Math.min(down / price * 100, 100)) : 0;
  document.getElementById('down-payment-pct').value = pct;
  document.getElementById('down-pct-display').textContent = pct + '%';
}

document.getElementById('property-price').addEventListener('input', function () {
  const price = parseFloat(this.value) || 0;
  const pct   = parseInt(document.getElementById('down-payment-pct').value, 10);
  document.getElementById('down-payment').value = price > 0 ? Math.round(price * pct / 100) : '';
  runMortgageCalc();
});

document.getElementById('down-payment').addEventListener('input', function () {
  syncDownPct(); runMortgageCalc();
});

document.getElementById('down-payment-pct').addEventListener('input', function () {
  const price = parseFloat(document.getElementById('property-price').value) || 0;
  const pct   = parseInt(this.value, 10);
  document.getElementById('down-pct-display').textContent = pct + '%';
  document.getElementById('down-payment').value = price > 0 ? Math.round(price * pct / 100) : '';
  runMortgageCalc();
});

['var-min', 'var-max', 'fix-rate'].forEach(id =>
  document.getElementById(id).addEventListener('input', runMortgageCalc));
document.getElementById('fix-years').addEventListener('change', runMortgageCalc);

// ── Down payment savings ──────────────────────────────────────

let dpLinked = true;
let dpNetAnnual = 0;
let efLinked = true;

function runDownpaymentCalc() {
  const dpSection = document.getElementById('downpayment-savings');
  if (!isSectionEnabled('dp-enabled')) {
    dpSection?.classList.add('section-disabled');
    ['dp-res-target','dp-res-saved','dp-res-needed','dp-res-monthly',
     'dp-res-months','dp-res-date','dp-res-left'].forEach(id => set(id, '—'));
    return;
  }
  dpSection?.classList.remove('section-disabled');
  const saved   = parseFloat(document.getElementById('dp-saved').value)   || 0;
  const target  = parseFloat(document.getElementById('dp-target').value)  || 0;
  const monthly = parseFloat(document.getElementById('dp-monthly').value) || 0;
  const needed  = Math.max(0, target - saved);
  const budget  = blockBudget('dp-only12');
  const pp      = budget.pp;

  set('dp-res-target',  target  > 0 ? fmt(target)  : '—');
  set('dp-res-saved',   saved   > 0 ? fmt(saved)   : '—');

  if (target > 0 && saved >= target) {
    set('dp-res-needed', '—');
    set('dp-res-monthly', monthly > 0 ? fmt(monthly) : '—');
    set('dp-res-months', '—');
    set('dp-res-date',   'Already reached');
  } else {
    set('dp-res-needed',  needed > 0 ? fmt(needed) : '—');
    set('dp-res-monthly', monthly > 0 ? fmt(monthly) : '—');

    if (monthly > 0 && needed > 0) {
      const periodsNeeded  = Math.ceil(needed / monthly);
      const calendarMonths = Math.ceil(periodsNeeded * 12 / pp);
      const now    = new Date();
      const reach  = new Date(now.getFullYear(), now.getMonth() + calendarMonths, 1);
      set('dp-res-months', fmtMonths(calendarMonths));
      set('dp-res-date',   reach.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));
    } else {
      set('dp-res-months', '—');
      set('dp-res-date',   '—');
    }
  }

  // Take-home left per pay period after savings
  document.getElementById('dp-res-left-label').textContent =
    `Take-home left per pay period (÷${pp})`;
  if (budget.perPeriod > 0) {
    set('dp-res-left', fmt(budget.perPeriod - monthly));
  } else {
    set('dp-res-left', '—');
  }

}

function dpSetFromPct(netMonthly) {
  const pct     = parseInt(document.getElementById('dp-pct').value, 10);
  const monthly = netMonthly > 0 ? Math.round(netMonthly * pct / 100) : 0;
  document.getElementById('dp-monthly').value = monthly || '';
  document.getElementById('dp-pct-display').textContent = pct + '%';
}

document.getElementById('dp-pct').addEventListener('input', function () {
  dpLinked = true;
  document.getElementById('dp-sync-badge').textContent = 'auto';
  document.getElementById('dp-sync-badge').classList.remove('manual');
  const netMonthly = parseFloat(document.getElementById('dp-monthly').dataset.netMonthly || 0);
  dpSetFromPct(netMonthly);
  runDownpaymentCalc();
});

document.getElementById('dp-monthly').addEventListener('input', function () {
  dpLinked = false;
  document.getElementById('dp-sync-badge').textContent = 'manual';
  document.getElementById('dp-sync-badge').classList.add('manual');
  runDownpaymentCalc();
});

document.getElementById('dp-saved').addEventListener('input', runDownpaymentCalc);
document.getElementById('dp-target').addEventListener('input', function () {
  const target = parseFloat(this.value) || 0;
  if (target > 0) {
    document.getElementById('down-payment').value = target;
    syncDownPct();
    runMortgageCalc();
  }
  runDownpaymentCalc();
});

on('taxUpdate', ({ netMonthly, netAnnual, payPeriods }) => {
  incomePayPeriods = payPeriods || 14;
  taxNetAnnual    = netAnnual  || 0;
  taxNetPerPeriod = payPeriods > 0 ? taxNetAnnual / payPeriods : 0;
  dpNetAnnual     = taxNetAnnual;   // kept for legacy reference in runDownpaymentCalc
  updatePPRows(incomePayPeriods);
  document.getElementById('dp-monthly').dataset.netMonthly = netMonthly;
  if (dpLinked) { dpSetFromPct(netMonthly); }
  runDownpaymentCalc();
});

// ── Overpayment — math ────────────────────────────────────────

// annualLump: paid once per year (at month 12, 24, ...)
// increasePct: % extra on top of standard payment (0-50), applied to principal
// increaseMonths: how many months per year the increase applies (1-6)
function generateOverpaymentAmort(principal, totalMonths, fixRate, fixMonths, varRate,
                                   annualLump, increasePct, increaseMonths, penaltyPct) {
  let balance     = principal;
  let penaltyCost = 0;
  let cumInterest = 0;

  const pmtFix = (fixMonths > 0 && fixRate > 0)
    ? annuityPayment(principal, fixRate, totalMonths) : 0;
  let pmtVar = fixMonths === 0
    ? annuityPayment(balance, varRate, totalMonths) : 0;

  const data = [{ year: 0, balance, cumInterest }];
  let m = 0;

  for (m = 1; m <= totalMonths; m++) {
    if (balance <= 0.01) { m--; break; }

    if (m === fixMonths + 1 && fixMonths > 0)
      pmtVar = annuityPayment(Math.max(0, balance), varRate, totalMonths - fixMonths);

    const inFixed  = fixMonths > 0 && m <= fixMonths;
    const r        = (inFixed ? fixRate : varRate) / 100 / 12;
    const stdPmt   = inFixed ? pmtFix : pmtVar;
    const interest = balance * r;
    cumInterest   += interest;
    balance        = Math.max(0, balance - (stdPmt - interest));

    // Increased monthly payment: extra goes straight to principal
    const monthInYear = ((m - 1) % 12) + 1;
    if (increasePct > 0 && increaseMonths > 0 && monthInYear <= increaseMonths) {
      const extra = Math.min(stdPmt * (increasePct / 100), balance);
      penaltyCost += balance * (penaltyPct / 100);  // % of remaining principal
      balance      = Math.max(0, balance - extra);
    }

    // Annual lump sum at end of each year
    if (annualLump > 0 && m % 12 === 0) {
      const lump = Math.min(annualLump, balance);
      penaltyCost += balance * (penaltyPct / 100);  // % of remaining principal
      balance      = Math.max(0, balance - lump);
    }

    if (m % 12 === 0 || balance <= 0.01)
      data.push({ year: m / 12, balance, cumInterest });
    if (balance <= 0.01) break;
  }

  return { data, months: m, totalInterest: cumInterest, penaltyCost };
}

// ── Overpayment — display ─────────────────────────────────────

let overpaymentChart = null;
let opLinked = false;
let mortgageState = null;

function runOverpaymentCalc() {
  const opSection = document.getElementById('overpayment');
  if (!isSectionEnabled('op-enabled')) {
    opSection?.classList.add('section-disabled');
    ['op-res-orig-term','op-res-new-term','op-res-time-saved',
     'op-res-int-orig','op-res-int-with','op-res-net-saved','op-res-op-pp',
     'op-res-left-std','op-res-left-op'].forEach(id => set(id, '—'));
    if (overpaymentChart) { overpaymentChart.destroy(); overpaymentChart = null; }
    _summaryOpMonthlyEquiv = 0;
    _summaryIntSaved = 0;
    emit('overpaymentUpdate', { monthlyEquiv: 0 });
    return;
  }
  opSection?.classList.remove('section-disabled');
  if (!mortgageState || mortgageState.principal <= 0) {
    ['op-res-orig-term','op-res-new-term','op-res-time-saved',
     'op-res-int-orig','op-res-int-with','op-res-net-saved','op-res-op-pp',
     'op-res-left-std','op-res-left-op']
      .forEach(id => set(id, '—'));
    if (overpaymentChart) { overpaymentChart.destroy(); overpaymentChart = null; }
    _summaryOpMonthlyEquiv = 0;
    _summaryIntSaved = 0;
    emit('overpaymentUpdate', { monthlyEquiv: 0 });
    return;
  }

  const { principal, term, fixYears, fixRate, avgVar, pmtFixed, pmtVarLo, pmtVarHi } = mortgageState;
  const totalMonths  = term * 12;
  const fixMonths    = fixYears * 12;
  const annualLump   = parseFloat(document.getElementById('op-annual-lump').value) || 0;
  const increasePct  = parseFloat(document.getElementById('op-increase-pct').value)   || 0;
  const increaseMo   = parseInt(document.getElementById('op-increase-months').value, 10);
  const penalty      = 0;

  // Baseline (no overpayment)
  const baseData  = generateAmortData(principal, totalMonths, fixRate, fixMonths, avgVar);
  const baseInt   = baseData[baseData.length - 1].cumInterest;

  // With overpayment
  const op          = generateOverpaymentAmort(principal, totalMonths, fixRate, fixMonths,
                                                avgVar, annualLump, increasePct, increaseMo, penalty);
  const monthsSaved = totalMonths - op.months;
  const netSaved    = baseInt - op.totalInterest - op.penaltyCost;

  set('op-res-orig-term',  fmtMonths(totalMonths));
  set('op-res-new-term',   fmtMonths(op.months));
  set('op-res-time-saved', monthsSaved > 0 ? fmtMonths(monthsSaved) : '—');
  set('op-res-int-orig',   fmt(baseInt));
  set('op-res-int-with',   fmt(op.totalInterest));
  set('op-res-net-saved',  fmt(Math.max(0, netSaved)));

  // Chart
  const maxYear  = Math.max(term, op.months / 12);
  const labels   = Array.from({ length: Math.ceil(maxYear) + 1 }, (_, i) => i);
  const datasets = [
    line('Principal (no overpayment)',       baseData.map(d=>d.balance),      '#4a7fcb', true),
    line('Principal (with overpayment)',     op.data.map(d=>d.balance),       '#4a7fcb', false),
    line('Interest paid (no overpayment)',   baseData.map(d=>d.cumInterest),  '#e06030', true),
    line('Interest paid (with overpayment)', op.data.map(d=>d.cumInterest),   '#e06030', false),
  ];

  if (overpaymentChart) overpaymentChart.destroy();
  overpaymentChart = new Chart(
    document.getElementById('overpayment-chart').getContext('2d'),
    { type: 'line', data: { labels, datasets }, options: makeChartOptions(fixYears) }
  );

  // Monthly equivalent for EF: annual lump averaged + increased-payment average
  const stdPmt       = pmtFixed || (pmtVarLo + pmtVarHi) / 2;
  const increaseAvg  = stdPmt * (increasePct / 100) * increaseMo / 12;
  const monthlyEquiv = annualLump / 12 + increaseAvg;
  _summaryOpMonthlyEquiv = monthlyEquiv;
  _summaryIntSaved = Math.max(0, netSaved);

  // Take-home left per pay period (standard and with overpayment)
  {
    const budget  = blockBudget('op-only12');
    const pp      = budget.pp;
    const opPpLab = document.getElementById('op-res-op-pp-label');
    const stdLab  = document.getElementById('op-res-left-std-label');
    const opLab   = document.getElementById('op-res-left-op-label');
    if (opPpLab) opPpLab.textContent = `Overpayment per period (÷${pp})`;
    if (stdLab) stdLab.textContent = `Left per period (std pmt, ÷${pp})`;
    if (opLab)  opLab.textContent  = `Left per period (with overpayment, ÷${pp})`;
    set('op-res-op-pp', monthlyEquiv > 0 ? fmt(monthlyEquiv * 12 / pp) : '—');
    if (budget.perPeriod > 0) {
      set('op-res-left-std', fmt(budget.perPeriod - stdPmt * 12 / pp));
      set('op-res-left-op',  fmt(budget.perPeriod - (stdPmt + monthlyEquiv) * 12 / pp));
    } else {
      set('op-res-left-std', '—');
      set('op-res-left-op',  '—');
    }
  }

  emit('overpaymentUpdate', { monthlyEquiv });
}

function opSetFromPct() {
  const pct    = parseInt(document.getElementById('op-annual-pct').value, 10);
  const budget = blockBudget('op-only12');
  const annual = budget.annual > 0 ? Math.round(budget.annual * pct / 100) : 0;
  document.getElementById('op-annual-lump').value = annual || '';
  document.getElementById('op-annual-pct-display').textContent = pct + '%';
}

document.getElementById('op-annual-pct').addEventListener('input', function () {
  opLinked = true;
  document.getElementById('op-sync-badge').textContent = 'auto';
  document.getElementById('op-sync-badge').classList.remove('manual');
  opSetFromPct();
  runOverpaymentCalc();
});

document.getElementById('op-annual-lump').addEventListener('input', function () {
  opLinked = false;
  document.getElementById('op-sync-badge').textContent = 'manual';
  document.getElementById('op-sync-badge').classList.add('manual');
  runOverpaymentCalc();
});

document.getElementById('op-increase-pct').addEventListener('input', runOverpaymentCalc);
document.getElementById('op-increase-months').addEventListener('change', runOverpaymentCalc);

on('taxUpdate', () => {
  if (opLinked) opSetFromPct();
  runOverpaymentCalc();
});

on('mortgageUpdate', state => {
  mortgageState = state;
  if (state.principal > 0) {
    set('op-loan-display', fmt(state.principal));
    const rateStr = state.fixYears > 0
      ? `${state.fixRate}% fixed × ${state.fixYears}yr, then ${state.varMin}–${state.varMax}% variable`
      : `${state.varMin}–${state.varMax}% variable`;
    set('op-rate-display', rateStr);
  } else {
    set('op-loan-display', '—');
    set('op-rate-display', '—');
  }
  runOverpaymentCalc();
});

// ── Emergency Fund ────────────────────────────────────────────

function runEmergencyFundCalc() {
  const efSection = document.getElementById('emergency-fund');
  if (!isSectionEnabled('ef-enabled')) {
    efSection?.classList.add('section-disabled');
    ['ef-res-housing','ef-res-total','ef-res-target','ef-res-current',
     'ef-res-gap','ef-res-months','ef-res-date','ef-res-left'].forEach(id => set(id, '—'));
    return;
  }
  efSection?.classList.remove('section-disabled');
  const mortgagePmt  = parseFloat(document.getElementById('ef-mortgage-pmt').value)    || 0;
  const overpayment  = parseFloat(document.getElementById('ef-overpayment').value)     || 0;
  const other        = parseFloat(document.getElementById('ef-other').value)           || 0;
  const months       = parseInt(document.getElementById('ef-months').value, 10);
  const current      = parseFloat(document.getElementById('ef-current-savings').value) || 0;
  const monthlySave  = parseFloat(document.getElementById('ef-monthly-savings').value) || 0;

  const housing    = mortgagePmt + overpayment;
  const totalMo    = housing + other;
  const targetFund = totalMo * months;
  const gap        = Math.max(0, targetFund - current);

  set('ef-res-housing', housing    > 0 ? fmt(housing)    : '—');
  set('ef-res-total',   totalMo    > 0 ? fmt(totalMo)    : '—');
  set('ef-res-target',  targetFund > 0 ? fmt(targetFund) : '—');
  set('ef-res-current', current    > 0 ? fmt(current)    : '—');
  set('ef-res-gap',     targetFund > 0 ? (gap === 0 ? 'Fully funded' : fmt(gap)) : '—');

  if (monthlySave > 0 && gap > 0) {
    const moNeeded = Math.ceil(gap / monthlySave);
    const now      = new Date();
    const reach    = new Date(now.getFullYear(), now.getMonth() + moNeeded, 1);
    set('ef-res-months', fmtMonths(moNeeded));
    set('ef-res-date',   reach.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));
  } else if (gap <= 0 && targetFund > 0) {
    set('ef-res-months', '—');
    set('ef-res-date',   'Already funded');
  } else {
    set('ef-res-months', '—');
    set('ef-res-date',   '—');
  }

  // Take-home left per pay period after EF savings
  {
    const budget = blockBudget('ef-only12');
    const pp     = budget.pp;
    const efLab  = document.getElementById('ef-res-left-label');
    if (efLab) efLab.textContent = `Take-home left per period (÷${pp})`;
    if (budget.perPeriod > 0) {
      set('ef-res-left', fmt(budget.perPeriod - (totalMo + monthlySave) * 12 / pp));
    } else {
      set('ef-res-left', '—');
    }
  }

}

document.getElementById('ef-months').addEventListener('input', function () {
  document.getElementById('ef-months-display').textContent = this.value + ' months';
  runEmergencyFundCalc();
});

['ef-mortgage-pmt','ef-overpayment','ef-other','ef-current-savings']
  .forEach(id => document.getElementById(id).addEventListener('input', runEmergencyFundCalc));

function efSetFromPct() {
  const pct     = parseInt(document.getElementById('ef-pct').value, 10);
  const budget  = blockBudget('ef-only12');
  const monthly = budget.annual > 0 ? Math.round(budget.annual / 12 * pct / 100) : 0;
  document.getElementById('ef-monthly-savings').value = monthly || '';
  document.getElementById('ef-pct-display').textContent = pct + '%';
}

document.getElementById('ef-pct').addEventListener('input', function () {
  efLinked = true;
  document.getElementById('ef-sync-badge').textContent = 'auto';
  document.getElementById('ef-sync-badge').classList.remove('manual');
  efSetFromPct();
  runEmergencyFundCalc();
});

document.getElementById('ef-monthly-savings').addEventListener('input', function () {
  efLinked = false;
  document.getElementById('ef-sync-badge').textContent = 'manual';
  document.getElementById('ef-sync-badge').classList.add('manual');
  runEmergencyFundCalc();
});

on('taxUpdate', () => {
  if (efLinked) efSetFromPct();
  runEmergencyFundCalc();
});

on('mortgageUpdate', state => {
  if (state.principal > 0) {
    const pmt = state.pmtFixed || Math.round((state.pmtVarLo + state.pmtVarHi) / 2);
    document.getElementById('ef-mortgage-pmt').value = Math.round(pmt);
    runEmergencyFundCalc();
  }
});

on('overpaymentUpdate', ({ monthlyEquiv }) => {
  document.getElementById('ef-overpayment').value = monthlyEquiv > 0 ? Math.round(monthlyEquiv) : '';
  runEmergencyFundCalc();
});


// ── Generic block preset helpers ──────────────────────────────

function presetLoad(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}

function presetSave(key, entry) {
  const list = presetLoad(key);
  list.push(entry);
  localStorage.setItem(key, JSON.stringify(list));
}

function presetDelete(key, idx) {
  const list = presetLoad(key).filter((_, i) => i !== idx);
  localStorage.setItem(key, JSON.stringify(list));
}

function renderPresets(containerId, key, loadFn) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = '';
  presetLoad(key).forEach((entry, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'lru-chip pinned';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = entry.name;
    chip.appendChild(nameSpan);
    chip.addEventListener('click', () => loadFn(entry));
    const del = document.createElement('span');
    del.className = 'pin-del';
    del.textContent = '×';
    del.addEventListener('click', e => {
      e.stopPropagation();
      presetDelete(key, idx);
      renderPresets(containerId, key, loadFn);
    });
    chip.appendChild(del);
    el.appendChild(chip);
  });
}

function wirePinBtn(btnId, nameInputId, containerId, key, getValuesFn, loadFn) {
  document.getElementById(btnId)?.addEventListener('click', () => {
    const name = document.getElementById(nameInputId).value.trim();
    if (!name) return;
    presetSave(key, { name, ...getValuesFn() });
    document.getElementById(nameInputId).value = '';
    renderPresets(containerId, key, loadFn);
  });
}

// ── Income & Tax presets ──────────────────────────────────────

const IT_PRESET_KEY = 'preset_income_tax';

function itGetValues() {
  return {
    employmentType:  document.getElementById('employment-type').value,
    annualSalaries:  document.getElementById('annual-salaries').value,
    grossAnnual:     document.getElementById('gross-annual').value,
    efkaAnnual:      document.getElementById('efka-annual').value,
    dependentChildren: document.getElementById('dependent-children').value,
    taxResidence:    document.getElementById('tax-residence-transfer').checked,
  };
}

function itLoadPreset(entry) {
  document.getElementById('employment-type').value = entry.employmentType;
  document.getElementById('annual-salaries').value = entry.annualSalaries;
  document.getElementById('gross-annual').value     = entry.grossAnnual;
  document.getElementById('efka-annual').value      = entry.efkaAnnual || '';
  document.getElementById('dependent-children').value = entry.dependentChildren;
  document.getElementById('tax-residence-transfer').checked = entry.taxResidence;
  document.getElementById('efka-manual-field').style.display =
    entry.employmentType === 'employee' ? 'none' : '';
  const annual = parseFloat(entry.grossAnnual) || 0;
  const n      = parseInt(entry.annualSalaries, 10) || 14;
  document.getElementById('gross-monthly').value = annual > 0 ? Math.round(annual / n) : '';
  runTaxCalc();
}

// ── Down Payment presets ──────────────────────────────────────

const DP_PRESET_KEY = 'preset_dp_saving';

function dpGetValues() {
  return {
    dpSaved:   document.getElementById('dp-saved').value,
    dpTarget:  document.getElementById('dp-target').value,
    dpMonthly: document.getElementById('dp-monthly').value,
    dpPct:     document.getElementById('dp-pct').value,
  };
}

function dpLoadPreset(entry) {
  if (entry.dpSaved   !== undefined) document.getElementById('dp-saved').value   = entry.dpSaved;
  if (entry.dpTarget  !== undefined) document.getElementById('dp-target').value  = entry.dpTarget;
  if (entry.dpMonthly !== undefined) document.getElementById('dp-monthly').value = entry.dpMonthly;
  if (entry.dpPct     !== undefined) {
    document.getElementById('dp-pct').value = entry.dpPct;
    document.getElementById('dp-pct-display').textContent = entry.dpPct + '%';
  }
  dpLinked = false;
  document.getElementById('dp-sync-badge').textContent = 'manual';
  document.getElementById('dp-sync-badge').classList.add('manual');
  runDownpaymentCalc();
}

// ── Loan (price / down payment / term) presets ────────────────

const LOAN_PRESET_KEY = 'preset_loan';

function loanGetValues() {
  return {
    propertyPrice: document.getElementById('property-price').value,
    downPayment:   document.getElementById('down-payment').value,
    loanTerm:      document.getElementById('loan-term').value,
  };
}

function loanLoadPreset(entry) {
  if (entry.propertyPrice !== undefined) document.getElementById('property-price').value = entry.propertyPrice;
  if (entry.downPayment   !== undefined) document.getElementById('down-payment').value   = entry.downPayment;
  if (entry.loanTerm      !== undefined) {
    document.getElementById('loan-term').value = entry.loanTerm;
    document.getElementById('loan-term-display').textContent = entry.loanTerm + ' years';
    updateFixYearsOptions();
  }
  syncDownPct();
  runMortgageCalc();
}

// ── Overpayment presets ───────────────────────────────────────

const OP_PRESET_KEY = 'preset_overpayment';

function opGetValues() {
  return {
    opAnnualLump:    document.getElementById('op-annual-lump').value,
    opAnnualPct:     document.getElementById('op-annual-pct').value,
    opIncreasePct:   document.getElementById('op-increase-pct').value,
    opIncreaseMonths: document.getElementById('op-increase-months').value,
  };
}

function opLoadPreset(entry) {
  if (entry.opAnnualLump    !== undefined) document.getElementById('op-annual-lump').value     = entry.opAnnualLump;
  if (entry.opAnnualPct     !== undefined) {
    document.getElementById('op-annual-pct').value = entry.opAnnualPct;
    document.getElementById('op-annual-pct-display').textContent = entry.opAnnualPct + '%';
  }
  if (entry.opIncreasePct   !== undefined) document.getElementById('op-increase-pct').value   = entry.opIncreasePct;
  if (entry.opIncreaseMonths !== undefined) document.getElementById('op-increase-months').value = entry.opIncreaseMonths;
  opLinked = false;
  document.getElementById('op-sync-badge').textContent = 'manual';
  document.getElementById('op-sync-badge').classList.add('manual');
  runOverpaymentCalc();
}

// ── Emergency Fund presets ────────────────────────────────────

const EF_PRESET_KEY = 'preset_ef';

function efGetValues() {
  return {
    efOther:          document.getElementById('ef-other').value,
    efMonths:         document.getElementById('ef-months').value,
    efCurrentSavings: document.getElementById('ef-current-savings').value,
    efMonthlySavings: document.getElementById('ef-monthly-savings').value,
    efPct:            document.getElementById('ef-pct').value,
  };
}

function efLoadPreset(entry) {
  if (entry.efOther          !== undefined) document.getElementById('ef-other').value           = entry.efOther;
  if (entry.efMonths         !== undefined) {
    document.getElementById('ef-months').value = entry.efMonths;
    document.getElementById('ef-months-display').textContent = entry.efMonths + ' months';
  }
  if (entry.efCurrentSavings !== undefined) document.getElementById('ef-current-savings').value = entry.efCurrentSavings;
  if (entry.efMonthlySavings !== undefined) document.getElementById('ef-monthly-savings').value  = entry.efMonthlySavings;
  if (entry.efPct            !== undefined) {
    document.getElementById('ef-pct').value = entry.efPct;
    document.getElementById('ef-pct-display').textContent = entry.efPct + '%';
  }
  efLinked = false;
  document.getElementById('ef-sync-badge').textContent = 'manual';
  document.getElementById('ef-sync-badge').classList.add('manual');
  runEmergencyFundCalc();
}

// ── Pinned scenarios ──────────────────────────────────────────

const PINNED_SCENARIO_KEY = 'mortgage_pinned_scenarios';

function pinnedLoad() {
  try { return JSON.parse(localStorage.getItem(PINNED_SCENARIO_KEY) || '[]'); }
  catch { return []; }
}

function pinnedSave(list) {
  localStorage.setItem(PINNED_SCENARIO_KEY, JSON.stringify(list));
}

function renderPinned() {
  const list = pinnedLoad();
  const el   = document.getElementById('pinned-scenarios');
  if (!el) return;
  el.innerHTML = '';
  list.forEach((entry, idx) => {
    const chip       = document.createElement('button');
    chip.type        = 'button';
    chip.className   = 'lru-chip pinned';
    chip.title       = fmtScenario(entry);
    const nameSpan   = document.createElement('span');
    nameSpan.textContent = entry.name;
    chip.appendChild(nameSpan);
    chip.addEventListener('click', () => loadScenario(entry));

    const del        = document.createElement('span');
    del.className    = 'pin-del';
    del.textContent  = '×';
    del.addEventListener('click', e => {
      e.stopPropagation();
      const updated = pinnedLoad().filter((_, i) => i !== idx);
      pinnedSave(updated);
      renderPinned();
    });
    chip.appendChild(del);
    el.appendChild(chip);
  });
}

document.getElementById('pin-scenario-btn')?.addEventListener('click', () => {
  const name   = document.getElementById('pin-scenario-name').value.trim();
  if (!name) return;
  const fixYears = parseInt(document.getElementById('fix-years').value, 10);
  const fixRate  = parseFloat(document.getElementById('fix-rate').value) || null;
  const varMin   = parseFloat(document.getElementById('var-min').value);
  const varMax   = parseFloat(document.getElementById('var-max').value);
  if (!varMin || !varMax) return;
  const list = pinnedLoad();
  list.push({ name, fixYears, fixRate, varMin, varMax });
  pinnedSave(list);
  document.getElementById('pin-scenario-name').value = '';
  renderPinned();
});

// ── CSV copy ──────────────────────────────────────────────────

function buildCSV(headers, values) {
  const escape = v => { const s = String(v); return s.includes(',') ? `"${s}"` : s; };
  return headers.map(escape).join(',') + '\n' + values.map(escape).join(',');
}

function copyToClipboard(text, btnId) {
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const orig = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = orig; }, 1500);
  });
}

function copyITCsv() {
  const grossAnnual    = parseFloat(document.getElementById('gross-annual').value) || 0;
  if (grossAnnual <= 0) return;
  const employmentType = document.getElementById('employment-type').value;
  const numChildren    = parseInt(document.getElementById('dependent-children').value, 10);
  const efkaManual     = parseFloat(document.getElementById('efka-annual').value) || 0;
  const numSalaries    = parseInt(document.getElementById('annual-salaries').value, 10);
  const taxResidence   = document.getElementById('tax-residence-transfer').checked;
  const r              = calcIncomeTax(grossAnnual, employmentType, numChildren, efkaManual, taxResidence);
  const headers = ['employment_type','annual_salaries','gross_annual','efka_annual',
                   'dependent_children','tax_residence',
                   'efka_contributions','taxable_income','raw_tax','reduction',
                   'income_tax','effective_rate_pct','net_annual','net_monthly'];
  const values  = [employmentType, numSalaries, grossAnnual,
                   employmentType === 'self-employed' ? efkaManual : '',
                   numChildren, taxResidence,
                   Math.round(r.efka), Math.round(r.taxableIncome), Math.round(r.rawTax),
                   Math.round(r.reduction), Math.round(r.incomeTax),
                   r.effectiveRate.toFixed(2), Math.round(r.netAnnual),
                   Math.round(r.netAnnual / numSalaries)];
  copyToClipboard(buildCSV(headers, values), 'it-csv-btn');
}

function copyDpCsv() {
  const saved   = parseFloat(document.getElementById('dp-saved').value)   || 0;
  const target  = parseFloat(document.getElementById('dp-target').value)  || 0;
  const monthly = parseFloat(document.getElementById('dp-monthly').value) || 0;
  const pct     = parseInt(document.getElementById('dp-pct').value, 10);
  const needed  = Math.max(0, target - saved);
  const budget  = blockBudget('dp-only12');
  const months  = (monthly > 0 && needed > 0)
    ? Math.ceil(Math.ceil(needed / monthly) * 12 / budget.pp) : '';
  const headers = ['dp_saved','dp_target','dp_monthly_savings','dp_pct',
                   'still_needed','months_to_target'];
  const values  = [saved, target, monthly, pct, needed, months];
  copyToClipboard(buildCSV(headers, values), 'dp-csv-btn');
}

function copyMortgageCsv() {
  const price    = parseFloat(document.getElementById('property-price').value) || 0;
  const down     = parseFloat(document.getElementById('down-payment').value)   || 0;
  const term     = parseInt(document.getElementById('loan-term').value, 10);
  const fixYears = parseInt(document.getElementById('fix-years').value, 10);
  const fixRate  = parseFloat(document.getElementById('fix-rate').value) || 0;
  let   varMin   = parseFloat(document.getElementById('var-min').value)  || 0;
  let   varMax   = parseFloat(document.getElementById('var-max').value)  || 0;
  if (varMin > varMax) [varMin, varMax] = [varMax, varMin];
  const principal = price - down;
  if (principal <= 0 || varMin <= 0 || varMax <= 0) return;
  const r = calcMortgage(principal, term, fixYears, fixYears > 0 ? fixRate : 0, varMin, varMax);
  const headers = ['property_price','down_payment','loan_term_years',
                   'fix_rate_pct','fix_years','var_min_pct','var_max_pct',
                   'loan_amount','monthly_pmt_fix',
                   'monthly_pmt_var_lo','monthly_pmt_var_hi',
                   'total_interest_lo','total_interest_hi',
                   'total_cost_lo','total_cost_hi'];
  const values  = [price, down, term,
                   fixYears > 0 ? fixRate : '', fixYears, varMin, varMax,
                   Math.round(principal),
                   r.pmtFix ? Math.round(r.pmtFix) : '',
                   Math.round(r.pmtVarLo), Math.round(r.pmtVarHi),
                   Math.round(r.intLo), Math.round(r.intHi),
                   Math.round(principal + r.intLo), Math.round(principal + r.intHi)];
  copyToClipboard(buildCSV(headers, values), 'mort-csv-btn');
}

function copyOpCsv() {
  if (!mortgageState || mortgageState.principal <= 0) return;
  const { principal, term, fixYears, fixRate, avgVar } = mortgageState;
  const totalMonths = term * 12;
  const fixMonths   = fixYears * 12;
  const annualLump  = parseFloat(document.getElementById('op-annual-lump').value)  || 0;
  const increasePct = parseFloat(document.getElementById('op-increase-pct').value) || 0;
  const increaseMo  = parseInt(document.getElementById('op-increase-months').value, 10);
  const baseData    = generateAmortData(principal, totalMonths, fixRate, fixMonths, avgVar);
  const baseInt     = baseData[baseData.length - 1].cumInterest;
  const op          = generateOverpaymentAmort(principal, totalMonths, fixRate, fixMonths,
                                               avgVar, annualLump, increasePct, increaseMo, 0);
  const netSaved    = Math.max(0, baseInt - op.totalInterest);
  const headers = ['annual_lump_sum','increase_pct','increase_months_per_year',
                   'orig_term_months','new_term_months','months_saved',
                   'interest_no_op','interest_with_op','net_interest_saved'];
  const values  = [annualLump, increasePct, increaseMo,
                   totalMonths, op.months, Math.max(0, totalMonths - op.months),
                   Math.round(baseInt), Math.round(op.totalInterest), Math.round(netSaved)];
  copyToClipboard(buildCSV(headers, values), 'op-csv-btn');
}

function copyEfCsv() {
  const mortgagePmt = parseFloat(document.getElementById('ef-mortgage-pmt').value)    || 0;
  const overpayment = parseFloat(document.getElementById('ef-overpayment').value)     || 0;
  const other       = parseFloat(document.getElementById('ef-other').value)           || 0;
  const months      = parseInt(document.getElementById('ef-months').value, 10);
  const current     = parseFloat(document.getElementById('ef-current-savings').value) || 0;
  const monthlySave = parseFloat(document.getElementById('ef-monthly-savings').value) || 0;
  const pct         = parseInt(document.getElementById('ef-pct').value, 10);
  const housing     = mortgagePmt + overpayment;
  const totalMo     = housing + other;
  const targetFund  = totalMo * months;
  const gap         = Math.max(0, targetFund - current);
  const moNeeded    = monthlySave > 0 && gap > 0 ? Math.ceil(gap / monthlySave) : '';
  const headers = ['mortgage_pmt','overpayment','other_monthly','coverage_months',
                   'current_savings','monthly_savings','ef_pct',
                   'housing_monthly','total_monthly','target_fund','gap','months_to_target'];
  const values  = [mortgagePmt, overpayment, other, months, current, monthlySave, pct,
                   Math.round(housing), Math.round(totalMo), Math.round(targetFund),
                   Math.round(gap), moNeeded];
  copyToClipboard(buildCSV(headers, values), 'ef-csv-btn');
}

// ── Wire block pin buttons ────────────────────────────────────

wirePinBtn('it-pin-btn',   'it-pin-name',   'it-presets',   IT_PRESET_KEY,   itGetValues,   itLoadPreset);
wirePinBtn('dp-pin-btn',   'dp-pin-name',   'dp-presets',   DP_PRESET_KEY,   dpGetValues,   dpLoadPreset);
wirePinBtn('loan-pin-btn', 'loan-pin-name', 'loan-presets', LOAN_PRESET_KEY, loanGetValues, loanLoadPreset);
wirePinBtn('op-pin-btn',   'op-pin-name',   'op-presets',   OP_PRESET_KEY,   opGetValues,   opLoadPreset);
wirePinBtn('ef-pin-btn',   'ef-pin-name',   'ef-presets',   EF_PRESET_KEY,   efGetValues,   efLoadPreset);

// ── Field persistence ─────────────────────────────────────────

const PERSIST_IDS = [
  'employment-type','annual-salaries','gross-annual','efka-annual',
  'dependent-children','tax-residence-transfer',
  'property-price','down-payment','down-payment-pct','loan-term',
  'fix-rate','fix-years','var-min','var-max',
  'dp-saved','dp-target','dp-monthly','dp-pct',
  'op-annual-lump','op-annual-pct','op-increase-pct','op-increase-months',
  'dp-only12','mort-only12','op-only12','ef-only12',
  'mort-enabled','dp-enabled','op-enabled','ef-enabled',
  'ef-other','ef-months','ef-current-savings','ef-monthly-savings','ef-pct',
];

function fieldSave(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const val = el.type === 'checkbox' ? String(el.checked) : el.value;
  if (val !== '') localStorage.setItem('field:' + id, val);
}

function fieldRestoreAll() {
  const savedTerm = localStorage.getItem('field:loan-term');
  if (savedTerm) document.getElementById('loan-term').value = savedTerm;
  updateFixYearsOptions();

  PERSIST_IDS.forEach(id => {
    if (id === 'loan-term') return;
    const el  = document.getElementById(id);
    const val = localStorage.getItem('field:' + id);
    if (!el || val === null) return;
    if (el.type === 'checkbox') el.checked = val === 'true';
    else el.value = val;
  });

}

document.addEventListener('input',  e => { if (e.target.id) fieldSave(e.target.id); });
document.addEventListener('change', e => { if (e.target.id) fieldSave(e.target.id); });

// ── App initialisation ────────────────────────────────────────

function initApp() {
  fieldRestoreAll();

  document.getElementById('loan-term-display').textContent =
    document.getElementById('loan-term').value + ' years';
  document.getElementById('ef-months-display').textContent =
    document.getElementById('ef-months').value + ' months';
  document.getElementById('dp-pct-display').textContent =
    document.getElementById('dp-pct').value + '%';
  document.getElementById('op-annual-pct-display').textContent =
    document.getElementById('op-annual-pct').value + '%';
  document.getElementById('ef-pct-display').textContent =
    document.getElementById('ef-pct').value + '%';

  const annual = parseFloat(document.getElementById('gross-annual').value) || 0;
  const n      = parseInt(document.getElementById('annual-salaries').value, 10) || 14;
  if (annual > 0) document.getElementById('gross-monthly').value = Math.round(annual / n);

  syncDownPct();

  if (document.getElementById('employment-type').value === 'self-employed')
    document.getElementById('efka-manual-field').style.display = '';

  // Show/hide "Only 12" rows based on income pay periods
  const incomePP = parseInt(document.getElementById('annual-salaries').value, 10) || 14;
  incomePayPeriods = incomePP;
  taxNetPerPeriod  = taxNetAnnual / (incomePP || 14);
  updatePPRows(incomePP);

  // Apply persisted enabled/disabled state
  [['mort-enabled','mortgage'],['dp-enabled','downpayment-savings'],
   ['op-enabled','overpayment'],['ef-enabled','emergency-fund']].forEach(([cbId, secId]) => {
    const cb = document.getElementById(cbId);
    if (cb && !cb.checked) document.getElementById(secId)?.classList.add('section-disabled');
  });

  // Wire enable/disable toggles
  document.getElementById('mort-enabled')?.addEventListener('change', runMortgageCalc);
  document.getElementById('dp-enabled')?.addEventListener('change', runDownpaymentCalc);
  document.getElementById('op-enabled')?.addEventListener('change', runOverpaymentCalc);
  document.getElementById('ef-enabled')?.addEventListener('change', runEmergencyFundCalc);

  // Always start in linked mode — user breaks link by typing in the numeric fields
  dpLinked = true;
  opLinked = false;
  efLinked = true;

  renderPinned();
  renderPresets('it-presets',   IT_PRESET_KEY,   itLoadPreset);
  renderPresets('dp-presets',   DP_PRESET_KEY,   dpLoadPreset);
  renderPresets('loan-presets', LOAN_PRESET_KEY, loanLoadPreset);
  renderPresets('op-presets',   OP_PRESET_KEY,   opLoadPreset);
  renderPresets('ef-presets',   EF_PRESET_KEY,   efLoadPreset);

  document.getElementById('it-csv-btn')?.addEventListener('click', copyITCsv);
  document.getElementById('dp-csv-btn')?.addEventListener('click', copyDpCsv);
  document.getElementById('mort-csv-btn')?.addEventListener('click', copyMortgageCsv);
  document.getElementById('op-csv-btn')?.addEventListener('click', copyOpCsv);
  document.getElementById('ef-csv-btn')?.addEventListener('click', copyEfCsv);

  runTaxCalc();
  runMortgageCalc();
  runDownpaymentCalc();
  runEmergencyFundCalc();
}

initApp();
