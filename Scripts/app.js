// Tiện ích dùng chung cho toàn bộ website Đặc Sản 3 Miền
const CART_KEY = 'amthuc_vietnam_cart';

function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN').format(amount) + '₫';
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateHeaderCart();
}

function addToCart(productId, qty = 1) {
  const product = PRODUCTS.find(p => p.id === productId);
  if (!product) return;
  const cart = getCart();
  const existing = cart.find(item => item.id === productId);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ id: productId, qty });
  }
  saveCart(cart);
  showToast(`Đã thêm "${product.name}" vào giỏ hàng!`);
}

function updateHeaderCart() {
  const cart = getCart();
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => {
    const p = PRODUCTS.find(x => x.id === item.id);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);
  document.querySelectorAll('.cart-count').forEach(el => (el.textContent = totalQty));
  document.querySelectorAll('.cart-total-text').forEach(el => (el.textContent = formatVND(totalPrice)));
}

function showToast(msg) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2600);
}

function handleGlobalSearch(e) {
  e.preventDefault();
  const input = e.target.querySelector('input');
  const q = input ? input.value.trim() : '';
  window.location.href = `shop.html?q=${encodeURIComponent(q)}`;
}

function createProductCard(p) {
  const oldPriceHtml = p.originalPrice
    ? `<span class="price-old">${formatVND(p.originalPrice)}</span>`
    : '';
  const saleBadge = p.originalPrice ? `<span class="badge-sale">Giảm giá</span>` : '';
  return `
    <div class="product-card">
      <a href="product.html?id=${p.id}" class="product-img-wrap">
        <img src="${p.image}" alt="${p.name}" loading="lazy">
        <span class="badge-province">${p.province}</span>
        ${saleBadge}
      </a>
      <div class="product-body">
        <div class="product-region">${p.region} • ${p.unit}</div>
        <a href="product.html?id=${p.id}" class="product-title">${p.name}</a>
        <div class="product-rating">★ ${p.rating} <span>(Đã bán ${p.sold})</span></div>
        <div class="product-price-row">
          <span class="price">${formatVND(p.price)}</span>
          ${oldPriceHtml}
        </div>
        <button class="add-cart-btn" onclick="addToCart(${p.id}, 1)">+ Thêm vào giỏ</button>
      </div>
    </div>
  `;
}

// ==================== TRANG CHỦ ====================
function initHomePage() {
  const provinceGrid = document.getElementById('province-directory');
  const featuredGrid = document.getElementById('featured-products');
  if (!provinceGrid || !featuredGrid) return;

  function renderProvinces(regionFilter) {
    const map = {};
    PRODUCTS.forEach(p => {
      if (regionFilter === 'all' || p.regionSlug === regionFilter) {
        map[p.province] = (map[p.province] || 0) + 1;
      }
    });
    const provinces = Object.keys(map).sort((a, b) => a.localeCompare(b, 'vi'));
    provinceGrid.innerHTML = provinces
      .map(
        prov => `
        <a href="shop.html?province=${encodeURIComponent(prov)}" class="province-chip">
          ${prov} <span>${map[prov]} món</span>
        </a>`
      )
      .join('');
  }

  function renderFeatured(regionFilter) {
    let list = PRODUCTS.filter(p => p.featured);
    if (regionFilter !== 'all') {
      list = list.filter(p => p.regionSlug === regionFilter);
    }
    featuredGrid.innerHTML = list.slice(0, 8).map(createProductCard).join('');
  }

  document.querySelectorAll('[data-prov-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-prov-tab]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderProvinces(btn.dataset.provTab);
    });
  });

  document.querySelectorAll('[data-feat-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-feat-tab]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderFeatured(btn.dataset.featTab);
    });
  });

  renderProvinces('all');
  renderFeatured('all');
}

// ==================== TRANG CỬA HÀNG ====================
function initShopPage() {
  const grid = document.getElementById('shop-products');
  if (!grid) return;

  const params = new URLSearchParams(window.location.search);
  let state = {
    region: params.get('region') || 'all',
    province: params.get('province') || 'all',
    q: params.get('q') || '',
    maxPrice: 600000,
    sort: 'default',
    page: 1,
    perPage: 16
  };

  const searchInput = document.getElementById('shop-search-input');
  const sortSelect = document.getElementById('shop-sort');
  const priceRange = document.getElementById('price-range');
  const priceValue = document.getElementById('price-value');
  const regionList = document.getElementById('region-filter-list');
  const provinceList = document.getElementById('province-filter-list');
  const countEl = document.getElementById('shop-count');
  const paginationEl = document.getElementById('shop-pagination');

  if (searchInput) searchInput.value = state.q;

  function renderSidebar() {
    const regions = [
      { slug: 'all', name: 'Tất cả vùng miền' },
      { slug: 'mien-bac', name: 'Miền Bắc' },
      { slug: 'mien-trung', name: 'Miền Trung' },
      { slug: 'mien-nam', name: 'Miền Nam' }
    ];
    regionList.innerHTML = regions
      .map(r => {
        const cnt = r.slug === 'all' ? PRODUCTS.length : PRODUCTS.filter(p => p.regionSlug === r.slug).length;
        return `<li class="filter-item ${state.region === r.slug ? 'active' : ''}" onclick="setShopRegion('${r.slug}')">
          <span>${r.name}</span><span>${cnt}</span>
        </li>`;
      })
      .join('');

    const provMap = {};
    PRODUCTS.forEach(p => {
      if (state.region === 'all' || p.regionSlug === state.region) {
        provMap[p.province] = (provMap[p.province] || 0) + 1;
      }
    });
    const provinces = Object.keys(provMap).sort((a, b) => a.localeCompare(b, 'vi'));
    provinceList.innerHTML =
      `<li class="filter-item ${state.province === 'all' ? 'active' : ''}" onclick="setShopProvince('all')">
        <span>Tất cả tỉnh thành</span><span>${provinces.length}</span>
      </li>` +
      provinces
        .map(
          prov => `<li class="filter-item ${state.province === prov ? 'active' : ''}" onclick="setShopProvince('${prov}')">
            <span>${prov}</span><span>${provMap[prov]}</span>
          </li>`
        )
        .join('');
  }

  function renderProducts() {
    let filtered = PRODUCTS.filter(p => {
      if (state.region !== 'all' && p.regionSlug !== state.region) return false;
      if (state.province !== 'all' && p.province !== state.province) return false;
      if (p.price > state.maxPrice) return false;
      if (state.q) {
        const q = state.q.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !p.province.toLowerCase().includes(q) && !p.region.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

    if (state.sort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
    if (state.sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
    if (state.sort === 'sold') filtered.sort((a, b) => b.sold - a.sold);
    if (state.sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.perPage));
    if (state.page > totalPages) state.page = 1;
    const start = (state.page - 1) * state.perPage;
    const pageItems = filtered.slice(start, start + state.perPage);

    countEl.textContent = `Hiển thị ${pageItems.length} / ${total} đặc sản`;
    grid.innerHTML = pageItems.length
      ? pageItems.map(createProductCard).join('')
      : '<p style="grid-column: 1/-1; text-align:center; padding:40px;">Không tìm thấy đặc sản phù hợp.</p>';

    let pagHtml = '';
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - state.page) <= 2) {
        pagHtml += `<button class="page-btn ${i === state.page ? 'active' : ''}" onclick="setShopPage(${i})">${i}</button>`;
      }
    }
    paginationEl.innerHTML = pagHtml;
  }

  window.setShopRegion = slug => {
    state.region = slug;
    state.province = 'all';
    state.page = 1;
    renderSidebar();
    renderProducts();
  };
  window.setShopProvince = prov => {
    state.province = prov;
    state.page = 1;
    renderSidebar();
    renderProducts();
  };
  window.setShopPage = page => {
    state.page = page;
    renderProducts();
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  if (searchInput) {
    searchInput.addEventListener('input', e => {
      state.q = e.target.value.trim();
      state.page = 1;
      renderProducts();
    });
  }
  if (sortSelect) {
    sortSelect.addEventListener('change', e => {
      state.sort = e.target.value;
      renderProducts();
    });
  }
  if (priceRange) {
    priceRange.addEventListener('input', e => {
      state.maxPrice = Number(e.target.value);
      priceValue.textContent = formatVND(state.maxPrice);
      state.page = 1;
      renderProducts();
    });
  }

  renderSidebar();
  renderProducts();
}

// ==================== TRANG CHI TIẾT SẢN PHẨM ====================
function initProductPage() {
  const container = document.getElementById('product-detail-container');
  if (!container) return;
  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('id')) || 1;
  const p = PRODUCTS.find(x => x.id === id) || PRODUCTS[0];

  document.title = `${p.name} - Đặc Sản ${p.province}`;
  container.innerHTML = `
    <div class="detail-grid">
      <div>
        <img src="${p.image}" alt="${p.name}" class="detail-img">
      </div>
      <div>
        <div style="color: var(--primary); font-weight:600; margin-bottom:8px;">
          <a href="shop.html?region=${p.regionSlug}">${p.region}</a> /
          <a href="shop.html?province=${encodeURIComponent(p.province)}">${p.province}</a>
        </div>
        <h1 style="font-size:32px; color:var(--primary-dark); margin-bottom:10px;">${p.name}</h1>
        <div style="color:var(--gold); font-weight:600; margin-bottom:16px;">
          ★ ${p.rating} <span style="color:var(--text-muted); font-weight:400;">• Đã bán ${p.sold} • Đơn vị: ${p.unit}</span>
        </div>
        <div style="display:flex; align-items:baseline; gap:12px; margin-bottom:20px;">
          <span style="font-size:30px; font-weight:800; color:var(--accent);">${formatVND(p.price)}</span>
          ${p.originalPrice ? `<span class="price-old" style="font-size:18px;">${formatVND(p.originalPrice)}</span>` : ''}
        </div>
        <p style="color:var(--text-muted); margin-bottom:24px;">${p.description}</p>
        <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap;">
          <div class="qty-box">
            <button onclick="changeDetailQty(-1)">-</button>
            <input type="number" id="detail-qty" value="1" min="1">
            <button onclick="changeDetailQty(1)">+</button>
          </div>
          <button class="btn btn-primary" onclick="addToCart(${p.id}, Number(document.getElementById('detail-qty').value) || 1)">
            Thêm vào giỏ hàng
          </button>
        </div>
      </div>
    </div>
  `;

  window.changeDetailQty = delta => {
    const inp = document.getElementById('detail-qty');
    inp.value = Math.max(1, (Number(inp.value) || 1) + delta);
  };

  const relatedEl = document.getElementById('related-products');
  if (relatedEl) {
    const related = PRODUCTS.filter(x => x.province === p.province && x.id !== p.id).slice(0, 4);
    relatedEl.innerHTML = related.map(createProductCard).join('');
  }
}

// ==================== TRANG GIỎ HÀNG ====================
function initCartPage() {
  const tbody = document.getElementById('cart-tbody');
  if (!tbody) return;

  function renderCart() {
    const cart = getCart();
    if (!cart.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:36px;">Giỏ hàng đang trống. <a href="shop.html" style="color:var(--primary); font-weight:700;">Khám phá đặc sản ngay!</a></td></tr>`;
      document.getElementById('cart-subtotal').textContent = '0₫';
      document.getElementById('cart-shipping').textContent = '0₫';
      document.getElementById('cart-total').textContent = '0₫';
      return;
    }

    let subtotal = 0;
    tbody.innerHTML = cart
      .map(item => {
        const p = PRODUCTS.find(x => x.id === item.id);
        if (!p) return '';
        const line = p.price * item.qty;
        subtotal += line;
        return `
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:12px;">
                <img src="${p.image}" alt="${p.name}" style="width:64px; height:48px; object-fit:cover; border-radius:8px;">
                <div>
                  <a href="product.html?id=${p.id}" style="font-weight:700;">${p.name}</a>
                  <div style="font-size:12px; color:var(--text-muted);">${p.province} (${p.region})</div>
                </div>
              </div>
            </td>
            <td>${formatVND(p.price)}</td>
            <td>
              <div class="qty-box">
                <button onclick="updateCartQty(${p.id}, -1)">-</button>
                <input type="text" value="${item.qty}" readonly>
                <button onclick="updateCartQty(${p.id}, 1)">+</button>
              </div>
            </td>
            <td style="font-weight:700; color:var(--accent);">${formatVND(line)}</td>
            <td><button onclick="removeCartItem(${p.id})" style="border:none; background:none; color:var(--accent); cursor:pointer; font-weight:700;">Xóa</button></td>
          </tr>
        `;
      })
      .join('');

    const shipping = subtotal >= 500000 ? 0 : 30000;
    document.getElementById('cart-subtotal').textContent = formatVND(subtotal);
    document.getElementById('cart-shipping').textContent = shipping === 0 ? 'Miễn phí' : formatVND(shipping);
    document.getElementById('cart-total').textContent = formatVND(subtotal + shipping);
  }

  window.updateCartQty = (id, delta) => {
    const cart = getCart();
    const item = cart.find(x => x.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      saveCart(cart.filter(x => x.id !== id));
    } else {
      saveCart(cart);
    }
    renderCart();
  };

  window.removeCartItem = id => {
    saveCart(getCart().filter(x => x.id !== id));
    renderCart();
  };

  const checkoutForm = document.getElementById('checkout-form');
  if (checkoutForm) {
    checkoutForm.addEventListener('submit', e => {
      e.preventDefault();
      const cart = getCart();
      if (!cart.length) {
        showToast('Giỏ hàng đang trống!');
        return;
      }
      const inputs = checkoutForm.querySelectorAll('input');
      const customerName = inputs[0]?.value.trim() || 'Khách hàng';
      const phone = inputs[1]?.value.trim() || '';
      const address = inputs[2]?.value.trim() || '';
      const items = cart.map(item => {
        const p = PRODUCTS.find(x => x.id === item.id);
        return { name: p ? p.name : 'Sản phẩm', qty: item.qty, price: p ? p.price : 0 };
      });
      const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0);
      const total = subtotal + (subtotal >= 500000 ? 0 : 30000);
      const orders = JSON.parse(localStorage.getItem('huongvique_orders') || '[]');
      orders.unshift({
        id: 'DH' + Date.now().toString().slice(-6),
        customerName,
        phone,
        address,
        items,
        total,
        status: 'Chờ xác nhận',
        createdAt: new Date().toLocaleString('vi-VN')
      });
      localStorage.setItem('huongvique_orders', JSON.stringify(orders));

      localStorage.removeItem(CART_KEY);
      updateHeaderCart();
      renderCart();
      showToast('Đặt hàng thành công! Cảm ơn bạn đã ủng hộ đặc sản Việt Nam.');
      checkoutForm.reset();
    });
  }

  renderCart();
}

document.addEventListener('DOMContentLoaded', () => {
  updateHeaderCart();
  initHomePage();
  initShopPage();
  initProductPage();
  initCartPage();
});

// ==================== NGÔN NGỮ (VI / EN) ====================
const LANG_KEY = 'huongvique_lang';
const I18N = {
  vi: {
    topbar_ship: 'Giao hàng toàn quốc • Miễn phí vận chuyển đơn từ 500.000₫',
    nav_home: 'Trang chủ',
    nav_shop: 'Cửa hàng',
    nav_north: 'Miền Bắc',
    nav_central: 'Miền Trung',
    nav_south: 'Miền Nam',
    nav_contact: 'Liên hệ',
    cart_label: 'Giỏ hàng',
    login_btn: 'Đăng nhập',
    logout_btn: 'Đăng xuất',
    search_placeholder: 'Tìm món đặc sản, tỉnh thành (vd: Cốm làng Vòng, Chả mực, Bánh pía...)',
    search_btn: 'Tìm kiếm',
    hero_tag: 'TINH HOA ẨM THỰC VIỆT NAM',
    hero_title: 'Đặc sản 3 miền, chuẩn vị từng tỉnh thành',
    hero_desc: 'Khám phá hơn 350 món ngon trứ danh từ 34 tỉnh thành Bắc - Trung - Nam. Chọn ngay vùng miền hoặc tỉnh thành bạn yêu thích để đặt mua đặc sản chính gốc.',
    hero_btn_shop: 'Mua sắm ngay',
    hero_btn_map: 'Bản đồ ẩm thực',
    map_title: 'Bản Đồ Ẩm Thực Việt Nam Mô Phỏng',
    map_subtitle: 'Chọn một vùng miền trên bản đồ, sau đó chọn tỉnh thành để xem thực đơn đặc sản',
    featured_title: 'Đặc Sản Nổi Bật',
    featured_subtitle: 'Những món ngon được khách hàng yêu thích nhất trên cả nước',
    view_all_btn: 'Xem tất cả 352 đặc sản',
    prov_dir_title: 'Danh Sách Tỉnh Thành Theo Vùng Miền',
    prov_dir_sub: 'Nhấp vào từng tỉnh thành để xem trọn bộ đặc sản địa phương',
    tab_all_34: 'Tất cả (34)',
    tab_all: 'Tất cả',
    footer_links: 'Liên kết nhanh',
    footer_contact: 'Thông tin liên hệ',
    shop_region_filter: 'Chọn Vùng Miền',
    shop_prov_filter: 'Tỉnh / Thành Phố',
    shop_max_price: 'Mức Giá Tối Đa:',
    shop_sort_label: 'Sắp xếp:',
    shop_search_ph: 'Tìm nhanh tên món ăn hoặc tỉnh thành...',
    cart_title: 'Giỏ Hàng Của Bạn',
    cart_col_prod: 'Sản phẩm',
    cart_col_price: 'Đơn giá',
    cart_col_qty: 'Số lượng',
    cart_col_total: 'Thành tiền',
    cart_col_act: 'Thao tác',
    cart_checkout_title: 'Thông tin thanh toán',
    cart_subtotal_lbl: 'Tạm tính:',
    cart_ship_lbl: 'Phí vận chuyển:',
    cart_total_lbl: 'Tổng cộng:',
    cart_order_btn: 'Đặt Hàng Ngay',
    contact_title: 'Liên Hệ Với Hương Vị Quê',
    contact_info_title: 'Thông tin cửa hàng',
    contact_form_title: 'Gửi tin nhắn cho chúng tôi',
    contact_send_btn: 'Gửi Tin Nhắn',
    related_title: 'Đặc sản cùng tỉnh thành'
  },
  en: {
    topbar_ship: 'Nationwide delivery • Free shipping on orders from 500,000₫',
    nav_home: 'Home',
    nav_shop: 'Shop',
    nav_north: 'North',
    nav_central: 'Central',
    nav_south: 'South',
    nav_contact: 'Contact',
    cart_label: 'Cart',
    login_btn: 'Sign In',
    logout_btn: 'Sign Out',
    search_placeholder: 'Search Vietnamese specialties, provinces (e.g. Com Lang Vong, Cha Muc...)',
    search_btn: 'Search',
    hero_tag: 'ESSENCE OF VIETNAMESE CUISINE',
    hero_title: '3-Region Specialties, Authentic Local Flavors',
    hero_desc: 'Explore over 350 famous delicacies from 34 provinces across North, Central, and South Vietnam. Pick a region or province to order authentic specialties.',
    hero_btn_shop: 'Shop Now',
    hero_btn_map: 'Culinary Map',
    map_title: 'Interactive Vietnam Culinary Map',
    map_subtitle: 'Click a region or province on the map to view its specialty menu',
    featured_title: 'Featured Specialties',
    featured_subtitle: 'Most loved traditional dishes across Vietnam',
    view_all_btn: 'View all 352 specialties',
    prov_dir_title: 'Provinces & Cities by Region',
    prov_dir_sub: 'Click any province to view all local specialties',
    tab_all_34: 'All (34)',
    tab_all: 'All',
    footer_links: 'Quick Links',
    footer_contact: 'Contact Info',
    shop_region_filter: 'Select Region',
    shop_prov_filter: 'Province / City',
    shop_max_price: 'Max Price:',
    shop_sort_label: 'Sort by:',
    shop_search_ph: 'Quick search dish or province...',
    cart_title: 'Your Shopping Cart',
    cart_col_prod: 'Product',
    cart_col_price: 'Unit Price',
    cart_col_qty: 'Quantity',
    cart_col_total: 'Subtotal',
    cart_col_act: 'Action',
    cart_checkout_title: 'Checkout Information',
    cart_subtotal_lbl: 'Subtotal:',
    cart_ship_lbl: 'Shipping:',
    cart_total_lbl: 'Total:',
    cart_order_btn: 'Place Order Now',
    contact_title: 'Contact Hương Vị Quê',
    contact_info_title: 'Store Information',
    contact_form_title: 'Send us a message',
    contact_send_btn: 'Send Message',
    related_title: 'More from this province'
  }
};

function getLang() {
  return localStorage.getItem(LANG_KEY) || 'vi';
}

function setLang(lang) {
  localStorage.setItem(LANG_KEY, lang);
  applyLanguage();
  renderAuthHeader();
}

function applyLanguage() {
  const lang = getLang();
  const dict = I18N[lang] || I18N.vi;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.placeholder = dict[key];
  });
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
}

// ==================== TÀI KHOẢN (ADMIN & KHÁCH HÀNG) ====================
const USERS_KEY = 'huongvique_users';
const SESSION_KEY = 'huongvique_session';

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
  } catch {
    return [];
  }
}

function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

function renderAuthHeader() {
  const slot = document.getElementById('auth-slot');
  if (!slot) return;
  const user = getSession();
  const lang = getLang();
  if (user) {
    const roleLabel = user.role === 'admin' ? 'Admin' : (lang === 'en' ? 'Customer' : 'Khách');
    const adminBtn = user.role === 'admin'
      ? `<button onclick="openAdminOrdersModal()" style="border:none;background:var(--primary);color:#fff;padding:3px 9px;border-radius:999px;cursor:pointer;font-weight:700;font-size:11px;">Quản lý đơn</button>`
      : '';
    slot.innerHTML = `
      <div class="user-badge">
        <span>${user.name}</span>
        <span class="role-tag">${roleLabel}</span>
        ${adminBtn}
        <button onclick="logoutUser()" style="border:none;background:none;color:var(--accent);cursor:pointer;font-weight:700;font-size:12px;">${I18N[lang].logout_btn}</button>
      </div>
    `;
  } else {
    slot.innerHTML = `<button class="auth-btn" onclick="openAuthModal()" data-i18n="login_btn">${I18N[lang].login_btn}</button>`;
  }
}

function openAuthModal() {
  let modal = document.getElementById('auth-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'auth-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box">
        <button class="modal-close" onclick="closeAuthModal()">&times;</button>
        <h3 style="color:var(--primary-dark); margin-bottom:14px;">Tài Khoản Hương Vị Quê</h3>
        <div class="modal-tabs">
          <button class="modal-tab active" id="tab-login" onclick="switchAuthTab('login')">Đăng nhập</button>
          <button class="modal-tab" id="tab-register" onclick="switchAuthTab('register')">Đăng ký khách hàng</button>
        </div>
        <form id="login-form" onsubmit="handleLogin(event)">
          <div class="admin-hint">
            <strong>Tài khoản Admin:</strong> <code>admin</code> / <code>admin123</code>
          </div>
          <div class="form-group">
            <label>Tên đăng nhập hoặc Email</label>
            <input type="text" id="login-username" required placeholder="admin hoặc email khách hàng">
          </div>
          <div class="form-group">
            <label>Mật khẩu</label>
            <input type="password" id="login-password" required placeholder="Nhập mật khẩu">
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Đăng nhập</button>
        </form>
        <form id="register-form" onsubmit="handleRegister(event)" style="display:none;">
          <div class="form-group">
            <label>Họ và tên</label>
            <input type="text" id="reg-name" required placeholder="Nguyễn Văn A">
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="reg-email" required placeholder="email@example.com">
          </div>
          <div class="form-group">
            <label>Mật khẩu</label>
            <input type="password" id="reg-password" required minlength="4" placeholder="Tối thiểu 4 ký tự">
          </div>
          <button type="submit" class="btn btn-accent" style="width:100%;">Tạo tài khoản</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
  }
  modal.classList.add('open');
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.remove('open');
}

function switchAuthTab(tab) {
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
  document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
}

function handleLogin(e) {
  e.preventDefault();
  const u = document.getElementById('login-username').value.trim();
  const p = document.getElementById('login-password').value;
  if ((u === 'admin' || u === 'admin@huongvique.vn') && p === 'admin123') {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ name: 'Quản trị viên', email: 'admin@huongvique.vn', role: 'admin' }));
    closeAuthModal();
    renderAuthHeader();
    showToast('Đăng nhập tài khoản Admin thành công!');
    return;
  }
  const users = getUsers();
  const found = users.find(x => x.email === u && x.password === p);
  if (!found) {
    showToast('Sai tài khoản hoặc mật khẩu!');
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify({ name: found.name, email: found.email, role: 'customer' }));
  closeAuthModal();
  renderAuthHeader();
  showToast(`Chào mừng ${found.name} quay trở lại!`);
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const users = getUsers();
  if (users.some(x => x.email === email)) {
    showToast('Email này đã được đăng ký!');
    return;
  }
  users.push({ name, email, password, role: 'customer' });
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  localStorage.setItem(SESSION_KEY, JSON.stringify({ name, email, role: 'customer' }));
  closeAuthModal();
  renderAuthHeader();
  showToast('Đăng ký tài khoản thành công!');
}

function logoutUser() {
  localStorage.removeItem(SESSION_KEY);
  renderAuthHeader();
  showToast('Đã đăng xuất!');
}

// ==================== BẢN ĐỒ MÔ PHỎNG VIỆT NAM (34 TỈNH THÀNH) ====================
function initVietnamMap() {
  const mapMenuGrid = document.getElementById('map-menu-grid');
  const mapTitle = document.getElementById('map-selected-title');
  if (!mapMenuGrid || !mapTitle) return;

  window.selectMapProvince = function (province) {
    document.querySelectorAll('.prov-shape').forEach(el => {
      el.classList.toggle('active', el.dataset.province === province);
    });
    const items = PRODUCTS.filter(p => p.province === province);
    mapTitle.innerHTML = `Thực đơn đặc sản <strong>${province}</strong> (${items.length} món) — <a href="shop.html?province=${encodeURIComponent(province)}" style="color:var(--accent); text-decoration:underline;">Xem tất cả</a>`;
    mapMenuGrid.innerHTML = items
      .slice(0, 6)
      .map(
        p => `
        <div class="mini-dish-card">
          <a href="product.html?id=${p.id}"><img src="${p.image}" alt="${p.name}" loading="lazy"></a>
          <div class="mini-dish-body">
            <a href="product.html?id=${p.id}" class="mini-dish-title">${p.name}</a>
            <div class="mini-dish-price">${formatVND(p.price)}</div>
            <button class="add-cart-btn" style="padding:6px; font-size:12px;" onclick="addToCart(${p.id}, 1)">+ Thêm</button>
          </div>
        </div>`
      )
      .join('');
  };

  selectMapProvince('Hà Nội');
}

document.addEventListener('DOMContentLoaded', () => {
  applyLanguage();
  renderAuthHeader();
  initVietnamMap();
});

// ==================== QUẢN LÝ ĐƠN HÀNG (ADMIN) ====================
function openAdminOrdersModal() {
  let modal = document.getElementById('admin-orders-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'admin-orders-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box" style="max-width:760px; max-height:85vh; overflow-y:auto;">
        <button class="modal-close" onclick="closeAdminOrdersModal()">&times;</button>
        <h3 style="color:var(--primary-dark); margin-bottom:14px;">Quản Lý Đơn Hàng (Admin)</h3>
        <div id="admin-orders-list"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }
  renderAdminOrders();
  modal.classList.add('open');
}

function closeAdminOrdersModal() {
  const modal = document.getElementById('admin-orders-modal');
  if (modal) modal.classList.remove('open');
}

function renderAdminOrders() {
  const listEl = document.getElementById('admin-orders-list');
  if (!listEl) return;
  const orders = JSON.parse(localStorage.getItem('huongvique_orders') || '[]');
  if (!orders.length) {
    listEl.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:24px;">Chưa có đơn hàng nào.</p>';
    return;
  }
  listEl.innerHTML = orders
    .map(
      (o, idx) => `
      <div style="border:1px solid var(--border); border-radius:10px; padding:14px; margin-bottom:12px; background:var(--bg);">
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <strong>#${o.id} • ${o.customerName} (${o.phone})</strong>
          <span style="font-size:12px; color:var(--text-muted);">${o.createdAt}</span>
        </div>
        <div style="font-size:13px; color:var(--text-muted); margin-bottom:6px;">Địa chỉ: ${o.address}</div>
        <div style="font-size:13px; margin-bottom:10px;">
          Món: ${o.items.map(i => `${i.name} (x${i.qty})`).join(', ')}
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <strong style="color:var(--accent);">Tổng: ${formatVND(o.total)}</strong>
          <div style="display:flex; gap:8px; align-items:center;">
            <select onchange="updateOrderStatus(${idx}, this.value)" style="padding:5px 10px; border-radius:6px; border:1px solid var(--border); font-family:inherit; font-size:13px;">
              <option value="Chờ xác nhận" ${o.status === 'Chờ xác nhận' ? 'selected' : ''}>Chờ xác nhận</option>
              <option value="Đang giao" ${o.status === 'Đang giao' ? 'selected' : ''}>Đang giao</option>
              <option value="Hoàn thành" ${o.status === 'Hoàn thành' ? 'selected' : ''}>Hoàn thành</option>
              <option value="Đã hủy" ${o.status === 'Đã hủy' ? 'selected' : ''}>Đã hủy</option>
            </select>
            <button onclick="deleteOrder(${idx})" style="border:none; background:var(--accent); color:#fff; padding:5px 10px; border-radius:6px; cursor:pointer; font-size:12px;">Xóa</button>
          </div>
        </div>
      </div>`
    )
    .join('');
}

window.updateOrderStatus = function (idx, status) {
  const orders = JSON.parse(localStorage.getItem('huongvique_orders') || '[]');
  if (orders[idx]) {
    orders[idx].status = status;
    localStorage.setItem('huongvique_orders', JSON.stringify(orders));
    showToast(`Đã cập nhật trạng thái đơn #${orders[idx].id}: ${status}`);
  }
};

window.deleteOrder = function (idx) {
  const orders = JSON.parse(localStorage.getItem('huongvique_orders') || '[]');
  orders.splice(idx, 1);
  localStorage.setItem('huongvique_orders', JSON.stringify(orders));
  renderAdminOrders();
  showToast('Đã xóa đơn hàng!');
};
