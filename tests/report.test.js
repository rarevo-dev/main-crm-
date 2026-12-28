// Report numbers against a small set worked out by hand:  node tests/report.test.js
const R = require('path').join(__dirname, '..', 'public/js/report.js'), { calc, payments, remaining } = require(R);
let pass = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log('FAIL: ' + m + ': got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b)); } };
const D = (m, d) => new Date(2026, m - 1, d, 12).getTime(), day = r => r.d, up = D(12, 10);
const L = (id, d, status, owner, x) => ({ id, d, added: up, status, owner, cat: 'Web', ...x });
const rows = [L('a', D(11, 5), 'New', 'p'), L('b', D(11, 6), 'Contacted', 'q'), L('c', D(12, 1), 'New', 'p'), L('d', D(12, 2), 'Won', 'p', { closed: D(12, 3), price: 700 }), L('e', D(12, 2), 'Lost', 'q', { closed: D(12, 4) }),
  L('f', D(12, 5), 'Junk', 'q'), L('g', D(12, 6), 'Repeated', 'p'), L('h', D(12, 7), 'Contacted', '', { cat: '' }), L('i', D(11, 7), 'Won', 'q', { closed: D(12, 8) })];
const convs = [{ id: 'k1', rid: 'i', status: 'active', at: D(12, 8), by: 'p', value: 10000, payInit: 5000, payInitAt: D(12, 9) }, { id: 'k2', rid: 'b', status: 'active', at: D(11, 20), by: 'q', value: 4000, payInit: 1000, payInitAt: D(11, 20), paidFull: D(12, 15), monthly: 500, monthlyPaid: ['2026-12', '2027-01'], monthlyPaidAt: { '2026-12': D(12, 28), '2027-01': new Date(2027, 0, 5).getTime() } }, { id: 'k3', rid: 'a', status: 'reversed', at: D(12, 9), value: 99999, payInit: 99999 }];
const dec = calc({ rows, convs, day, from: D(12, 1) - 432e5, to: new Date(2027, 0, 1).getTime() - 1 }), nov = calc({ rows, convs, day, from: D(11, 1) - 432e5, to: D(12, 1) - 432e5 - 1 });
eq([dec.got.length, dec.leads.length, dec.junk, dec.repeated], [6, 4, 1, 1], 'December: received, leads, junk, repeated (by Date, not upload day)'); eq(nov.leads.length, 3, 'November leads');
eq([dec.won.length, dec.lost.length, dec.rate], [2, 1, 67], 'won, lost, win rate'); eq([dec.value, dec.noValue], [10700, 0], 'deal value'); eq(nov.won.length, 1, 'November won');
eq(dec.received, 5000 + 3000 + 500, 'received in December: advance, rest and one month'); eq(nov.received, 1000, 'received in November'); eq([dec.remaining, nov.remaining], [5000, 5000], 'still to receive does not depend on the period');
eq([dec.fresh, dec.open], [1, 2], 'not contacted, open');
eq(calc({ rows, convs, day, from: D(12, 1) - 432e5, to: new Date(2027, 0, 1).getTime() - 1, fresh: () => false }).fresh, 0, 'a commented lead is not "not contacted"');
for (const [n, g] of [['person', dec.group(r => r.owner || '', null, w => w.who)], ['category', dec.group(r => r.cat || '(not filled)')]]) { const s = k => g.reduce((a, x) => a + x[k], 0); eq([s('leads'), s('won'), s('lost'), s('val'), s('fresh')], [4, 2, 1, 10700, 1], 'by ' + n + ' adds up to the totals'); }
eq(dec.group(r => r.owner || '', null, w => w.who).find(x => x.name === 'p'), { name: 'p', leads: 2, fresh: 1, won: 2, lost: 0, rate: 100, val: 10700 }, 'line of one person: who closed it gets the win');
eq(payments({ value: 100, payInit: null, paidFull: 5, at: 1 }), [[5, 100]], 'paid in full without an advance'); eq(remaining({ value: 100, payInit: 150 }), 0, 'never below zero'); eq(calc({ rows: [], convs: [], day, from: 0, to: 9e15 }).rate, null, 'nothing: no rate');
console.log(`report: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
