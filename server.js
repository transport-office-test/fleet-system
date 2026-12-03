const express = require('express');
const crypto = require('crypto');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const XLSX = require('xlsx');
let seed = []; try { seed = require('./seed.json'); } catch (e) {}

let pool;
if (process.env.DATABASE_URL) {
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
} else {
  const { newDb } = require('pg-mem'); // local preview only
  pool = new (newDb().adapters.createPg().Pool)();
  console.log('LOCAL PREVIEW: in-memory database, data is lost on restart');
}
const q = (t, p) => pool.query(t, p);
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_DAYS = 90;
const SESSION_MAX_AGE = SESSION_DAYS * 86400;
const cookieFlags = `HttpOnly; Path=/; SameSite=Strict${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
function setSession(res, u) {
  const t = jwt.sign({ u: u.username, role: u.role }, SECRET, { expiresIn: SESSION_DAYS + 'd' });
  res.setHeader('Set-Cookie', `t=${t}; ${cookieFlags}; Max-Age=${SESSION_MAX_AGE}`);
}
const FIELDS = ['line', 'affil', 'vtype', 'model', 'plate', 'car_exp', 'company', 'driver', 'drv_exp', 'notes'];
const DOCKINDS = ['car_license', 'driver_license', 'drug_test', 'medical', 'police_record', 'safe_driving', 'other'];

async function init() {
  await q(`CREATE TABLE IF NOT EXISTS fleet(id SERIAL PRIMARY KEY, line TEXT, affil TEXT, vtype TEXT, model TEXT, plate TEXT, car_exp TEXT, company TEXT, driver TEXT, drv_exp TEXT, notes TEXT, d1 BOOLEAN DEFAULT FALSE, d2 BOOLEAN DEFAULT FALSE, d3 BOOLEAN DEFAULT FALSE, d4 BOOLEAN DEFAULT FALSE, d5 BOOLEAN DEFAULT FALSE, d6 BOOLEAN DEFAULT FALSE, deleted BOOLEAN DEFAULT FALSE)`);
  await q(`CREATE TABLE IF NOT EXISTS docs(id SERIAL PRIMARY KEY, fleet_id INT, kind TEXT, filename TEXT, mime TEXT, data TEXT, expiry TEXT, created_at TEXT, created_by TEXT)`);
  await q(`CREATE TABLE IF NOT EXISTS audit(id SERIAL PRIMARY KEY, ts TEXT, username TEXT, action TEXT, fleet_id INT, before TEXT, after TEXT, undone BOOLEAN DEFAULT FALSE)`);
  await q(`CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, username TEXT UNIQUE, hash TEXT, role TEXT)`);
  await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT`);
  await q(`CREATE TABLE IF NOT EXISTS account_requests(id SERIAL PRIMARY KEY, name TEXT, username TEXT, job TEXT, phone TEXT, hash TEXT, status TEXT DEFAULT 'pending', created_at TEXT)`);
  const c = await q('SELECT count(*)::int AS n FROM fleet');
  if (c.rows[0].n === 0) {
    for (const r of seed) {
      await q(`INSERT INTO fleet(line,affil,vtype,model,plate,car_exp,company,driver,drv_exp,d1,d2,d3,d4,d5,d6) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [r.line, r.affil, r.vtype, r.model, r.plate, r.car_exp, r.company, r.driver, r.drv_exp, ...r.docs]);
    }
  }
  const u = await q('SELECT count(*)::int AS n FROM users');
  if (u.rows[0].n === 0 && process.env.ADMIN_PASSWORD) {
    await q('INSERT INTO users(username,hash,role) VALUES($1,$2,$3)', [process.env.ADMIN_USER || 'ibrahim', bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10), 'admin']);
  }
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const tries = {};
function cookie(req) { return Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(a => a[0])); }
function auth(req, res, next) {
  try {
    req.user = jwt.verify(cookie(req).t, SECRET);
    // sliding session: an active user gets a fresh 90-day cookie at most once a day
    const now = Math.floor(Date.now() / 1000);
    if (!req.user.iat || now - req.user.iat > 86400) setSession(res, { username: req.user.u, role: req.user.role });
    next();
  } catch (e) { res.status(401).json({ error: 'login' }); }
}
const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'غير مسموح' });

app.post('/api/login', async (req, res) => {
  const now = Date.now();
  const uname = String((req.body || {}).username || '').trim();
  const rawpw = String((req.body || {}).password || '');
  const pw = rawpw.trim();
  const k = req.ip + '|' + uname.toLowerCase();
  tries[k] = (tries[k] || []).filter(t => now - t < 600000);
  if (tries[k].length >= 12) return res.status(429).json({ error: 'محاولات كتير، استنى شوية' });
  const ok = h => { try { return bcrypt.compareSync(rawpw, h) || (pw !== rawpw && bcrypt.compareSync(pw, h)); } catch (e) { return false; } };
  const r = await q('SELECT * FROM users WHERE lower(username)=lower($1)', [uname]);
  const u = r.rows[0];
  if (!u) {
    const pr = await q(`SELECT * FROM account_requests WHERE lower(username)=lower($1) AND status='pending'`, [uname]);
    if (pr.rows[0] && ok(pr.rows[0].hash)) return res.status(403).json({ error: 'طلب حسابك لسه تحت المراجعة عند المدير' });
  }
  if (!u || !ok(u.hash)) { tries[k].push(now); return res.status(401).json({ error: 'بيانات الدخول غلط' }); }
  setSession(res, u);
  res.json({ username: u.username, role: u.role });
});
const regTries = {};
app.post('/api/register', async (req, res) => {
  const k = req.ip; const now = Date.now();
  regTries[k] = (regTries[k] || []).filter(t => now - t < 3600000);
  if (regTries[k].length >= 5) return res.status(429).json({ error: 'طلبات كتير، جرب بعد ساعة' });
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80), username = String(b.username || '').trim().toLowerCase(), job = String(b.job || '').trim().slice(0, 80), phone = String(b.phone || '').trim().slice(0, 30), password = String(b.password || '');
  if (name.length < 3) return res.status(400).json({ error: 'اكتب الاسم الكامل' });
  if (!/^[a-z0-9._]{3,30}$/.test(username)) return res.status(400).json({ error: 'اسم المستخدم حروف إنجليزي وأرقام فقط (3 حروف على الأقل)' });
  if (password.length < 8) return res.status(400).json({ error: 'كلمة المرور لازم 8 حروف أو أرقام على الأقل' });
  const ex = await q(`SELECT 1 FROM users WHERE username=$1 UNION SELECT 1 FROM account_requests WHERE username=$1 AND status='pending'`, [username]);
  if (ex.rows.length) return res.status(409).json({ error: 'اسم المستخدم ده مستخدم، اختار غيره' });
  regTries[k].push(now);
  await q(`INSERT INTO account_requests(name,username,job,phone,hash,created_at) VALUES($1,$2,$3,$4,$5,$6)`, [name, username, job, phone, bcrypt.hashSync(password, 10), new Date().toISOString()]);
  res.json({ ok: 1 });
});
app.get('/api/requests', auth, admin, async (req, res) => {
  const r = await q(`SELECT id,name,username,job,phone,created_at FROM account_requests WHERE status='pending' ORDER BY id`);
  const u = await q(`SELECT id,username,name,role FROM users ORDER BY id`);
  res.json({ requests: r.rows, users: u.rows });
});
app.post('/api/requests/:id/approve', auth, admin, async (req, res) => {
  const r = await q(`SELECT * FROM account_requests WHERE id=$1 AND status='pending'`, [+req.params.id]);
  const a = r.rows[0]; if (!a) return res.status(404).json({ error: 'الطلب مش موجود' });
  const ex = await q('SELECT 1 FROM users WHERE username=$1', [a.username]);
  if (ex.rows.length) return res.status(409).json({ error: 'اسم المستخدم موجود بالفعل' });
  await q('INSERT INTO users(username,hash,role,name) VALUES($1,$2,$3,$4)', [a.username, a.hash, 'user', a.name]);
  await q(`UPDATE account_requests SET status='approved' WHERE id=$1`, [a.id]);
  res.json({ ok: 1 });
});
app.post('/api/requests/:id/reject', auth, admin, async (req, res) => {
  await q(`UPDATE account_requests SET status='rejected' WHERE id=$1 AND status='pending'`, [+req.params.id]);
  res.json({ ok: 1 });
});
app.delete('/api/users/:id', auth, admin, async (req, res) => {
  const r = await q('SELECT * FROM users WHERE id=$1', [+req.params.id]);
  const u = r.rows[0]; if (!u) return res.status(404).json({ error: 'مش موجود' });
  if (u.role === 'admin') return res.status(400).json({ error: 'مينفعش تحذف المدير' });
  await q('DELETE FROM users WHERE id=$1', [u.id]);
  res.json({ ok: 1 });
});
app.post('/api/logout', (req, res) => { res.setHeader('Set-Cookie', `t=; ${cookieFlags}; Max-Age=0`); res.json({ ok: 1 }); });
app.get('/api/me', auth, (req, res) => res.json({ username: req.user.u, role: req.user.role }));

const docsOf = r => [r.d1, r.d2, r.d3, r.d4, r.d5, r.d6];
const shape = r => ({ id: r.id, line: r.line, affil: r.affil, vtype: r.vtype, model: r.model, plate: r.plate, car_exp: r.car_exp, company: r.company, driver: r.driver, drv_exp: r.drv_exp, notes: r.notes || '', docs: docsOf(r) });
function clean(b) {
  const o = {};
  for (const f of FIELDS) if (b[f] !== undefined) o[f] = String(b[f]).trim().slice(0, 300);
  for (const f of ['car_exp', 'drv_exp']) if (o[f] && !/^\d{4}-\d{2}-\d{2}$/.test(o[f])) throw new Error('التاريخ لازم يبقى بالشكل 2027-12-31');
  if (Array.isArray(b.docs) && b.docs.length === 6) b.docs.forEach((v, i) => o['d' + (i + 1)] = !!v);
  return o;
}
async function getRow(id) { const r = await q('SELECT * FROM fleet WHERE id=$1 AND deleted=FALSE', [id]); return r.rows[0]; }
async function log(user, action, id, before, after) {
  await q('INSERT INTO audit(ts,username,action,fleet_id,before,after) VALUES($1,$2,$3,$4,$5,$6)', [new Date().toISOString(), user, action, id, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null]);
}

app.get('/api/fleet', auth, async (req, res) => {
  const r = await q('SELECT * FROM fleet WHERE deleted=FALSE ORDER BY id');
  const dc = await q('SELECT fleet_id, count(*)::int AS n FROM docs GROUP BY fleet_id');
  const m = Object.fromEntries(dc.rows.map(x => [x.fleet_id, x.n]));
  res.json(r.rows.map(x => ({ ...shape(x), files: m[x.id] || 0 })));
});
app.post('/api/fleet', auth, admin, async (req, res) => {
  try {
    const o = clean(req.body);
    if (!o.driver && !o.plate) throw new Error('اكتب اسم السائق أو رقم اللوحة على الأقل');
    const keys = Object.keys(o);
    const r = await q(`INSERT INTO fleet(${keys.join(',')}) VALUES(${keys.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, keys.map(k => o[k]));
    await log(req.user.u, 'add', r.rows[0].id, null, shape(r.rows[0]));
    res.json(shape(r.rows[0]));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/fleet/:id', auth, admin, async (req, res) => {
  try {
    const id = +req.params.id; const before = await getRow(id);
    if (!before) return res.status(404).json({ error: 'مش موجود' });
    const o = clean(req.body); const keys = Object.keys(o);
    if (keys.length) await q(`UPDATE fleet SET ${keys.map((k, i) => k + '=$' + (i + 2)).join(',')} WHERE id=$1`, [id, ...keys.map(k => o[k])]);
    const after = await getRow(id);
    await log(req.user.u, 'edit', id, shape(before), shape(after));
    res.json(shape(after));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete('/api/fleet/:id', auth, admin, async (req, res) => {
  const id = +req.params.id; const before = await getRow(id);
  if (!before) return res.status(404).json({ error: 'مش موجود' });
  await q('UPDATE fleet SET deleted=TRUE WHERE id=$1', [id]);
  await log(req.user.u, 'delete', id, shape(before), null);
  res.json({ ok: 1 });
});

app.get('/api/audit', auth, async (req, res) => {
  const id = req.query.id ? +req.query.id : null;
  const r = id ? await q('SELECT * FROM audit WHERE fleet_id=$1 ORDER BY id DESC LIMIT 100', [id]) : await q('SELECT * FROM audit ORDER BY id DESC LIMIT 100');
  res.json(r.rows);
});
app.post('/api/undo/:auditId', auth, admin, async (req, res) => {
  const r = await q('SELECT * FROM audit WHERE id=$1', [+req.params.auditId]);
  const a = r.rows[0];
  if (!a || a.undone) return res.status(404).json({ error: 'مش ممكن التراجع' });
  const last = await q('SELECT id FROM audit WHERE fleet_id=$1 AND undone=FALSE ORDER BY id DESC LIMIT 1', [a.fleet_id]);
  if (last.rows[0].id !== a.id) return res.status(409).json({ error: 'تراجع عن آخر تعديل الأول' });
  const rowBefore = await getRow(a.fleet_id);
  const b = a.before ? JSON.parse(a.before) : null;
  if (a.action === 'add') await q('UPDATE fleet SET deleted=TRUE WHERE id=$1', [a.fleet_id]);
  else {
    const set = [...FIELDS, 'd1', 'd2', 'd3', 'd4', 'd5', 'd6'];
    const vals = [...FIELDS.map(f => b[f] === undefined ? '' : b[f]), ...b.docs];
    await q(`UPDATE fleet SET deleted=FALSE, ${set.map((k, i) => k + '=$' + (i + 2)).join(',')} WHERE id=$1`, [a.fleet_id, ...vals]);
  }
  await q('UPDATE audit SET undone=TRUE WHERE id=$1', [a.id]);
  // record the undo itself, so a reverted change is never invisible in the log
  const rowAfter = await getRow(a.fleet_id);
  await log(req.user.u, 'undo', a.fleet_id, rowBefore ? shape(rowBefore) : (b || null), rowAfter ? shape(rowAfter) : null);
  res.json({ ok: 1 });
});

// documents
app.get('/api/fleet/:id/docs', auth, async (req, res) => {
  const r = await q('SELECT id,fleet_id,kind,filename,mime,expiry,created_at,created_by FROM docs WHERE fleet_id=$1 ORDER BY id DESC', [+req.params.id]);
  res.json(r.rows);
});
app.post('/api/fleet/:id/docs', auth, admin, async (req, res) => {
  const { kind, filename, mime, data, expiry } = req.body || {};
  if (!DOCKINDS.includes(kind)) return res.status(400).json({ error: 'نوع الوثيقة غلط' });
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(mime || '')) return res.status(400).json({ error: 'صور أو PDF بس' });
  if (typeof data !== 'string' || data.length > 3000000) return res.status(400).json({ error: 'الملف كبير، حاول تصوره تاني' });
  if (!(await getRow(+req.params.id))) return res.status(404).json({ error: 'مش موجود' });
  const r = await q('INSERT INTO docs(fleet_id,kind,filename,mime,data,expiry,created_at,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
    [+req.params.id, kind, String(filename || '').slice(0, 120), mime, data, expiry || null, new Date().toISOString(), req.user.u]);
  await log(req.user.u, 'doc+', +req.params.id, null, { kind, filename });
  res.json({ id: r.rows[0].id });
});
app.get('/api/docs/:id', auth, async (req, res) => {
  const r = await q('SELECT mime,data FROM docs WHERE id=$1', [+req.params.id]);
  if (!r.rows[0]) return res.status(404).end();
  res.setHeader('Content-Type', r.rows[0].mime); res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(Buffer.from(r.rows[0].data, 'base64'));
});
app.delete('/api/docs/:id', auth, admin, async (req, res) => {
  const r = await q('SELECT fleet_id,kind FROM docs WHERE id=$1', [+req.params.id]);
  if (!r.rows[0]) return res.status(404).end();
  await q('DELETE FROM docs WHERE id=$1', [+req.params.id]);
  await log(req.user.u, 'doc-', r.rows[0].fleet_id, { kind: r.rows[0].kind }, null);
  res.json({ ok: 1 });
});

app.get('/api/export.xlsx', auth, async (req, res) => {
  const r = await q('SELECT * FROM fleet WHERE deleted=FALSE ORDER BY id');
  const head = ['م', 'خط السير', 'التبعية', 'نوع السيارة', 'الموديل', 'رقم اللوحة', 'انتهاء رخصة السيارة', 'اسم السائق', 'الشركة', 'انتهاء رخصة السائق', 'رخصة سيارة', 'رخصة سائق', 'تحليل مخدرات', 'باطنة ونظر', 'فيش', 'قيادة آمنة'];
  const rows = r.rows.map((x, i) => [i + 1, x.line, x.affil, x.vtype, x.model, x.plate, x.car_exp, x.driver, x.company, x.drv_exp, ...docsOf(x).map(v => v ? 'a' : 'r')]);
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]); ws['!views'] = [{ rightToLeft: true }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'أسطول مكتب الثعلب');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', "attachment; filename=fleet.xlsx; filename*=UTF-8''" + encodeURIComponent('أسطول مكتب الثعلب.xlsx'));
  res.send(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
});
app.get('/healthz', (req, res) => res.send('ok'));

const port = process.env.PORT || 3000;
init().then(() => app.listen(port, () => console.log('fleet on ' + port))).catch(e => { console.error(e); process.exit(1); });
