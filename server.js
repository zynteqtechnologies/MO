const express = require('express'), QR = require('qrcode'), fs = require('fs'), crypto = require('crypto');
const PASS = process.env.ADMIN_PASSWORD;
if (!PASS) { console.error('Set ADMIN_PASSWORD first'); process.exit(1); }
const PORT = process.env.PORT || 3000, BASE = process.env.BASE_URL || `http://localhost:${PORT}`;
const db = fs.existsSync('data.json') ? JSON.parse(fs.readFileSync('data.json'))
  : { outlets: [], people: {}, plays: [] };
const save = () => { fs.writeFileSync('data.tmp', JSON.stringify(db)); fs.renameSync('data.tmp', 'data.json'); };
const id = () => crypto.randomBytes(8).toString('hex');
const today = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const app = express();
app.use(express.json(), express.static('public'));

const admin = (q, r, next) => q.get('x-pass') === PASS ? next() : r.status(401).json({ error: 'Wrong password' });
app.get('/api/admin', admin, (q, r) => r.json({
  outlets: db.outlets.map(o => ({ ...o, used: db.plays.filter(p => p.outlet === o.id && p.round === o.round && !p.void).length })),
  claims: db.plays.filter(p => p.claimed && !p.void).sort((a, b) => b.claimed - a.claimed).slice(0, 200)
    .map(p => ({ ...p, ...db.people[p.visitor], outletName: db.outlets.find(o => o.id === p.outlet)?.name }))
}));
app.post('/api/outlets', admin, (q, r) => {
  const name = String(q.body.name || '').trim();
  if (!name) return r.status(400).json({ error: 'Enter outlet name' });
  db.outlets.push({ id: id(), name, cards: [], round: 0 }); save(); r.json({});
});
app.put('/api/outlets/:id', admin, (q, r) => {
  const o = db.outlets.find(o => o.id === q.params.id), cards = (q.body.cards || []).map(c => String(c).trim());
  if (!o || !cards.length || cards.some(c => !c)) return r.status(400).json({ error: 'Fill every card' });
  o.cards = cards; o.round++; save(); r.json({});
});
app.get('/qr/:id.png', async (q, r) => r.type('png').send(await QR.toBuffer(`${BASE}/scan.html?o=${encodeURIComponent(q.params.id)}`, { width: 800 })));

const view = (o, p, v) => ({ outlet: o.name, known: !!db.people[v], name: db.people[v]?.name,
  play: p && { prize: p.prize, code: p.code, claimed: !!p.claimed } });
const find = (o, v) => db.plays.find(p => p.outlet === o.id && p.visitor === v && !p.void && today(p.at) === today(Date.now()));
app.post('/api/:action(state|scratch|claim)', (q, r) => {
  const o = db.outlets.find(o => o.id === q.body.outlet), v = String(q.body.visitor || '');
  const fail = m => r.status(400).json({ error: m });
  if (!o || v.length < 16) return fail('This QR code is not valid');
  let p = find(o, v);
  const claim = () => { p.claimed = Date.now(); save(); };
  if (q.params.action === 'scratch' && !p) {
    const taken = new Set(db.plays.filter(x => x.outlet === o.id && x.round === o.round && !x.void).map(x => x.slot));
    const slot = o.cards.findIndex((_, i) => !taken.has(i));
    if (slot < 0) return fail('All cards are finished. Please try again later.');
    p = { id: id(), outlet: o.id, visitor: v, round: o.round, slot, prize: o.cards[slot], code: id().slice(0, 6).toUpperCase(), at: Date.now() };
    db.plays.push(p);
    if (db.people[v]) claim(); else save();
  }
  if (q.params.action === 'claim') {
    const name = String(q.body.name || '').trim().slice(0, 60), phone = String(q.body.phone || '').trim();
    if (!p) return fail('Scratch the card first');
    if (!name || !/^[6-9]\d{9}$/.test(phone)) return fail('Enter your name and a 10-digit mobile number');
    const dup = db.plays.some(x => x.outlet === o.id && x.claimed && !x.void && x.visitor !== v && today(x.at) === today(Date.now()) && db.people[x.visitor]?.phone === phone);
    if (dup) { p.void = true; save(); return fail('This number already used a card here today'); }
    db.people[v] = { name, phone }; claim();
  }
  r.json(view(o, p, v));
});
app.listen(PORT, () => console.log(`Admin: ${BASE}/admin.html`));
