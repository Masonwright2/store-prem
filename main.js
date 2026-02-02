/* =========================
   SportSmart — main.js
   ========================= */
'use strict';

/* ---------- Tiny DOM helpers ---------- */
const q = (sel, root = document) => {
  for (const s of sel.split(',')) {
    const el = root.querySelector(s.trim());
    if (el) return el;
  }
  return null;
};
const qa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------- Cart storage ---------- */
const CART_KEY = 'ss_cart_v1';

const getCart = () => {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; }
  catch { return {}; }
};
const saveCart = (obj) => {
  localStorage.setItem(CART_KEY, JSON.stringify(obj));
  updateCartCount();
};
const addToCart = (item, qty = 1) => {
  const cart = getCart();
  const id = item.id;
  if (!cart[id]) cart[id] = { ...item, qty: 0 };
  cart[id].qty = Math.max(1, (cart[id].qty || 0) + qty);
  saveCart(cart);
};
const setQty = (id, qty) => {
  const cart = getCart();
  if (!cart[id]) return;
  cart[id].qty = Math.max(1, Number(qty) || 1);
  saveCart(cart);
};
const removeFromCart = (id) => { const c = getCart(); delete c[id]; saveCart(c); };
const clearCart = () => saveCart({});
const countCartItems = () => Object.values(getCart()).reduce((s, it) => s + (it.qty || 0), 0);
const updateCartCount = () => { const b = q('#cart-count'); if (b) b.textContent = countCartItems(); };

/* ---------- Utilities ---------- */
const slug = (s = '') => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const fmt  = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const getTitleFromCard = (card) => {
  const el = q('.product-title', card) || q('h3', card) || q('.title', card);
  return el ? el.textContent.trim() : 'Untitled';
};
const parsePriceText = (text = '') => {
  const m = text.match(/[\d]+(?:,\d{3})*(?:\.\d+)?/);
  return m ? Number(m[0].replace(/,/g, '')) : 0;
};
const getPriceFromCard = (card) => {
  const pEl = q('.price', card);
  if (pEl && pEl.getAttribute('data-price')) return Number(pEl.getAttribute('data-price'));
  if (pEl) return parsePriceText(pEl.textContent);
  const cand = qa('*', card).find(n => /\$\s*\d/.test(n.textContent));
  return cand ? parsePriceText(cand.textContent) : 0;
};
const getProductDataFromCard = (card) => {
  const id = card.dataset.id || `auto-${slug(getTitleFromCard(card))}-${slug(card.dataset.category || '')}`;
  const title = getTitleFromCard(card);
  const image = (q('img', card)?.getAttribute('src')) || '';
  const price = getPriceFromCard(card);
  const category = (card.dataset.category || '').toLowerCase();
  return { id, title, image, price, category };
};

/* =========================================================
   LANDING: Filters + Search + Product Add-to-Cart
   ========================================================= */
const state = { q: '', category: 'all' };

function applyFilters() {
  const qtext = state.q.toLowerCase();
  const cat = state.category.toLowerCase();
  qa('.product-card').forEach(card => {
    const title = getTitleFromCard(card).toLowerCase();
    const c = (card.dataset.category || '').toLowerCase();
    const okText = !qtext || title.includes(qtext);
    const okCat = cat === 'all' || c === cat;
    card.style.display = (okText && okCat) ? '' : 'none';
  });
  qa('.filter-nav a').forEach(a => {
    a.classList.toggle('active', (a.dataset.filter || 'all').toLowerCase() === cat);
  });
}

function initSearchAndFilters() {
  const form   = q('#navSearch');
  const input  = q('#searchInput,.search-input');
  const select = q('#navCategory,.category-filter');

  // chips
  qa('.filter-nav a').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      state.category = (a.dataset.filter || 'all').toLowerCase();
      if (select) select.value = state.category;
      applyFilters();
    });
  });

  // select
  if (select) {
    select.addEventListener('change', (e) => {
      state.category = (e.target.value || 'all').toLowerCase();
      applyFilters();
    });
  }

  // search
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      state.q = (input?.value || '').trim();
      applyFilters();
    });
  }
  if (input) {
    input.addEventListener('input', (e) => {
      state.q = e.target.value.trim();
      applyFilters();
    });
  }
}

function initProductGrid() {
  qa('.product-card').forEach((card, i) => {
    if (!card.dataset.id) card.dataset.id = `card-${i + 1}-${slug(getTitleFromCard(card))}`;
    const btn = q('.add-to-cart', card) || q('button', card);
    if (!btn) return;
    if (!btn.dataset.add) btn.dataset.add = card.dataset.id;
    btn.addEventListener('click', () => {
      const item = getProductDataFromCard(card);
      addToCart(item);
      const t = btn.textContent;
      btn.textContent = 'Added!'; btn.disabled = true;
      setTimeout(() => { btn.textContent = t; btn.disabled = false; }, 700);
    });
  });
}

/* =========================================================
   HOT DEALS: Infinite merry-go-round + centered + add-to-cart
   ========================================================= */

/* -- Deals Add-to-Cart helpers -- */
function parseFirstPriceFromDeal(item) {
  const el = item.querySelector('.deal-price');
  if (!el) return 0;
  const m = el.textContent.match(/[\d]+(?:,\d{3})*(?:\.\d+)?/);
  return m ? Number(m[0].replace(/,/g, '')) : 0;
}
function getDealData(item) {
  const title = (item.querySelector('h4')?.textContent || 'Deal Item').trim();
  const image = item.querySelector('img')?.getAttribute('src') || '';
  const price = parseFirstPriceFromDeal(item);
  const id = item.dataset.id || `deal-${title.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
  const category = (item.dataset.category || 'deals').toLowerCase();
  return { id, title, image, price, category };
}
function initDealsAddToCart() {
  const items = qa('.carousel-3d .carousel-item');
  if (!items.length) return;
  items.forEach((item) => {
    if (item.querySelector('.deal-add')) return;
    const btn = document.createElement('button');
    btn.className = 'deal-add';
    btn.type = 'button';
    btn.textContent = 'Add to Cart';
    btn.addEventListener('click', () => {
      addToCart(getDealData(item), 1);
      const t = btn.textContent;
      btn.textContent = 'Added!';
      btn.disabled = true;
      setTimeout(() => { btn.textContent = t; btn.disabled = false; }, 700);
    });
    item.appendChild(btn);
  });
}

/* -- Infinite carousel with clones, always centers active -- */
function initCarousel() {
  const scroller = q('.carousel-3d');
  const prev = q('.carousel-btn.prev');
  const next = q('.carousel-btn.next');
  if (!scroller) return;

  scroller.style.scrollBehavior = 'auto';

  const originals = qa('.carousel-item', scroller);
  if (!originals.length) return;

  const getItemWidth = () => originals[0].getBoundingClientRect().width || 250;
  const viewCount = () => Math.max(3, Math.round(scroller.clientWidth / (getItemWidth() + 16)));
  let CLONE_COUNT = Math.max(3, viewCount() + 1);

  let allItems = [];
  let offset = 0;
  let idx = 0;

  const clearTrack = () => { scroller.innerHTML = ''; };

  const buildTrack = () => {
    clearTrack();
    CLONE_COUNT = Math.max(3, viewCount() + 1);

    const headClones = originals.slice(-CLONE_COUNT).map(n => n.cloneNode(true));
    const tailClones = originals.slice(0, CLONE_COUNT).map(n => n.cloneNode(true));
    [...headClones, ...originals, ...tailClones].forEach(n => {
      n.classList.remove('active');
      scroller.appendChild(n);
    });

    allItems = qa('.carousel-item', scroller);
    offset = CLONE_COUNT;
  };

  const activate = (i) => {
    allItems.forEach(el => el.classList.remove('active'));
    allItems[i]?.classList.add('active');
  };

  const centerOn = (i, smooth = true) => {
    if (i < 0) i = allItems.length + i;
    if (i >= allItems.length) i = i % allItems.length;
    idx = i; activate(idx);

    const el = allItems[idx];
    if (!el) return;
    const elRect = el.getBoundingClientRect();
    const scRect = scroller.getBoundingClientRect();
    const targetLeft = scroller.scrollLeft + (elRect.left - scRect.left) - (scRect.width - elRect.width) / 2;

    scroller.style.scrollBehavior = smooth ? 'smooth' : 'auto';
    scroller.scrollLeft = targetLeft;

    const realStart = offset;
    const realEnd = offset + originals.length - 1;

    clearTimeout(centerOn._snapTimer);
    centerOn._snapTimer = setTimeout(() => {
      if (idx < realStart) {
        idx += originals.length;
        activate(idx);
        scroller.style.scrollBehavior = 'auto';
        const el2 = allItems[idx];
        const r2 = el2.getBoundingClientRect();
        const s2 = scroller.getBoundingClientRect();
        const target2 = scroller.scrollLeft + (r2.left - s2.left) - (s2.width - r2.width) / 2;
        scroller.scrollLeft = target2;
      } else if (idx > realEnd) {
        idx -= originals.length;
        activate(idx);
        scroller.style.scrollBehavior = 'auto';
        const el2 = allItems[idx];
        const r2 = el2.getBoundingClientRect();
        const s2 = scroller.getBoundingClientRect();
        const target2 = scroller.scrollLeft + (r2.left - s2.left) - (s2.width - r2.width) / 2;
        scroller.scrollLeft = target2;
      }
    }, smooth ? 260 : 0);
  };

  // Buttons
  prev?.addEventListener('click', () => centerOn(idx - 1, true));
  next?.addEventListener('click', () => centerOn(idx + 1, true));

  // Rebuild on resize (keeps 5-up fitting nicely)
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const activeTitle = (allItems[idx]?.querySelector('h4')?.textContent || '').trim();
      buildTrack();
      let startReal = originals.findIndex(o => (o.querySelector('h4')?.textContent || '').trim() === activeTitle);
      if (startReal === -1) startReal = 0;
      centerOn(offset + startReal, false);
    }, 120);
  });

  // Initial build + center
  buildTrack();

  let startReal = originals.findIndex(el => el.classList.contains('active'));
  if (startReal === -1) startReal = 0;

  const imgs = qa('img', scroller);
  let remaining = imgs.length;
  const ready = () => {
    centerOn(offset + startReal, false);
    initDealsAddToCart(); // ensure buttons are present on clones too
  };
  if (!remaining) ready();
  imgs.forEach(img => {
    if (img.complete) { if (--remaining === 0) ready(); }
    else img.addEventListener('load', () => { if (--remaining === 0) ready(); }, { once: true });
  });
}

/* =======================================
   CART PAGE: Render, Qty, Remove, Totals
   ======================================= */
const computeTotals = () => {
  const items = Object.values(getCart());
  const subtotal = items.reduce((s, it) => s + (Number(it.price) || 0) * (it.qty || 0), 0);
  const tax = +(subtotal * 0.06).toFixed(2);
  const total = +(subtotal + tax).toFixed(2);
  return { subtotal, tax, total, items };
};

function renderCart() {
  const itemsEl = q('#cartItems'); if (!itemsEl) return;
  const emptyEl = q('#cartEmpty');
  const wrapEl = q('#cartWrap');
  const subtotalEl = q('#subtotal');
  const taxEl = q('#tax');
  const totalEl = q('#total');

  const { subtotal, tax, total, items } = computeTotals();

  if (!items.length) {
    if (emptyEl) emptyEl.hidden = false;
    if (wrapEl) wrapEl.style.display = 'none';
    if (subtotalEl) subtotalEl.textContent = fmt(0);
    if (taxEl) taxEl.textContent = fmt(0);
    if (totalEl) totalEl.textContent = fmt(0);
    updateCartCount();
    return;
  }

  if (emptyEl) emptyEl.hidden = true;
  if (wrapEl) wrapEl.style.display = '';

  itemsEl.innerHTML = '';
  items.forEach(it => {
    const row = document.createElement('div');
    row.className = 'item';
    row.innerHTML = `
      <div class="thumb"><img src="${it.image || ''}" alt=""></div>
      <div>
        <div class="title">${it.title}</div>
        <div class="meta">${(it.category || '').toUpperCase()} • ${fmt(it.price)}</div>
      </div>
      <div class="qty" data-qty="${it.id}">
        <button data-dec aria-label="Decrease quantity">-</button>
        <input type="number" min="1" value="${it.qty}" aria-label="Quantity">
        <button data-inc aria-label="Increase quantity">+</button>
      </div>
      <div class="line-price">${fmt((Number(it.price)||0) * (it.qty||0))}</div>
      <button class="remove-btn" data-remove="${it.id}">Remove</button>
    `;
    itemsEl.appendChild(row);
  });

  if (subtotalEl) subtotalEl.textContent = fmt(subtotal);
  if (taxEl) taxEl.textContent = fmt(tax);
  if (totalEl) totalEl.textContent = fmt(total);
  updateCartCount();
}

function initCartPage() {
  const itemsEl = q('#cartItems');
  if (!itemsEl) return;

  renderCart();

  itemsEl.addEventListener('click', (e) => {
    const dec = e.target.closest('[data-dec]');
    const inc = e.target.closest('[data-inc]');
    const rem = e.target.closest('[data-remove]');
    if (dec || inc) {
      const wrap = e.target.closest('[data-qty]'); if (!wrap) return;
      const id = wrap.getAttribute('data-qty');
      const input = q('input', wrap);
      let v = Number(input.value) || 1;
      v = dec ? Math.max(1, v - 1) : v + 1;
      input.value = v;
      setQty(id, v);
      renderCart();
    }
    if (rem) { removeFromCart(rem.getAttribute('data-remove')); renderCart(); }
  });

  itemsEl.addEventListener('input', (e) => {
    const wrap = e.target.closest('[data-qty]'); if (!wrap) return;
    const id = wrap.getAttribute('data-qty');
    const v = Math.max(1, Number(e.target.value) || 1);
    setQty(id, v);
    renderCart();
  });

  q('#clearBtn')?.addEventListener('click', () => { clearCart(); renderCart(); });
  q('#checkoutBtn')?.addEventListener('click', () => {
    const totalText = q('#total')?.textContent || '$0.00';
    alert(`Mock checkout complete!\n\nCharged: ${totalText}\nOrder ID: ` + Math.random().toString(36).slice(2,8).toUpperCase());
    clearCart(); renderCart();
  });
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  try {
    updateCartCount();
    initSearchAndFilters();
    initProductGrid();
    initCarousel();          // builds + centers + clones
    initDealsAddToCart();    // add buttons to deals (and clones after build ready)

    // Smooth scroll for CTA
    const cta = q('.cta-btn[href^="#"]');
    if (cta && cta.getAttribute('href')) {
      cta.addEventListener('click', (e) => {
        const target = document.querySelector(cta.getAttribute('href'));
        if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
      });
    }

    // Footer year
    const y = q('#year'); if (y) y.textContent = new Date().getFullYear();

    // Cart page features
    initCartPage();
  } catch (err) {
    console.error('SportSmart init error:', err);
  }
});



