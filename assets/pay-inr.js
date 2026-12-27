/* Pay in rupees (UPI, cards, net banking) through Razorpay, for India products only.
   Any element with data-inr-tool="FC4" (and data-inr-open="/fc4-readiness/") stays hidden until the
   licence checker says rupee payment is open for that tool; then it shows the rupee price.
   After payment the buyer goes straight to the tool, where the payment ID opens it. */
(function(){
const LICENCE_URL = 'https://wispy-bonus-8272.casunilkumarfca.workers.dev';
let cfg = null, cfgP = null;
const post = (path, body) => fetch(LICENCE_URL + path, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body||{})}).then(r => r.json());
const fmt = n => '₹' + Number(n).toLocaleString('en-IN');
const ev = (name, p) => { try{ if (window.gtag) gtag('event', name, p); }catch(e){} };
function config(){ if (!cfgP) cfgP = post('/rzp/config').then(c => (cfg = c)).catch(() => (cfg = {enabled:false})); return cfgP; }

async function wire(root){
  const els = (root || document).querySelectorAll('[data-inr-tool]:not([data-inr-wired])');
  if (!els.length) return;
  const c = await config();
  els.forEach(el => {
    el.setAttribute('data-inr-wired', '1');
    const t = el.dataset.inrTool, price = c && c.enabled && c.prices && c.prices[t];
    if (!price) return;
    el.querySelectorAll('[data-inr-price]').forEach(s => s.textContent = fmt(price));
    if (el.matches('a,button')){
      if (!el.querySelector('[data-inr-price]')) el.textContent = (el.dataset.inrLabel || 'Pay {p} in rupees').replace('{p}', fmt(price));
      el.addEventListener('click', e => { e.preventDefault(); buy(t, el.dataset.inrOpen); });
    }
    el.querySelectorAll('[data-inr-pay]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); buy(t, el.dataset.inrOpen); }));
    el.hidden = false; el.style.display = '';
  });
}

function loadCheckout(){
  if (window.Razorpay) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}

function askOrg(name, price){
  return new Promise(resolve => {
    const w = document.createElement('div');
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.style.cssText = 'position:fixed;inset:0;background:rgba(20,24,31,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;';
    w.innerHTML = `<div style="background:#fff;max-width:440px;width:100%;border-radius:10px;padding:22px 22px 18px;font:16px/1.5 system-ui,sans-serif;color:#1c2330;box-shadow:0 10px 40px rgba(0,0,0,.25)">
      <h3 style="margin:0 0 6px;font-size:1.15rem">${name}</h3>
      <p style="margin:0 0 14px;color:#555">${fmt(price)}, paid in rupees by UPI, card or net banking. 12-month licence, one organisation, up to 3 devices. Not useful? Full refund within 30 days, no questions.</p>
      <label for="inr-org" style="display:block;font-weight:600;margin-bottom:4px">Organisation name <span style="font-weight:400;color:#777">(printed on your reports, optional)</span></label>
      <input id="inr-org" type="text" maxlength="120" autocomplete="organization" style="width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #bbb;border-radius:6px;font:inherit">
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">
        <button type="button" data-x style="padding:9px 14px;border:1px solid #bbb;background:#fff;border-radius:6px;font:inherit;cursor:pointer">Cancel</button>
        <button type="button" data-go style="padding:9px 16px;border:0;background:#1f3a5f;color:#fff;border-radius:6px;font:inherit;cursor:pointer">Continue to pay ${fmt(price)}</button>
      </div>
      <p style="margin:12px 0 0;font-size:.82rem;color:#777">Secure payment by Razorpay. Your licence key is the payment ID shown after payment and in Razorpay's email. <a href="/terms.html" target="_blank">Terms</a> · <a href="/refund-policy.html" target="_blank">Refunds</a> · <a href="/privacy.html" target="_blank">Privacy</a></p>
    </div>`;
    document.body.appendChild(w);
    const inp = w.querySelector('#inr-org'); inp.focus();
    const done = v => { w.remove(); resolve(v); };
    w.querySelector('[data-x]').onclick = () => done(null);
    w.querySelector('[data-go]').onclick = () => done(inp.value.trim());
    inp.onkeydown = e => { if (e.key === 'Enter') done(inp.value.trim()); if (e.key === 'Escape') done(null); };
  });
}

async function buy(tool, openPath){
  const c = await config(); const price = c && c.prices && c.prices[tool];
  if (!price) return alertBox('Rupee payment is not open for this item yet. Please use the Gumroad button.');
  const org = await askOrg(nameOf(tool), price);
  if (org === null) return;
  ev('inr_checkout_start', {tool, value: price, currency: 'INR'});
  try{
    const [o] = await Promise.all([post('/rzp/order', {tool, org}), loadCheckout()]);
    if (!o.ok) return alertBox(o.message || 'Could not start the payment.');
    const rzp = new window.Razorpay({
      key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR',
      name: 'CA Sunil Kumar, FCA', description: o.name,
      notes: {tool},
      theme: {color: '#1f3a5f'},
      handler: r => {
        ev('inr_purchase', {tool, value: price, currency: 'INR', transaction_id: r.razorpay_payment_id});
        location.href = (openPath || '/toolkits.html') + '#key=' + encodeURIComponent(r.razorpay_payment_id) + '&new=1';
      }
    });
    rzp.on('payment.failed', () => ev('inr_payment_failed', {tool}));
    rzp.open();
  }catch(e){ alertBox('Could not reach the payment service. Please check your connection and try again.'); }
}
const NAMES = {FC4:'FC-4 Annual Return Readiness Pack', FC6F:'FC-6F Purposes and States Pack', FGT:'FCRA Compliance Oversight for Boards', FCC:'FCRA Compliance Toolkit', F20:'FCRA 20% Admin Expense Monitor', FBR:'FCRA Board Resolutions Pack', FMC:'FCRA in Five Lessons', MAIN:'Institutional Governance Toolkit, Professional Edition', IGQ:'Institutional Governance Toolkit, Executive Edition', DPDP:'DPDP Act Toolkit for NGOs', DONOR:'Funding Shock Early-Warning Sheet', GBR:'Governance Board Report', BCD:'FCRA and Data Protection Compliance Bundle', BFR:'Funder-Ready Starter Bundle'};
const nameOf = t => NAMES[t] || 'Toolkit licence';
function alertBox(msg){
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1c2330;color:#fff;padding:12px 16px;border-radius:8px;z-index:9999;max-width:90%;font:15px/1.4 system-ui,sans-serif';
  d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 7000);
}

window.PayINR = {wire, buy, config};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => wire()); else wire();
})();
