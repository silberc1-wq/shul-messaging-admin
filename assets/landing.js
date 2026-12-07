import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// A sign-in link that lands on the home page (Supabase falls back to the Site URL) goes on to the admin app.
if (/access_token=|error_description=|[?&]code=/.test(location.hash + location.search)) {
  location.replace('app.html' + location.search + location.hash);
  throw new Error('redirecting to sign-in');
}

const cfg = window.SHUL_CONFIG;
const sb = createClient(cfg.supabaseUrl, cfg.supabaseKey);
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => n == null ? '' : '$' + Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 });
const num = n => n == null ? '' : Number(n).toLocaleString();

document.querySelectorAll('[data-brand]').forEach(el => (el.textContent = cfg.brandName));
$('#year').textContent = new Date().getFullYear();
['#support-link', '#support-link-2'].forEach(id => { const a = $(id); if (a) a.href = 'mailto:' + cfg.supportEmail; });

function toast(msg, isError) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show' + (isError ? ' error' : '');
  clearTimeout(t._h); t._h = setTimeout(() => (t.className = ''), 4200);
}

let plans = [];
let period = 'MONTHLY';
let acctType = 'COMMUNITY';

document.querySelectorAll('[data-start]').forEach(b => b.addEventListener('click', () => {
  acctType = b.dataset.start;
  document.querySelectorAll('[data-start]').forEach(x => x.classList.toggle('on', x === b));
  document.getElementById('pricing').scrollIntoView({ behavior: 'smooth' });
  toast(acctType === 'FAMILY' ? 'Great! Now pick a plan for your family.' : 'Great! Now pick a plan for your community.');
}));

async function loadPlans() {
  const { data, error } = await sb.rpc('public_plans');
  if (error) { $('#prices').innerHTML = '<p class="muted">Could not load plans right now.</p>'; return; }
  plans = data || [];
  renderPlans();
}

function renderPlans() {
  $('#prices').innerHTML = plans.map((p, i) => {
    const yearly = period === 'YEARLY';
    const price = yearly ? p.yearly_price : p.monthly_price;
    const hold = p.monthly_price == null;
    const shown = hold ? p.yearly_price : price;
    const unit = hold || yearly ? '/year' : '/month';
    return `<div class="card price ${i === 1 ? 'featured' : ''}">
      <h3>${esc(p.name)}</h3>
      <div class="muted small">${esc(p.tagline || '')}</div>
      <div class="amt">${shown == null ? '—' : money(shown)} <small>${unit}</small></div>
      ${p.setup_fee ? `<div class="small muted">+ ${money(p.setup_fee)} one-time setup</div>` : '<div class="small" style="color:var(--ok);font-weight:600">✓ Free setup</div>'}
      <ul>${(p.features || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <button class="btn ${i === 1 ? 'gold' : 'secondary'}" data-plan="${esc(p.code)}">${hold ? 'Hold my number' : 'Get started'}</button>
    </div>`;
  }).join('');
}

document.querySelectorAll('.toggle button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.toggle button').forEach(x => x.classList.toggle('on', x === b));
  period = b.dataset.period; renderPlans();
}));

$('#prices').addEventListener('click', e => {
  const b = e.target.closest('[data-plan]');
  if (b) openSignup(b.dataset.plan);
});

function openSignup(code) {
  const p = plans.find(x => x.code === code);
  const hold = p.monthly_price == null;
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<form class="modal" novalidate>
    <header><h3>Sign up: ${esc(p.name)}</h3><button type="button" class="btn ghost" data-close>✕</button></header>
    <div class="body">
      <div class="field"><label>This account is for *</label>
        <div class="groups-pick" id="acct"><label><input type="radio" name="account_type" value="COMMUNITY" ${acctType !== 'FAMILY' ? 'checked' : ''}> 🏛️ A community or organization</label>
          <label><input type="radio" name="account_type" value="FAMILY" ${acctType === 'FAMILY' ? 'checked' : ''}> 👨‍👩‍👧 My family</label></div></div>
      <p class="muted small" style="margin-top:0" data-only="COMMUNITY">Takes about 3 minutes. The texting-registration details are required by US phone carriers before your organization can send texts. Have your EIN handy.</p>
      <p class="muted small" style="margin-top:0" data-only="FAMILY">Takes about 2 minutes. Phone carriers need a few details about who is sending before texts can go out.</p>
      <h4 style="margin:6px 0 10px" id="orghead">Your organization</h4>
      <div class="grid2">
        <div class="field"><label id="orglab">Community / organization name *</label><input name="org_name" required maxlength="200"></div>
        <div class="field" data-only="COMMUNITY"><label>Legal name (as on IRS records)</label><input name="legal_name" maxlength="200"></div>
      </div>
      <div class="field"><label>Your signup link word *</label>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span class="muted small">connect.nivolink.com/join.html?org=</span>
          <input name="org_code" required maxlength="20" placeholder="e.g. BETHEL" style="flex:1;min-width:140px;text-transform:uppercase" autocomplete="off"></div>
        <div class="hint" id="codehint">One short word, 3 to 20 letters or numbers. Your members use this link to sign themselves up.</div></div>
      <div class="grid2">
        <div class="field" data-only="COMMUNITY"><label>Organization type</label><select name="entity_type">
          <option value="NON_PROFIT">Nonprofit (501c3, church/organization)</option><option value="PRIVATE_PROFIT">Private company</option>
          <option value="SOLE_PROPRIETOR">Sole proprietor (no EIN)</option><option value="GOVERNMENT">Government</option></select></div>
        <div class="field" data-only="COMMUNITY"><label>EIN (Tax ID)</label><input name="ein" placeholder="12-3456789" maxlength="20"></div>
        <div class="field" data-only="COMMUNITY"><label>Website</label><input name="website" placeholder="https://" maxlength="200"></div>
        <div class="field"><label id="cntlab">About how many people will get messages?</label><input name="estimated_contacts" type="number" min="0"></div>
      </div>
      <h4 style="margin:6px 0 4px">About how much will you send each month?</h4>
      <p class="muted small" style="margin:0 0 10px">A rough guess is fine. It helps us suggest the right plan. Count each person reached, e.g. 1 announcement to 100 people = 100 texts.</p>
      <div class="grid3">
        <div class="field"><label>💬 Texts</label><input name="est_texts" type="number" min="0" placeholder="e.g. 1000"></div>
        <div class="field"><label>📞 Phone calls</label><input name="est_calls" type="number" min="0" placeholder="e.g. 50"></div>
        <div class="field"><label>📧 Emails</label><input name="est_emails" type="number" min="0" placeholder="e.g. 200"></div>
      </div>
      <div class="field"><label>Street address</label><input name="street" maxlength="200"></div>
      <div class="grid2">
        <div class="field"><label>City</label><input name="city" maxlength="100"></div>
        <div class="grid2" style="gap:0 10px"><div class="field"><label>State</label><input name="state" maxlength="2" placeholder="NY"></div>
          <div class="field"><label>ZIP</label><input name="zip" maxlength="10"></div></div>
      </div>
      <h4 style="margin:6px 0 10px">Your details (you get the admin login)</h4>
      <div class="grid2">
        <div class="field"><label>First name *</label><input name="rep_first_name" required maxlength="100" autocomplete="given-name"></div>
        <div class="field"><label>Last name *</label><input name="rep_last_name" required maxlength="100" autocomplete="family-name"></div>
        <div class="field" data-only="COMMUNITY"><label>Title</label><input name="rep_title" placeholder="President, Executive Director…" maxlength="100"></div>
        <div class="field"><label>Mobile phone *</label><input name="phone" type="tel" maxlength="20" autocomplete="tel"></div>
        <div class="field"><label>Second phone</label><input name="phone2" type="tel" maxlength="20" placeholder="Home or office (optional)"></div>
      </div>
      <div class="field"><label>Email *</label><input name="email" type="email" required maxlength="200"><div class="hint">You'll sign in to the admin website with this email.</div></div>
      <h4 style="margin:6px 0 10px">Plan</h4>
      <div class="grid2">
        <div class="field"><label>Billing</label><select name="billing_period">
          ${hold ? '' : `<option value="MONTHLY" ${period === 'MONTHLY' ? 'selected' : ''}>Monthly: ${money(p.monthly_price)}/month</option>`}
          <option value="YEARLY" ${period === 'YEARLY' || hold ? 'selected' : ''}>Yearly: ${money(p.yearly_price)}/year</option></select></div>
        <div class="field"><label>Extra phone numbers</label><input name="extra_numbers" type="number" min="0" max="20" value="0">
          <div class="hint">${money(p.extra_number_monthly)}/month each</div></div>
      </div>
      <div class="field"><label>How did you hear about us?</label><input name="heard_about" maxlength="200"></div>
      <div class="field" data-only="COMMUNITY"><label>How do members agree to get messages?</label>
        <textarea name="opt_in_method" maxlength="300" placeholder="Members sign up on our membership form or text JOIN to our number."></textarea></div>
      <div class="field"><label>Anything else?</label><textarea name="notes" maxlength="2000"></textarea></div>
      <label style="display:flex;gap:8px;align-items:flex-start;font-weight:500"><input type="checkbox" name="agree" required style="margin-top:3px">
        I confirm our members have agreed to receive messages, we'll honor STOP requests, and I agree to the <a href="terms.html" target="_blank">Terms</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</label>
    </div>
    <footer><button type="button" class="btn secondary" data-close>Cancel</button><button class="btn gold" type="submit">Continue to payment</button></footer>
  </form>`;
  document.body.appendChild(back);
  const form = $('form', back);
  const syncType = () => {
    const t = form.account_type.value;
    form.querySelectorAll('[data-only]').forEach(el => (el.style.display = el.dataset.only === t ? '' : 'none'));
    $('#orghead', form).textContent = t === 'FAMILY' ? 'Your family' : 'Your organization';
    $('#orglab', form).textContent = t === 'FAMILY' ? 'Family name * (e.g. The Silber Family)' : 'Community / organization name *';
    $('#cntlab', form).textContent = t === 'FAMILY' ? 'About how many family members?' : 'About how many people will get messages?';
  };
  $('#acct', form).addEventListener('change', syncType); syncType();

  // signup link word: suggest from the name, check it's free
  const codeIn = form.org_code, codeHint = $('#codehint', form);
  const codeHelp = codeHint.textContent;
  let codeTouched = false, codeOk = false, codePending = false, codeTimer;
  const cleanCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
  const showCode = (msg, ok) => { codeHint.textContent = msg; codeHint.style.color = ok === true ? 'var(--ok, #157f3b)' : ok === false ? 'var(--bad, #b42318)' : ''; };
  const checkCode = () => {
    clearTimeout(codeTimer); codeOk = false;
    const c = cleanCode(codeIn.value);
    if (codeIn.value !== c) codeIn.value = c;
    if (!c) return showCode(codeHelp);
    if (c.length < 3) return showCode('Use at least 3 letters or numbers.', false);
    showCode('Checking…'); codePending = true;
    codeTimer = setTimeout(async () => {
      const { data, error } = await sb.rpc('public_code_available', { p_code: c });
      if (cleanCode(codeIn.value) !== c) return;
      codePending = false;
      codeOk = !error && data === true;
      showCode(codeOk ? `✓ Available: connect.nivolink.com/join.html?org=${c}` : 'That word is already taken. Please choose another.', codeOk);
    }, 350);
  };
  codeIn.addEventListener('input', () => { codeTouched = true; checkCode(); });
  form.org_name.addEventListener('input', () => {
    if (codeTouched) return;
    codeIn.value = cleanCode(form.org_name.value.replace(/^(congregation|cong\.?|the)\s+/i, '')).slice(0, 12);
    checkCode();
  });
  back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-close]')) back.remove(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form).entries());
    if (!f.org_name || !f.rep_first_name || !f.rep_last_name || !f.email || !f.phone) return toast('Please fill in the required fields (*).', true);
    if (f.account_type === 'FAMILY') { f.entity_type = 'SOLE_PROPRIETOR'; ['legal_name', 'ein', 'website', 'rep_title'].forEach(k => delete f[k]); f.opt_in_method = 'Family members are added by the account owner with their permission.'; }
    if (!form.agree.checked) return toast('Please confirm member consent.', true);
    f.org_code = cleanCode(f.org_code);
    if (!f.org_code || f.org_code.length < 3) return toast('Please choose your signup link word (3 to 20 letters or numbers).', true);
    if (codePending) return toast('Still checking your signup link word. Please try again in a second.', true);
    if (!codeOk) return toast('That signup link word is taken. Please choose another.', true);
    const btn = $('button[type=submit]', form); btn.disabled = true; btn.textContent = 'Saving…';
    const compliance = {};
    ['legal_name', 'entity_type', 'ein', 'website', 'street', 'city', 'state', 'zip', 'rep_first_name', 'rep_last_name', 'rep_title', 'opt_in_method',
     'account_type', 'phone2', 'est_texts', 'est_calls', 'est_emails', 'heard_about', 'org_code']
      .forEach(k => { if (f[k]) compliance[k] = f[k]; });
    compliance.rep_email = f.email; if (f.phone) compliance.rep_phone = f.phone;
    const { data: id, error } = await sb.rpc('public_signup', {
      p_org_name: f.org_name, p_contact_name: `${f.rep_first_name} ${f.rep_last_name}`, p_email: f.email, p_phone: f.phone || null,
      p_plan_code: p.code, p_billing_period: f.billing_period, p_extra_numbers: parseInt(f.extra_numbers || '0', 10),
      p_estimated_contacts: f.estimated_contacts ? parseInt(f.estimated_contacts, 10) : null, p_notes: f.notes || null, p_compliance: compliance,
    });
    if (error) { btn.disabled = false; btn.textContent = 'Continue to payment'; return toast(error.message, true); }
    const link = f.billing_period === 'YEARLY' ? p.checkout_url_yearly : p.checkout_url_monthly;
    if (link) {
      const u = new URL(link);
      u.searchParams.set('client_reference_id', id);
      u.searchParams.set('prefilled_email', f.email);
      window.location.href = u.toString();
    } else {
      $('.body', form).innerHTML = `<h3>Thank you! 🎉</h3><p>We received your signup for <b>${esc(p.name)}</b>. We'll email <b>${esc(f.email)}</b> with your payment link and next steps within one business day.</p>
        <p class="muted small">Reference: ${esc(id)}</p>`;
      $('footer', form).innerHTML = '<button type="button" class="btn" data-close>Close</button>';
    }
  });
}

loadPlans();
