const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const taka = n => CONFIG.CURRENCY + Number(n).toLocaleString('en-US');

const T = {
  bn: {heroTitle:'নতুন কালেকশন', heroSub:'সারা বাংলাদেশে ক্যাশ অন ডেলিভারি', search:'প্রোডাক্ট খুঁজুন...', all:'সব', add:'কার্টে যোগ করুন',
    cart:'আপনার কার্ট', empty:'কার্ট খালি', none:'কোনো প্রোডাক্ট পাওয়া যায়নি', sub:'সাবটোটাল', ship:'ডেলিভারি চার্জ', total:'মোট',
    checkout:'অর্ডার করুন', name:'আপনার নাম', phone:'মোবাইল নম্বর', email:'ইমেইল (ঐচ্ছিক)', address:'পুরো ঠিকানা', zone:'ডেলিভারি এলাকা',
    dhaka:'ঢাকার ভিতরে', outside:'ঢাকার বাইরে', note:'নোট (ঐচ্ছিক)', place:'অর্ডার কনফার্ম করুন', cod:'পেমেন্ট: ক্যাশ অন ডেলিভারি',
    okTitle:'অর্ডার সফল হয়েছে!', okMsg:'আপনার অর্ডার নম্বর', okSub:'আমরা শীঘ্রই ফোন করে কনফার্ম করব।', size:'সাইজ', color:'রঙ', qty:'পরিমাণ',
    out:'স্টক শেষ', sale:'অফার', load:'লোড হচ্ছে...', back:'← কার্টে ফিরুন', contact:'যোগাযোগ (WhatsApp)', stock:'স্টকে আছে', lang:'English', err:'সমস্যা হয়েছে: ', fill:'সব তথ্য ঠিকমতো দিন', remove:'মুছুন'},
  en: {heroTitle:'New Collection', heroSub:'Cash on delivery all over Bangladesh', search:'Search products...', all:'All', add:'Add to cart',
    cart:'Your cart', empty:'Your cart is empty', none:'No products found', sub:'Subtotal', ship:'Delivery', total:'Total',
    checkout:'Checkout', name:'Your name', phone:'Mobile number', email:'Email (optional)', address:'Full address', zone:'Delivery area',
    dhaka:'Inside Dhaka', outside:'Outside Dhaka', note:'Note (optional)', place:'Confirm order', cod:'Payment: Cash on delivery',
    okTitle:'Order placed!', okMsg:'Your order number', okSub:'We will call you shortly to confirm.', size:'Size', color:'Color', qty:'Quantity',
    out:'Out of stock', sale:'Sale', load:'Loading...', back:'← Back to cart', contact:'Contact (WhatsApp)', stock:'In stock', lang:'বাংলা', err:'Error: ', fill:'Please fill all fields correctly', remove:'Remove'}
};
let lang = localStorage.getItem('lang') || 'bn';
const t = k => T[lang][k];
let products = [], cat = 'all', q = '';
let cart = [];
try { cart = JSON.parse(localStorage.getItem('cart') || '[]'); } catch (e) { cart = []; }

const pName = p => (lang === 'bn' ? p.name_bn : (p.name_en || p.name_bn));
const pDesc = p => (lang === 'bn' ? p.desc_bn : (p.desc_en || p.desc_bn)) || '';
const unit = p => p.sale_price != null ? Number(p.sale_price) : Number(p.price);
const img = p => (p.images && p.images[0]) || 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="100%" height="100%" fill="#eee"/></svg>');
const saveCart = () => { localStorage.setItem('cart', JSON.stringify(cart)); $('#cartCount').textContent = cart.reduce((a, c) => a + c.qty, 0); };

function applyLang() {
  document.documentElement.lang = lang;
  $('#logo').textContent = CONFIG.SHOP_NAME;
  $('#search').placeholder = t('search');
  $('#langBtn').textContent = t('lang');
  document.querySelectorAll('[data-i18n]').forEach(e => e.textContent = t(e.dataset.i18n));
  $('#foot').textContent = '© ' + new Date().getFullYear() + ' ' + CONFIG.SHOP_NAME;
  const wa = $('#wa'); wa.textContent = t('contact'); wa.href = 'https://wa.me/' + CONFIG.WHATSAPP;
  renderCats(); renderGrid(); saveCart();
}

async function load() {
  $('#grid').innerHTML = '<div class="empty">' + esc(t('load')) + '</div>';
  const { data, error } = await sb.from('products').select('*').eq('active', true).order('created_at', { ascending: false });
  if (error) { $('#grid').innerHTML = '<div class="empty">' + esc(error.message) + '</div>'; return; }
  products = data || [];
  applyLang();
}

function renderCats() {
  const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
  $('#cats').innerHTML = ['all', ...cats].map(c =>
    `<button class="chip ${c === cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c === 'all' ? t('all') : c)}</button>`).join('');
}

function renderGrid() {
  const list = products.filter(p => (cat === 'all' || p.category === cat) &&
    (!q || (p.name_bn + ' ' + (p.name_en || '')).toLowerCase().includes(q.toLowerCase())));
  $('#grid').innerHTML = list.length ? list.map(p => `
    <div class="card" data-id="${esc(p.id)}">
      ${p.stock < 1 ? `<span class="tag out">${esc(t('out'))}</span>` : (p.sale_price != null ? `<span class="tag">${esc(t('sale'))}</span>` : '')}
      <img src="${esc(img(p))}" alt="${esc(pName(p))}" loading="lazy">
      <div class="in"><h3>${esc(pName(p))}</h3>
      <div class="price">${taka(unit(p))}${p.sale_price != null ? `<s>${taka(p.price)}</s>` : ''}</div></div>
    </div>`).join('') : `<div class="empty">${esc(t('none'))}</div>`;
}

function openSheet(html) {
  $('#sheet').innerHTML = html + '<button class="x" id="xBtn" aria-label="close">×</button>';
  $('#modal').classList.remove('hidden');
  $('#xBtn').onclick = closeSheet;
}
function closeSheet() { $('#modal').classList.add('hidden'); }

function showProduct(id) {
  const p = products.find(x => x.id === id); if (!p) return;
  let size = (p.sizes || [])[0] || '', color = (p.colors || [])[0] || '', qty = 1, cur = 0;
  const draw = () => {
    const imgs = p.images && p.images.length ? p.images : [img(p)];
    openSheet(`
      <img class="main-img" src="${esc(imgs[cur])}" alt="">
      <div class="thumbs">${imgs.map((u, i) => `<img src="${esc(u)}" data-i="${i}" class="${i === cur ? 'on' : ''}">`).join('')}</div>
      <h2>${esc(pName(p))}</h2>
      <div class="price" style="font-size:20px">${taka(unit(p))}${p.sale_price != null ? `<s>${taka(p.price)}</s>` : ''}</div>
      <p class="sm" style="margin:8px 0;white-space:pre-line">${esc(pDesc(p))}</p>
      ${(p.sizes || []).length ? `<div class="lbl">${esc(t('size'))}</div><div class="opts">${p.sizes.map(s => `<button class="chip ${s === size ? 'on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
      ${(p.colors || []).length ? `<div class="lbl">${esc(t('color'))}</div><div class="opts">${p.colors.map(c => `<button class="chip ${c === color ? 'on' : ''}" data-col="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      ${p.stock < 1 ? `<p class="err">${esc(t('out'))}</p>` : `
      <div class="qty"><button id="mn">−</button><b id="qv">${qty}</b><button id="pl">+</button></div>
      <button class="btn pri" id="addBtn" style="width:100%;padding:12px">${esc(t('add'))}</button>`}`);
    document.querySelectorAll('.thumbs img').forEach(e => e.onclick = () => { cur = +e.dataset.i; draw(); });
    document.querySelectorAll('[data-s]').forEach(e => e.onclick = () => { size = e.dataset.s; draw(); });
    document.querySelectorAll('[data-col]').forEach(e => e.onclick = () => { color = e.dataset.col; draw(); });
    if (p.stock >= 1) {
      $('#mn').onclick = () => { qty = Math.max(1, qty - 1); $('#qv').textContent = qty; };
      $('#pl').onclick = () => { qty = Math.min(Math.min(20, p.stock), qty + 1); $('#qv').textContent = qty; };
      $('#addBtn').onclick = () => {
        const ex = cart.find(c => c.id === p.id && c.size === size && c.color === color);
        if (ex) ex.qty = Math.min(20, ex.qty + qty); else cart.push({ id: p.id, size, color, qty });
        saveCart(); showCart();
      };
    }
  };
  draw();
}

const shipFee = zone => zone === 'dhaka' ? 70 : 120; // শুধু দেখানোর জন্য; আসল হিসাব ডাটাবেসে হয়

function cartLines() {
  return cart.map(c => ({ c, p: products.find(x => x.id === c.id) })).filter(x => x.p);
}

function showCart() {
  const lines = cartLines();
  if (!lines.length) { openSheet(`<h2>${esc(t('cart'))}</h2><p class="sm" style="padding:20px 0">${esc(t('empty'))}</p>`); return; }
  const sub = lines.reduce((a, { c, p }) => a + unit(p) * c.qty, 0);
  openSheet(`<h2>${esc(t('cart'))}</h2>
    ${lines.map(({ c, p }, i) => `<div class="row"><img src="${esc(img(p))}" alt="">
      <div class="g"><div>${esc(pName(p))}</div><div class="sm">${esc([c.size, c.color].filter(Boolean).join(' / '))}</div>
      <div class="price">${taka(unit(p))} × ${c.qty}</div></div>
      <button class="btn" data-rm="${i}">${esc(t('remove'))}</button></div>`).join('')}
    <div class="sum t"><span>${esc(t('sub'))}</span><span>${taka(sub)}</span></div>
    <button class="btn pri" id="goCo" style="width:100%;padding:12px;margin-top:12px">${esc(t('checkout'))}</button>`);
  document.querySelectorAll('[data-rm]').forEach(e => e.onclick = () => { cart.splice(+e.dataset.rm, 1); saveCart(); showCart(); });
  $('#goCo').onclick = showCheckout;
}

function showCheckout() {
  const lines = cartLines();
  const sub = lines.reduce((a, { c, p }) => a + unit(p) * c.qty, 0);
  openSheet(`<h2>${esc(t('checkout'))}</h2>
    <a href="#" id="bk" class="sm">${esc(t('back'))}</a>
    <form id="co">
      <label class="f">${esc(t('name'))}<input name="name" required minlength="2" autocomplete="name"></label>
      <label class="f">${esc(t('phone'))}<input name="phone" required type="tel" inputmode="tel" minlength="6" autocomplete="tel"></label>
      <label class="f">${esc(t('email'))}<input name="email" type="email" autocomplete="email"></label>
      <label class="f">${esc(t('address'))}<textarea name="address" rows="2" required minlength="5"></textarea></label>
      <label class="f">${esc(t('zone'))}<select name="zone" id="zone"><option value="dhaka">${esc(t('dhaka'))}</option><option value="outside">${esc(t('outside'))}</option></select></label>
      <label class="f">${esc(t('note'))}<input name="note"></label>
      <p class="sm" style="margin-top:12px">${esc(t('cod'))}</p>
      <div class="sum"><span>${esc(t('sub'))}</span><span>${taka(sub)}</span></div>
      <div class="sum"><span>${esc(t('ship'))}</span><span id="shv">${taka(shipFee('dhaka'))}</span></div>
      <div class="sum t"><span>${esc(t('total'))}</span><span id="tot">${taka(sub + shipFee('dhaka'))}</span></div>
      <div class="err" id="er"></div>
      <button class="btn pri" id="sub" style="width:100%;padding:12px;margin-top:12px">${esc(t('place'))}</button>
    </form>`);
  $('#bk').onclick = e => { e.preventDefault(); showCart(); };
  $('#zone').onchange = e => { const f = shipFee(e.target.value); $('#shv').textContent = taka(f); $('#tot').textContent = taka(sub + f); };
  $('#co').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    $('#sub').disabled = true; $('#er').textContent = '';
    const items = lines.map(({ c }) => ({ id: c.id, qty: c.qty, size: c.size || null, color: c.color || null }));
    const { data, error } = await sb.rpc('place_order', {
      p_name: f.get('name'), p_phone: f.get('phone'), p_email: f.get('email'), p_address: f.get('address'),
      p_zone: f.get('zone'), p_note: f.get('note'), p_items: items
    });
    if (error) { $('#er').textContent = t('err') + error.message; $('#sub').disabled = false; return; }
    cart = []; saveCart();
    openSheet(`<div class="ok"><div class="big">✅</div><h2>${esc(t('okTitle'))}</h2>
      <p>${esc(t('okMsg'))}: <b>#${esc(data)}</b></p><p class="sm">${esc(t('okSub'))}</p></div>`);
    load();
  };
}

$('#grid').onclick = e => { const c = e.target.closest('.card'); if (c) showProduct(c.dataset.id); };
$('#cats').onclick = e => { const c = e.target.closest('.chip'); if (c) { cat = c.dataset.c; renderCats(); renderGrid(); } };
$('#search').oninput = e => { q = e.target.value.trim(); renderGrid(); };
$('#langBtn').onclick = () => { lang = lang === 'bn' ? 'en' : 'bn'; localStorage.setItem('lang', lang); applyLang(); };
$('#cartBtn').onclick = showCart;
$('#modal').onclick = e => { if (e.target.id === 'modal') closeSheet(); };

applyLang();
load();
