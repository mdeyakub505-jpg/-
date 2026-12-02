const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const taka = n => CONFIG.CURRENCY + Number(n || 0).toLocaleString('en-US');
const BUCKET = 'product-images';
const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const STATUS_BN = { pending: 'পেন্ডিং', confirmed: 'কনফার্মড', shipped: 'শিপড', delivered: 'ডেলিভারড', cancelled: 'বাতিল' };
let tab = 'dash';

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return showLogin();
  const { data } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (!data) { await sb.auth.signOut(); return showLogin('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই'); }
  showApp();
}

function showLogin(msg) {
  app.innerHTML = `<form class="login" id="lf">
    <h2>অ্যাডমিন লগইন</h2>
    <label class="f">ইমেইল<input class="in-f" type="email" name="email" required autocomplete="username"></label>
    <label class="f">পাসওয়ার্ড<input class="in-f" type="password" name="password" required autocomplete="current-password"></label>
    <div class="err" id="er">${esc(msg || '')}</div>
    <button class="btn pri" style="width:100%;padding:12px;margin-top:12px">লগইন</button></form>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await sb.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
    if (error) { $('#er').textContent = 'ইমেইল বা পাসওয়ার্ড ভুল'; return; }
    init();
  };
}

function showApp() {
  app.innerHTML = `<div class="adm">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2>${esc(CONFIG.SHOP_NAME)} — Admin</h2>
      <div><a class="btn" href="./" target="_blank">সাইট দেখুন</a> <button class="btn" id="lo">লগআউট</button></div>
    </div>
    <div class="tabs" id="tabs">
      ${[['dash', 'ড্যাশবোর্ড'], ['prod', 'প্রোডাক্ট'], ['ord', 'অর্ডার'], ['cust', 'কাস্টমার']].map(([k, l]) => `<button class="chip" data-t="${k}">${l}</button>`).join('')}
    </div>
    <div id="view"></div></div>`;
  $('#lo').onclick = async () => { await sb.auth.signOut(); showLogin(); };
  $('#tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); };
  go(tab);
}

function go(t) {
  tab = t;
  document.querySelectorAll('#tabs .chip').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  ({ dash: viewDash, prod: viewProducts, ord: viewOrders, cust: viewCustomers })[t]();
}

const view = html => { $('#view').innerHTML = html; };
const fail = e => { $('#view').insertAdjacentHTML('afterbegin', `<div class="err">${esc(e.message || e)}</div>`); };

/* ---------- Dashboard ---------- */
async function viewDash() {
  view('লোড হচ্ছে...');
  const [p, o] = await Promise.all([sb.from('products').select('id,stock,active'), sb.from('orders').select('total,status,phone')]);
  if (p.error || o.error) return fail(p.error || o.error);
  const ords = o.data, valid = ords.filter(x => x.status !== 'cancelled');
  view(`<div class="stats">
    <div class="stat"><span class="sm">মোট প্রোডাক্ট</span><b>${p.data.length}</b></div>
    <div class="stat"><span class="sm">স্টক শেষ</span><b>${p.data.filter(x => x.stock < 1).length}</b></div>
    <div class="stat"><span class="sm">নতুন (পেন্ডিং) অর্ডার</span><b>${ords.filter(x => x.status === 'pending').length}</b></div>
    <div class="stat"><span class="sm">মোট অর্ডার</span><b>${ords.length}</b></div>
    <div class="stat"><span class="sm">মোট বিক্রি</span><b>${taka(valid.reduce((a, x) => a + Number(x.total), 0))}</b></div>
    <div class="stat"><span class="sm">কাস্টমার</span><b>${new Set(ords.map(x => x.phone)).size}</b></div></div>`);
}

/* ---------- Products ---------- */
let allProducts = [];
async function viewProducts() {
  view('লোড হচ্ছে...');
  const { data, error } = await sb.from('products').select('*').order('created_at', { ascending: false });
  if (error) return fail(error);
  allProducts = data;
  view(`<button class="btn pri" id="newP" style="margin-bottom:10px">+ নতুন প্রোডাক্ট</button>
    <div class="panel">${data.length ? data.map(p => `<div class="pr">
      <img src="${esc((p.images || [])[0] || '')}" alt="">
      <div class="g"><b>${esc(p.name_bn)}</b> ${p.active ? '' : '<span class="badge">হিডেন</span>'}
        <div class="sm">${taka(p.sale_price ?? p.price)} · স্টক: ${p.stock} · ${esc(p.category || '')}</div></div>
      <button class="btn" data-e="${esc(p.id)}">এডিট</button>
      <button class="btn danger" data-d="${esc(p.id)}">ডিলিট</button></div>`).join('') : '<p class="sm">কোনো প্রোডাক্ট নেই। উপরের বাটনে ক্লিক করে যোগ করুন।</p>'}</div>`);
  $('#newP').onclick = () => productForm();
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => productForm(allProducts.find(p => p.id === b.dataset.e)));
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => delProduct(allProducts.find(p => p.id === b.dataset.d)));
}

const pathFromUrl = u => { const i = u.indexOf('/' + BUCKET + '/'); return i < 0 ? null : decodeURIComponent(u.slice(i + BUCKET.length + 2).split('?')[0]); };

async function delProduct(p) {
  if (!confirm(`"${p.name_bn}" ডিলিট করবেন? এটা ফেরানো যাবে না।`)) return;
  const paths = (p.images || []).map(pathFromUrl).filter(Boolean);
  const { error } = await sb.from('products').delete().eq('id', p.id);
  if (error) return fail(error);
  if (paths.length) await sb.storage.from(BUCKET).remove(paths);
  viewProducts();
}

function productForm(p) {
  const e = p || {};
  let images = [...(e.images || [])];
  const drawImgs = () => {
    $('#imgs').innerHTML = images.map((u, i) => `<div><img src="${esc(u)}"><button type="button" data-x="${i}">×</button></div>`).join('');
    document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { images.splice(+b.dataset.x, 1); drawImgs(); });
  };
  view(`<form class="panel" id="pf">
    <h3>${p ? 'প্রোডাক্ট এডিট' : 'নতুন প্রোডাক্ট'}</h3>
    <div class="two">
      <label class="f">নাম (বাংলা) *<input class="in-f" name="name_bn" required value="${esc(e.name_bn)}"></label>
      <label class="f">Name (English)<input class="in-f" name="name_en" value="${esc(e.name_en)}"></label>
    </div>
    <label class="f">বিবরণ (বাংলা)<textarea class="in-f" name="desc_bn" rows="3">${esc(e.desc_bn)}</textarea></label>
    <label class="f">Description (English)<textarea class="in-f" name="desc_en" rows="3">${esc(e.desc_en)}</textarea></label>
    <div class="two">
      <label class="f">ক্যাটাগরি<input class="in-f" name="category" placeholder="যেমন: শার্ট, শাড়ি" value="${esc(e.category || '')}"></label>
      <label class="f">স্টক *<input class="in-f" type="number" min="0" name="stock" required value="${esc(e.stock ?? 0)}"></label>
      <label class="f">দাম (৳) *<input class="in-f" type="number" min="0" step="0.01" name="price" required value="${esc(e.price ?? '')}"></label>
      <label class="f">অফার দাম (ঐচ্ছিক)<input class="in-f" type="number" min="0" step="0.01" name="sale_price" value="${esc(e.sale_price ?? '')}"></label>
      <label class="f">সাইজ (কমা দিয়ে)<input class="in-f" name="sizes" placeholder="S, M, L, XL" value="${esc((e.sizes || []).join(', '))}"></label>
      <label class="f">রঙ (কমা দিয়ে)<input class="in-f" name="colors" placeholder="Red, Black" value="${esc((e.colors || []).join(', '))}"></label>
    </div>
    <label class="f"><input type="checkbox" name="active" ${e.active === false ? '' : 'checked'}> সাইটে দেখান (বন্ধ করলে হিডেন থাকবে)</label>
    <label class="f">ছবি যোগ করুন<input class="in-f" type="file" id="files" accept="image/*" multiple></label>
    <div class="sm">ছবি ছোট রাখুন (৫০০KB এর নিচে ভালো), প্রথম ছবিটাই মূল ছবি।</div>
    <div class="imgs" id="imgs"></div>
    <div class="err" id="er"></div>
    <div style="margin-top:12px;display:flex;gap:8px"><button class="btn pri" id="sv">সেভ করুন</button><button type="button" class="btn" id="cn">বাতিল</button></div>
  </form>`);
  drawImgs();
  $('#cn').onclick = viewProducts;
  $('#pf').onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target), btn = $('#sv');
    btn.disabled = true; btn.textContent = 'সেভ হচ্ছে...'; $('#er').textContent = '';
    try {
      for (const file of $('#files').files) {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000' });
        if (error) throw error;
        images.push(sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
      }
      const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
      const row = {
        name_bn: f.get('name_bn').trim(), name_en: f.get('name_en').trim() || null,
        desc_bn: f.get('desc_bn').trim() || null, desc_en: f.get('desc_en').trim() || null,
        category: f.get('category').trim() || 'General',
        price: Number(f.get('price')), sale_price: f.get('sale_price') === '' ? null : Number(f.get('sale_price')),
        stock: parseInt(f.get('stock'), 10) || 0,
        sizes: list(f.get('sizes')), colors: list(f.get('colors')),
        images, active: f.get('active') === 'on'
      };
      const res = p ? await sb.from('products').update(row).eq('id', p.id) : await sb.from('products').insert(row);
      if (res.error) throw res.error;
      viewProducts();
    } catch (err) {
      $('#er').textContent = err.message || String(err);
      btn.disabled = false; btn.textContent = 'সেভ করুন';
    }
  };
}

/* ---------- Orders ---------- */
let ordFilter = 'all';
async function viewOrders() {
  view('লোড হচ্ছে...');
  const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false });
  if (error) return fail(error);
  const list = data.filter(o => ordFilter === 'all' || o.status === ordFilter);
  view(`<div class="tabs"><button class="chip ${ordFilter === 'all' ? 'on' : ''}" data-f="all">সব (${data.length})</button>
    ${STATUSES.map(s => `<button class="chip ${ordFilter === s ? 'on' : ''}" data-f="${s}">${STATUS_BN[s]} (${data.filter(o => o.status === s).length})</button>`).join('')}</div>
    ${list.length ? list.map(o => `<div class="panel">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <b>#${o.order_no} · ${esc(o.customer_name)}</b><span class="sm">${new Date(o.created_at).toLocaleString('bn-BD')}</span></div>
      <div class="sm">📞 <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a>${o.email ? ' · ' + esc(o.email) : ''}</div>
      <div class="sm">📍 ${esc(o.address)} (${o.zone === 'dhaka' ? 'ঢাকার ভিতরে' : 'ঢাকার বাইরে'})</div>
      ${o.note ? `<div class="sm">📝 ${esc(o.note)}</div>` : ''}
      <div style="margin:8px 0">${(o.items || []).map(i => `<div class="sm">• ${esc(i.name_bn || i.name)} ${esc([i.size, i.color].filter(Boolean).join('/'))} × ${i.qty} = ${taka(i.price * i.qty)}</div>`).join('')}</div>
      <div><b>মোট: ${taka(o.total)}</b> <span class="sm">(পণ্য ${taka(o.subtotal)} + ডেলিভারি ${taka(o.shipping)}) · ${esc(o.payment_method)}</span></div>
      <div style="display:flex;gap:8px;margin-top:8px;align-items:center">
        <select class="in-f" style="width:auto" data-s="${esc(o.id)}">${STATUSES.map(s => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${STATUS_BN[s]}</option>`).join('')}</select>
        <button class="btn danger" data-del="${esc(o.id)}">ডিলিট</button></div></div>`).join('') : '<p class="sm">কোনো অর্ডার নেই</p>'}`);
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { ordFilter = b.dataset.f; viewOrders(); });
  document.querySelectorAll('[data-s]').forEach(s => s.onchange = async () => {
    const { error } = await sb.from('orders').update({ status: s.value }).eq('id', s.dataset.s);
    if (error) fail(error); else viewOrders();
  });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('এই অর্ডার ডিলিট করবেন?')) return;
    const { error } = await sb.from('orders').delete().eq('id', b.dataset.del);
    if (error) fail(error); else viewOrders();
  });
}

/* ---------- Customers ---------- */
async function viewCustomers() {
  view('লোড হচ্ছে...');
  const { data, error } = await sb.from('orders').select('customer_name,phone,email,address,total,status,created_at').order('created_at', { ascending: false });
  if (error) return fail(error);
  const m = new Map();
  for (const o of data) {
    const c = m.get(o.phone) || { name: o.customer_name, phone: o.phone, email: o.email, address: o.address, n: 0, sum: 0, last: o.created_at };
    c.n++; if (o.status !== 'cancelled') c.sum += Number(o.total);
    m.set(o.phone, c);
  }
  const list = [...m.values()];
  view(`<div class="panel"><div class="sm" style="margin-bottom:8px">মোট ${list.length} জন কাস্টমার (ফোন নম্বর অনুযায়ী)</div>
    ${list.map(c => `<div class="pr"><div class="g"><b>${esc(c.name)}</b>
      <div class="sm">📞 <a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>${c.email ? ' · ' + esc(c.email) : ''}</div>
      <div class="sm">📍 ${esc(c.address)}</div></div>
      <div style="text-align:right"><b>${taka(c.sum)}</b><div class="sm">${c.n} টি অর্ডার</div></div></div>`).join('') || '<p class="sm">কোনো কাস্টমার নেই</p>'}</div>`);
}

init();
