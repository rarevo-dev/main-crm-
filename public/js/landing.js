/* Public home page (shown to visitors who are not signed in). Only describes what the CRM really does; every number in the preview is marked as sample data. */
window.RLanding = function ({ name, mark, esc }) {
  const P = {
    sheet: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>', bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
    chat: '<path d="M4 20l1.4-4A8 8 0 1 1 8 19z"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', meta: '<path d="M3 15c2-8 5-9 9 0s7 8 9 0"/>',
    chart: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>', team: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4a3.5 3.5 0 0 1 0 7M22 20c0-3-1.8-5-4.5-5.7"/>',
    brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'
  };
  const i = n => `<svg class="lpi" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`, N = esc(name);
  const go = (v, t, c, ic) => `<button type="button" class="lpb ${c || ''}" data-act="lplogin" data-v="${v}">${t}${ic ? i(ic) : ''}</button>`;
  const nav = [['login', 'Login'], ['features', 'Features'], ['why', 'Why ' + N], ['connect', 'Works with'], ['faq', 'Questions']];
  const links = () => nav.map(([k, l]) => `<button type="button" data-act="lpgo" data-v="${k}">${l}</button>`).join('');
  const head = (h, p) => `<div class="lph"><h2>${h}</h2>${p ? `<p>${p}</p>` : ''}</div>`;
  const kpi = (l, v) => `<div class="lpk"><small>${l}</small><b>${v}</b></div>`;
  const row = (n, s, c, w) => `<div class="lprow"><b>${n}</b><small>${w}</small><span class="lpp ${c}">${s}</span></div>`;
  const tile = (ic, h, p) => `<div class="lpt2">${i(ic)}<h3>${h}</h3><p>${p}</p></div>`;
  const plan = (ic, h, p, btn) => `<div class="lpl"><div><h3>${h}</h3><p>${p}</p></div>${i(ic)}${btn}</div>`;
  const faq = (q, a) => `<details><summary>${q}</summary><p>${a}</p></details>`;
  const bars = [34, 48, 40, 62, 55, 72, 66, 84, 70, 92];
  return `<div class="lp" id="lp">
  <header class="lpn"><button type="button" class="lplogo" data-act="lpgo" data-v="top">${mark}<b>${N}</b></button><nav aria-label="Main">${links()}</nav><span class="lpsp"></span>${go('owner', 'Sign in', 'dark')}<button type="button" class="lpmenu" data-act="lpmenu" aria-label="Menu" aria-expanded="false">${i('menu')}</button></header>
  <main>
  <section class="lphero" id="lp-top"><div><h1>Every lead, <span style="white-space:nowrap">follow-up</span> and payment in one place.</h1><p>Collect leads from WhatsApp, your website and your sheets. Give each one to the right person, and never miss a follow-up.</p>
   <div class="lpcta">${go('owner', 'Sign in', 'pri')}<button type="button" class="lpb" data-act="lpgo" data-v="features">See features</button></div></div>
   <div class="lpshot" aria-label="Preview of the dashboard with sample data"><div class="lptop"><b>Today</b><small>Sample data</small></div>
    <div class="lpks">${kpi('Leads', '1,248')}${kpi('Won', '86')}${kpi('Meetings', '32')}${kpi('Follow-ups', '14')}</div>
    <div class="lp2"><div class="lpbox"><small>Leads per day</small><div class="lpbar">${bars.map((x, k) => `<i class="${k === bars.length - 1 ? 'on' : ''}" style="height:${x}%"></i>`).join('')}</div></div><div class="lpbox lppc"><small>Follow-ups on time</small><b>75%</b><div class="lpmeter"><i style="width:75%"></i></div><small>9 of 12 done on time</small></div></div>
    <div class="lpls2">${row('Asha', 'New', 'b', 'WhatsApp')}${row('Kiran', 'Interested', 'o', 'Website')}${row('Meena', 'Won', 'g', 'Google Sheet')}</div></div></section>
  <section id="lp-login">${head('Choose how you sign in', 'Your account decides what you can see and do.')}
   <div class="lpls">${plan('team', 'Team member', 'Your leads, sheets and follow-ups.', go('staff', 'Team login'))}${plan('brief', 'Business admin', 'All leads, payments, team and reports.', go('owner', 'Business login'))}${plan('shield', 'System admin', 'For the ' + N + ' team only.', go('super', 'System admin login'))}</div></section>
  <section id="lp-features">${head('Features')}
   <div class="lptl">${tile('sheet', 'All leads together', 'One master sheet you can search, filter and edit like Excel.')}${tile('bell', 'Follow-ups', 'A reminder 30 minutes before each one while the CRM is open.')}${tile('cal', 'Appointments', 'Arrange meetings and record how they went.')}${tile('wallet', 'Clients and payments', 'Deal value, paid, still due, and commission.')}</div></section>
  <section id="lp-why">${head('Why ' + N)}
   <div class="lptl">${tile('shield', 'Access for each person', 'Choose who can view, edit, export or assign.')}${tile('bolt', 'Automatic rules', 'Assign new leads and set follow-ups by themselves.')}${tile('chart', 'Reports', 'Leads, wins, revenue and cost for any period.')}${tile('lock', 'Safe sign-in', '5 wrong tries lock the login for 15 minutes.')}</div></section>
  <section id="lp-connect">${head('Works with')}
   <div class="lptl c6">${[['chat', 'WhatsApp'], ['meta', 'Meta ads'], ['sheet', 'Google Sheets'], ['form', 'Excel, CSV'], ['globe', 'Websites'], ['cal', 'Calendar']].map(([a, b]) => `<div class="lpt2">${i(a)}<span>${b}</span></div>`).join('')}</div></section>
  <section id="lp-faq">${head('Questions')}
   <div class="lpq">${faq('How do I get an account?', 'Your business admin creates it and sends you a login ID and a temporary password. You choose your own password the first time you sign in.')}${faq('I forgot my password. What do I do?', 'Ask your business admin for a new temporary password. Business admins can ask ' + N + '.')}${faq('Can I bring in my old leads?', 'Yes. Upload an Excel or CSV file, or link a Google Sheet so new rows come in by themselves.')}${faq('Can other businesses see my leads?', 'No. Each business only sees its own data. Inside your business, the admin decides who sees what.')}${faq('Does it work on a phone?', 'Yes. Open the same address in your phone’s browser and sign in.')}</div></section>
  </main>
  <footer class="lpft"><span class="lplogo">${mark}<b>${N}</b></span><nav aria-label="Footer">${links()}</nav></footer></div>`;
};
