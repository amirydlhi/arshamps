(() => {
  'use strict';

  const STORE_KEYS = { cart: 'arsham-ps-cart-v2', compare: 'arsham-ps-compare-v2' };
  // Use browser storage when available; file:// previews and privacy-restricted browsers
  // fall back to in-memory storage so the storefront remains usable.
  const storage = (() => {
    try {
      const store = window.localStorage;
      const probe = '__arsham_storage_probe__';
      store.setItem(probe, '1');
      store.removeItem(probe);
      return store;
    } catch {
      const values = new Map();
      return {
        getItem: key => values.has(key) ? values.get(key) : null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key)
      };
    }
  })();
  const readStore = (key, fallback) => {
    try { return JSON.parse(storage.getItem(key) || JSON.stringify(fallback)); }
    catch { return fallback; }
  };

  const state = {
    products: [],
    cart: readStore(STORE_KEYS.cart, {}),
    compare: readStore(STORE_KEYS.compare, []),
    slide: 0,
    query: '',
    filter: 'all'
  };

  const bySlug = slug => state.products.find(product => product.slug === slug);
  const fa = value => Number(value || 0).toLocaleString('fa-IR');
  const money = value => `${fa(value)} تومان`;
  const kindLabel = { console: 'کنسول خانگی', handheld: 'کنسول دستی', accessory: 'لوازم جانبی' };
  const imagePath = slug => `assets/products/${slug}.jpg`;
  const assetPath = path => path;
  const slides = [
    {
      slug: 'ps5-slim-disc', eyebrow: 'پیشنهاد ویژه', title: 'پلی‌استیشن ۵ اسلیم',
      subtitle: 'قدرت نسل نهم در بدنه‌ای جمع‌وجور؛ آماده برای 4K و ۱۲۰ فریم.',
      image: assetPath('assets/banners/hero-ps5.jpg'), position: 'center center'
    },
    {
      slug: 'xbox-series-x', eyebrow: 'Game Pass در دسترس شما', title: 'ایکس‌باکس سری ایکس',
      subtitle: 'قدرت گرافیکی نسل نهم و دسترسی به کتابخانه‌ای بزرگ از بازی‌ها.',
      image: assetPath('assets/banners/hero-xbox.jpg'), position: 'center center'
    },
    {
      slug: 'nintendo-switch-2', eyebrow: 'جدید · ۲۰۲۵', title: 'نینتندو سوییچ ۲',
      subtitle: 'نسل جدید بازی قابل‌حمل و خانگی؛ در خانه و هر جا که باشید.',
      image: assetPath('assets/banners/hero-switch2.jpg'), position: 'center center'
    }
  ];

  function safeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function persist() {
    storage.setItem(STORE_KEYS.cart, JSON.stringify(state.cart));
    storage.setItem(STORE_KEYS.compare, JSON.stringify(state.compare));
    updateHeaderCounts();
  }

  function updateHeaderCounts() {
    const cartCount = Object.values(state.cart).reduce((sum, qty) => sum + Number(qty || 0), 0);
    const cartBadge = document.getElementById('cart-count');
    const compareBadge = document.getElementById('compare-count');
    if (cartBadge) cartBadge.textContent = cartCount ? fa(cartCount) : '';
    if (compareBadge) compareBadge.textContent = state.compare.length ? fa(state.compare.length) : '';
  }

  let toastTimer;
  function toast(message) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 2100);
  }

  function addToCart(id) {
    const key = String(id);
    state.cart[key] = (state.cart[key] || 0) + 1;
    persist();
    toast('محصول به سبد خرید اضافه شد.');
  }

  function toggleCompare(id) {
    const value = Number(id);
    if (state.compare.includes(value)) {
      state.compare = state.compare.filter(item => item !== value);
    } else {
      if (state.compare.length >= 3) {
        toast('حداکثر ۳ محصول را می‌توانید مقایسه کنید.');
        return;
      }
      state.compare.push(value);
    }
    persist();
    render();
  }

  function removeCompare(id) {
    state.compare = state.compare.filter(item => item !== Number(id));
    persist();
    render();
  }

  function productCard(product) {
    const image = imagePath(product.slug);
    return `
      <article class="product-card">
        <a class="product-photo" href="#product/${encodeURIComponent(product.slug)}" aria-label="مشاهده ${safeText(product.name)}">
          <img src="${image}" alt="${safeText(product.name)}" loading="lazy">
          ${product.badge ? `<span class="product-badge">${safeText(product.badge)}</span>` : ''}
        </a>
        <div class="product-info">
          <span class="product-brand">${safeText(product.brand)}</span>
          <a class="product-title" href="#product/${encodeURIComponent(product.slug)}">${safeText(product.name)}</a>
          <span class="product-tagline">${safeText(product.tagline || '')}</span>
          <div class="product-price-row">
            <div>
              ${product.oldPrice ? `<div class="product-old-price">${money(product.oldPrice)}</div>` : ''}
              <div class="product-price">${money(product.price)}</div>
            </div>
          </div>
          <div class="product-actions">
            <button class="dark-button" data-add="${product.id}">افزودن به سبد</button>
            ${product.kind !== 'accessory' ? `<button class="compare-add ${state.compare.includes(product.id) ? 'active' : ''}" data-compare="${product.id}" aria-label="افزودن به مقایسه" title="مقایسه">⇄</button>` : ''}
          </div>
        </div>
      </article>`;
  }

  function productSection(title, kind) {
    const products = state.products.filter(product => product.kind === kind).slice(0, 4);
    if (!products.length) return '';
    return `
      <section class="site-wrap section">
        <div class="section-heading">
          <h2>${title}</h2>
          <a class="text-link" href="#products?kind=${kind}">مشاهده همه <span aria-hidden="true">←</span></a>
        </div>
        <div class="product-grid">${products.map(productCard).join('')}</div>
      </section>`;
  }

  function renderHero() {
    const slide = slides[state.slide % slides.length];
    const product = bySlug(slide.slug);
    return `
      <section class="hero" aria-label="پیشنهادهای ویژه فروشگاه">
        <div class="hero-media"><img src="${slide.image}" alt="${safeText(slide.title)}" style="object-position:${slide.position}"></div>
        <div class="hero-copy-wrap">
          <div class="hero-copy">
            <span class="hero-eyebrow">${slide.eyebrow}</span>
            <h1>${slide.title}</h1>
            <p class="hero-subtitle">${slide.subtitle}</p>
            <div class="hero-price">شروع قیمت از <b>${money(product?.price || 0)}</b></div>
            <a class="dark-button hero-cta" href="#product/${slide.slug}">مشاهده و خرید</a>
          </div>
        </div>
        <div class="hero-dots">${slides.map((item, index) => `<button class="hero-dot ${index === state.slide ? 'active' : ''}" data-slide="${index}" aria-label="رفتن به اسلاید ${index + 1}"></button>`).join('')}</div>
      </section>`;
  }

  function renderShortcuts() {
    const products = state.products.filter(product => product.kind !== 'accessory');
    return `
      <div class="shortcut-zone"><div class="site-wrap shortcut-strip">
        ${products.map(product => `
          <a class="shortcut-item" href="#product/${product.slug}">
            <div class="shortcut-photo"><img src="${imagePath(product.slug)}" alt="${safeText(product.name)}" loading="lazy"></div>
            <span>${safeText(product.name)}</span>
          </a>`).join('')}
      </div></div>`;
  }

  function renderFresh() {
    const fresh = [
      ...state.products.filter(product => product.isNew),
      ...state.products.filter(product => !product.isNew && product.featured)
    ].slice(0, 6);
    return `
      <section class="site-wrap section">
        <div class="section-heading">
          <h2>تازه‌ها و پرطرفدارها</h2>
          <a class="text-link" href="#products">همه محصولات <span aria-hidden="true">←</span></a>
        </div>
        <div class="fresh-grid">
          ${fresh.map(product => `
            <a class="fresh-card" href="#product/${product.slug}">
              <img src="${imagePath(product.slug)}" alt="${safeText(product.name)}" loading="lazy">
              ${product.badge ? `<span class="fresh-badge">${safeText(product.badge)}</span>` : ''}
              <div class="fresh-content">
                <small>${safeText(product.brand)} · ${safeText(product.tagline || '')}</small>
                <h3>${safeText(product.name)}</h3>
                <div class="fresh-meta"><span>از ${money(product.price)}</span><span class="fresh-buy">خرید</span></div>
              </div>
            </a>`).join('')}
        </div>
      </section>`;
  }

  function renderCompareBanner() {
    return `
      <section class="site-wrap compare-banner" id="compare-intro">
        <div class="compare-banner-copy">
          <span class="eyebrow">ابزار مقایسه arsham.ps</span>
          <h2>کدام کنسول برای شما مناسب‌تر است؟</h2>
          <p>تا ۳ کنسول را انتخاب کنید و مشخصات فنی، قدرت گرافیکی، حافظه، وزن و قیمت را کنار هم ببینید.</p>
          <a class="light-button" href="#compare">شروع مقایسه <span aria-hidden="true">⇄</span></a>
        </div>
        <div class="banner-products" aria-hidden="true">
          <img src="${assetPath('assets/banners/steam-deck.jpg')}" alt="">
          <img src="${assetPath('assets/banners/xbox-controller.jpg')}" alt="">
          <img src="${assetPath('assets/banners/ps5-console.jpg')}" alt="">
        </div>
      </section>`;
  }

  function renderWhy() {
    return `
      <section class="site-wrap section">
        <div class="section-heading"><h2>چرا از arsham.ps خرید کنیم؟</h2></div>
        <div class="why-grid">
          <div class="why-tile">
            <h3>اصالت کالا تضمین‌شده</h3>
            <svg class="why-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 52 13v15c0 14-8 24-20 31C20 52 12 42 12 28V13z"/><path d="m23 30 6 6 13-14"/></svg>
            <p>گارانتی معتبر روی همه کنسول‌ها</p>
          </div>
          <div class="why-tile">
            <h3>مهلت تست و بازگشت</h3>
            <div class="why-number">۷</div>
            <p>روز ضمانت بازگشت کالا</p>
          </div>
          <div class="why-tile">
            <h3>ارسال سراسری</h3>
            <div class="why-symbol">رایگان</div>
            <p>برای خرید بالای ۲۰ میلیون تومان</p>
          </div>
          <div class="why-tile why-image why-image-tall">
            <h3>لوازم جانبی اصل</h3>
            <img src="${assetPath('assets/products/why-accessories.jpg')}" alt="دسته بازی پلی‌استیشن ۵" loading="lazy">
          </div>
          <div class="why-tile">
            <h3>ارسال سریع و بیمه‌شده</h3>
            <svg class="why-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M5 18h35v29H5zM40 27h10l10 11v9H40z"/><circle cx="18" cy="50" r="5"/><circle cx="49" cy="50" r="5"/></svg>
            <p>تحویل در تهران ۲۴ ساعته</p>
          </div>
          <div class="why-tile">
            <h3>مشاوره رایگان خرید</h3>
            <div class="round-mark">A</div>
            <p>راهنمایی مستقیم از تیم arsham.ps</p>
          </div>
          <div class="why-tile why-image">
            <h3>تست فنی پیش از ارسال</h3>
            <img src="${assetPath('assets/products/why-test.jpg')}" alt="تست فنی کنسول پیش از ارسال" loading="lazy">
          </div>
        </div>
        <div class="service-strip">
          <div class="service-item"><span class="service-icon"><svg viewBox="0 0 24 24"><path d="m4 7 8-4 8 4v10l-8 4-8-4zM4 7l8 5 8-5M12 12v9"/></svg></span><span><b>بسته‌بندی ایمن</b><small>پلمب کارخانه و بسته‌بندی ضدضربه</small></span></div>
          <div class="service-item"><span class="service-icon"><svg viewBox="0 0 24 24"><path d="M4 5h16v13H9l-5 3zM8 9h8M8 13h5"/></svg></span><span><b>خدمات پس از فروش</b><small>پشتیبانی فنی و تعمیرات تخصصی</small></span></div>
          <div class="service-item"><span class="service-icon"><svg viewBox="0 0 24 24"><path d="M12 3 20 7v5c0 5-3 8-8 10-5-2-8-5-8-10V7zM8 12l3 3 5-6"/></svg></span><span><b>پرداخت امن</b><small>پرداخت آنلاین یا در محل</small></span></div>
          <div class="service-item"><span class="service-icon"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6"/></svg></span><span><b>مقایسه دقیق</b><small>انتخاب آگاهانه با جدول مشخصات</small></span></div>
        </div>
      </section>`;
  }

  function homePage() {
    return `${renderHero()}${renderShortcuts()}${renderFresh()}${renderCompareBanner()}${renderWhy()}${productSection('کنسول‌های خانگی', 'console')}${productSection('کنسول‌های دستی', 'handheld')}${productSection('لوازم جانبی', 'accessory')}`;
  }

  function productsPage() {
    const allowed = ['all', 'console', 'handheld', 'accessory'];
    const filter = allowed.includes(state.filter) ? state.filter : 'all';
    const filtered = state.products.filter(product =>
      (filter === 'all' || product.kind === filter) &&
      (!state.query || `${product.name} ${product.brand} ${product.tagline || ''}`.toLowerCase().includes(state.query.toLowerCase()))
    );
    const filters = [['all', 'همه محصولات'], ['console', 'کنسول‌های خانگی'], ['handheld', 'کنسول‌های دستی'], ['accessory', 'لوازم جانبی']];
    return `
      <div class="site-wrap page-head"><h1>همه محصولات</h1><p>محصول موردنظر خود را انتخاب کنید یا دسته‌بندی را محدود کنید.</p></div>
      <section class="site-wrap">
        <div class="filters">${filters.map(([key, title]) => `<button class="filter-button ${filter === key ? 'active' : ''}" data-filter="${key}">${title}</button>`).join('')}</div>
        ${state.query ? `<p class="page-head">نتایج جستجو برای «${safeText(state.query)}»</p>` : ''}
        <div class="product-grid">${filtered.map(productCard).join('') || '<div class="empty">محصولی با این مشخصات پیدا نشد.</div>'}</div>
      </section>`;
  }

  function productDetail(slug) {
    const product = bySlug(slug);
    if (!product) return '<div class="site-wrap empty">محصول موردنظر پیدا نشد.</div>';
    const labels = { cpu: 'پردازنده', gpu: 'پردازنده گرافیکی', ram: 'حافظه رم', storage: 'حافظه داخلی', output: 'خروجی تصویر', fps: 'نرخ فریم', display: 'نمایشگر', disc: 'درایو / رسانه', connectivity: 'اتصالات', battery: 'باتری', warranty: 'گارانتی' };
    const specs = Object.entries(product.specs || {});
    return `
      <div class="site-wrap detail-layout">
        <div class="detail-photo"><img src="${imagePath(product.slug)}" alt="${safeText(product.name)}"></div>
        <div class="detail-copy">
          <span class="product-brand">${safeText(product.brand)} · ${kindLabel[product.kind] || ''}</span>
          <h1>${safeText(product.name)}</h1>
          <p class="detail-description">${safeText(product.description || '')}</p>
          <div class="detail-price">${money(product.price)}</div>
          <button class="dark-button" data-add="${product.id}">افزودن به سبد خرید</button>
          ${product.kind !== 'accessory' ? ` <button class="filter-button" data-compare="${product.id}">افزودن به مقایسه ⇄</button>` : ''}
          <div class="specs"><h3>مشخصات فنی</h3>
            ${specs.map(([key, value]) => `<div class="spec-row"><span>${labels[key] || safeText(key)}</span><b>${safeText(value)}</b></div>`).join('')}
            <div class="spec-row"><span>موجودی</span><b>${fa(product.stock)} عدد</b></div>
          </div>
        </div>
      </div>`;
  }

  function cartPage() {
    const entries = Object.entries(state.cart).filter(([id, qty]) => Number(qty) > 0 && state.products.some(product => String(product.id) === id));
    if (!entries.length) return `<div class="site-wrap page-head"><h1>سبد خرید</h1></div><div class="site-wrap empty">سبد خرید شما خالی است.<p><a class="dark-button" href="#products">مشاهده محصولات</a></p></div>`;
    let total = 0;
    const rows = entries.map(([id, qty]) => {
      const product = state.products.find(item => String(item.id) === id);
      total += product.price * qty;
      return `<div class="cart-row">
        <img class="cart-thumb" src="${imagePath(product.slug)}" alt="${safeText(product.name)}">
        <div class="cart-grow"><b>${safeText(product.name)}</b><div class="product-tagline">${money(product.price)}</div></div>
        <div class="quantity"><button data-qty="${id}" data-delta="-1" aria-label="کم کردن تعداد">−</button><b>${fa(qty)}</b><button data-qty="${id}" data-delta="1" aria-label="زیاد کردن تعداد">+</button></div>
        <b>${money(product.price * qty)}</b><button class="compare-add" data-remove="${id}" aria-label="حذف از سبد">×</button>
      </div>`;
    }).join('');
    return `<div class="site-wrap page-head"><h1>سبد خرید</h1><p>محصولات انتخاب‌شده شما</p></div><div class="site-wrap">${rows}<div class="summary"><div class="summary-line"><span>جمع کل</span><b>${money(total)}</b></div><p class="product-tagline">هزینه ارسال پس از هماهنگی مشخص می‌شود.</p><button class="dark-button" id="checkout" style="width:100%">ثبت درخواست خرید</button></div></div>`;
  }

  function comparePage() {
    const products = state.compare.map(id => state.products.find(product => product.id === id)).filter(Boolean);
    if (!products.length) return `<div class="site-wrap page-head"><h1>مقایسه کنسول‌ها</h1></div><div class="site-wrap empty">هنوز محصولی برای مقایسه انتخاب نکرده‌اید.<p><a class="dark-button" href="#products">انتخاب محصول</a></p></div>`;
    const rows = [
      ['قیمت', product => money(product.price)], ['برند', product => product.brand], ['نوع', product => kindLabel[product.kind]],
      ['پردازنده', product => product.specs?.cpu || '—'], ['پردازنده گرافیکی', product => product.specs?.gpu || '—'],
      ['حافظه رم', product => product.specs?.ram || '—'], ['حافظه داخلی', product => product.specs?.storage || '—'],
      ['خروجی تصویر', product => product.specs?.output || '—'], ['وزن', product => product.weightG ? `${fa(product.weightG)} گرم` : '—'],
      ['سال عرضه', product => fa(product.releaseYear) || '—']
    ];
    return `<div class="site-wrap page-head"><h1>مقایسه کنسول‌ها</h1><p>مشخصات محصولات انتخابی را در کنار هم بررسی کنید.</p></div><div class="site-wrap" style="overflow-x:auto"><table class="compare-table"><tr><th>مشخصات</th>${products.map(product => `<th>${safeText(product.name)}<p><button class="filter-button" data-remove-compare="${product.id}">حذف از مقایسه ×</button></p></th>`).join('')}</tr>${rows.map(([label, getter]) => `<tr><th>${label}</th>${products.map(product => `<td>${safeText(getter(product))}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }

  function compareTray() {
    let tray = document.getElementById('compare-tray');
    if (!tray) {
      tray = document.createElement('div');
      tray.id = 'compare-tray';
      tray.className = 'compare-tray';
      tray.hidden = true;
      document.body.appendChild(tray);
    }
    const products = state.compare.map(id => state.products.find(product => product.id === id)).filter(Boolean);
    tray.hidden = products.length === 0 || location.hash === '#compare';
    tray.innerHTML = `
      <button class="dark-button tray-compare" data-go-compare>مقایسه (${fa(products.length)})</button>
      <button class="tray-clear" data-clear-compare>پاک کردن</button>
      <div class="tray-items">${products.map(product => `
        <div class="tray-chip"><button data-remove-compare="${product.id}" aria-label="حذف ${safeText(product.name)}">×</button>
          <span>${safeText(product.name)}</span><img src="${imagePath(product.slug)}" alt="">
        </div>`).join('')}</div>`;
  }

  function render() {
    const route = decodeURIComponent(location.hash.slice(1) || 'home');
    let html;
    if (route.startsWith('product/')) {
      html = productDetail(route.split('/')[1]);
    } else if (route === 'products' || route.startsWith('products?')) {
      const params = new URLSearchParams(route.split('?')[1] || '');
      state.filter = params.get('kind') || 'all';
      html = productsPage();
    } else if (route === 'cart') {
      html = cartPage();
    } else if (route === 'compare') {
      html = comparePage();
    } else {
      html = homePage();
    }
    document.getElementById('app').innerHTML = html;
    updateHeaderCounts();
    compareTray();
  }

  document.addEventListener('click', event => {
    const add = event.target.closest('[data-add]');
    if (add) { addToCart(add.dataset.add); return; }

    const compare = event.target.closest('[data-compare]');
    if (compare) { toggleCompare(compare.dataset.compare); return; }

    const removeCompareButton = event.target.closest('[data-remove-compare]');
    if (removeCompareButton) { removeCompare(removeCompareButton.dataset.removeCompare); return; }

    const slide = event.target.closest('[data-slide]');
    if (slide) { state.slide = Number(slide.dataset.slide); render(); return; }

    const filter = event.target.closest('[data-filter]');
    if (filter) {
      state.filter = filter.dataset.filter;
      location.hash = state.filter === 'all' ? '#products' : `#products?kind=${state.filter}`;
      render();
      return;
    }

    const qtyButton = event.target.closest('[data-qty]');
    if (qtyButton) {
      const id = qtyButton.dataset.qty;
      state.cart[id] = Math.max(0, (state.cart[id] || 0) + Number(qtyButton.dataset.delta));
      if (!state.cart[id]) delete state.cart[id];
      persist(); render(); return;
    }

    const remove = event.target.closest('[data-remove]');
    if (remove) { delete state.cart[remove.dataset.remove]; persist(); render(); return; }

    if (event.target.closest('[data-go-compare]')) { location.hash = '#compare'; return; }
    if (event.target.closest('[data-clear-compare]')) { state.compare = []; persist(); render(); return; }
    if (event.target.closest('#checkout')) { toast('برای تکمیل خرید با پشتیبانی فروشگاه هماهنگ کنید.'); return; }
  });

  document.getElementById('search-open').addEventListener('click', () => {
    const panel = document.getElementById('search-panel');
    panel.classList.toggle('show');
    if (panel.classList.contains('show')) document.getElementById('search-input').focus();
  });
  document.getElementById('search-submit').addEventListener('click', () => {
    state.query = document.getElementById('search-input').value.trim();
    state.filter = 'all';
    location.hash = '#products';
    render();
    document.getElementById('search-panel').classList.remove('show');
  });
  document.getElementById('search-input').addEventListener('keydown', event => {
    if (event.key === 'Enter') document.getElementById('search-submit').click();
  });
  document.getElementById('menu-open').addEventListener('click', () => {
    document.getElementById('mobile-nav').classList.toggle('open');
  });
  document.getElementById('mobile-nav').addEventListener('click', event => {
    if (event.target.closest('a')) document.getElementById('mobile-nav').classList.remove('open');
  });

  window.addEventListener('hashchange', () => { render(); window.scrollTo({ top: 0, behavior: 'instant' }); });

  fetch('assets/products.json')
    .then(response => {
      if (!response.ok) throw new Error(`products.json: ${response.status}`);
      return response.json();
    })
    .then(products => {
      if (!Array.isArray(products) || !products.length) throw new Error('Empty product catalog');
      state.products = products;
      render();
      setInterval(() => {
        if ((!location.hash || location.hash === '#home') && !document.hidden) {
          state.slide = (state.slide + 1) % slides.length;
          const currentRoute = location.hash;
          render();
          if (currentRoute) history.replaceState(null, '', currentRoute);
        }
      }, 6500);
    })
    .catch(error => {
      console.error(error);
      document.getElementById('app').innerHTML = '<div class="site-wrap empty">بارگذاری اطلاعات فروشگاه ناموفق بود. مطمئن شوید پوشه assets کنار فایل index.html قرار دارد.</div>';
    });
})();
