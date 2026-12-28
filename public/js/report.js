/* Report numbers in one place (Reports, Overview, Commission by month). Pure functions: no page, no server. Tested by tests/report.test.js
   - a lead counts on its own Date, not on the day it was uploaded
   - Junk and Repeated rows are counted apart, they are not leads
   - won: a conversion counts on its closing day with its deal value; a lead only marked Won counts on the day it was marked
   - money received counts on the day it came in: advance, rest, each monthly payment */
(function (g) {
  'use strict';
  const NOT_LEAD = ['Junk', 'Repeated'], sum = (l, f) => l.reduce((a, x) => a + (+f(x) || 0), 0);
  // every payment of a conversion: [when, how much]
  function payments(c) {
    const val = +c.value || 0, init = c.payInit != null ? +c.payInit || 0 : 0, out = [];
    if (init) out.push([c.payInitAt || c.at, init]);
    if (c.paidFull) { const rest = Math.max(0, val - init); if (rest) out.push([c.paidFull, rest]); }
    if (c.monthly) (c.monthlyPaid || []).forEach(k => out.push([(c.monthlyPaidAt || {})[k] || new Date(k + '-01T00:00').getTime(), +c.monthly || 0]));
    return out.filter(p => p[0]);
  }
  const remaining = c => c.paidFull ? 0 : Math.max(0, (+c.value || 0) - (+c.payInit || 0));
  // rows: leads already filtered (person, category…); convs: active conversions of those leads; day(row) = when the lead came in
  function calc(o) {
    const inR = t => !!t && t >= o.from && t <= o.to, day = o.day, rows = o.rows, isFresh = o.fresh || (r => (r.status || 'New') === 'New'), byId = new Map(rows.map(r => [r.id, r]));
    const convs = (o.convs || []).filter(c => c.status === 'active'), has = new Set(convs.map(c => c.rid));
    const got = rows.filter(r => inR(day(r))), leads = got.filter(r => !NOT_LEAD.includes(r.status));
    const won = [...convs.filter(c => inR(c.at)).map(c => ({ rid: c.rid, r: byId.get(c.rid) || {}, at: c.at, val: +c.value || 0, who: c.by || '', conv: c })),
      ...rows.filter(r => r.status === 'Won' && !has.has(r.id) && inR(r.closed)).map(r => ({ rid: r.id, r, at: r.closed, val: +r.price || 0, who: r.owner || '', conv: null }))];
    const lost = rows.filter(r => r.status === 'Lost' && !has.has(r.id) && inR(r.closed));
    const pays = convs.flatMap(c => payments(c).filter(p => inR(p[0])).map(p => ({ c, at: p[0], amt: p[1] })));
    const rate = (w, l) => w + l ? Math.round(w / (w + l) * 100) : null;
    const line = (name, f, fw) => { const L = leads.filter(f), w = won.filter(fw), l = lost.filter(f).length; return { name, leads: L.length, fresh: L.filter(isFresh).length, won: w.length, lost: l, rate: rate(w.length, l), val: sum(w, x => x.val) }; };
    // one line per value; every lead, won and lost lands in exactly one line, so the lines add up to the totals
    const group = (key, name, wonKey) => { const wk = wonKey || (w => key(w.r)), ks = [...new Set([...leads.map(key), ...won.map(wk), ...lost.map(key)])];
      return ks.map(k => line(name ? name(k) : k, r => key(r) === k, w => wk(w) === k)).sort((a, b) => b.leads - a.leads || b.won - a.won || String(a.name).localeCompare(String(b.name))); };
    return { got, leads, won, lost, pays, group, junk: got.filter(r => r.status === 'Junk').length, repeated: got.filter(r => r.status === 'Repeated').length,
      fresh: leads.filter(isFresh).length, open: leads.filter(r => !['Won', 'Lost'].includes(r.status) && !has.has(r.id)).length,
      rate: rate(won.length, lost.length), value: sum(won, w => w.val), noValue: won.filter(w => !w.val).length, received: sum(pays, p => p.amt), remaining: sum(convs, remaining) };
  }
  const api = { calc, payments, remaining, sum, NOT_LEAD, isLead: r => !NOT_LEAD.includes(r.status) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.RReport = api;
})(typeof window !== 'undefined' ? window : globalThis);
