const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
const LIKES_KEY = 'promobot_portal_likes_v1';

const state = {
  deals: [],
  category: 'all',
  store: 'all',
  search: '',
  sort: 'heat',
  likes: new Set(JSON.parse(localStorage.getItem(LIKES_KEY) || '[]')),
};

const el = {
  portalSearch: document.getElementById('portalSearch'),
  sortSelect: document.getElementById('sortSelect'),
  featuredGrid: document.getElementById('featuredGrid'),
  offersGrid: document.getElementById('offersGrid'),
  resultsCount: document.getElementById('resultsCount'),
  statOffersCount: document.getElementById('statOffersCount'),
  bestPriceNav: document.getElementById('bestPriceNav'),
  infoModal: document.getElementById('infoModal'),
  modalTitle: document.getElementById('modalTitle'),
  modalBody: document.getElementById('modalBody'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  portalToast: document.getElementById('portalToast'),
};

const LEGAL_CONTENT = {
  sobre: {
    title: 'Sobre o PromoBot Ofertas',
    body: `<p>O <strong>PromoBot Ofertas</strong> é uma plataforma independente de curadoria e monitoramento de preços que reúne promoções reais das maiores lojas do Brasil, como Mercado Livre, KaBuM!, Amazon Brasil, Shopee e Magalu.</p>
           <p>Nosso sistema acompanha variações de preço, valida cupons ativos e envia alertas em tempo real para nossos canais no Telegram e WhatsApp.</p>`,
  },
  privacidade: {
    title: 'Política de Privacidade',
    body: `<p>Não coletamos nem vendemos dados pessoais sensíveis dos visitantes deste portal público. Preferências locais (como curtidas no termômetro de ofertas) ficam armazenadas apenas no seu próprio navegador.</p>
           <p>Ao clicar em uma oferta, você é redirecionado diretamente para o site oficial da loja parceira, sujeito à política de privacidade da respectiva loja.</p>`,
  },
  termos: {
    title: 'Termos de Uso',
    body: `<p>As ofertas publicadas têm caráter informativo. Preços, condições de parcelamento, frete e disponibilidade de estoque são definidos exclusivamente pelas lojas anunciantes e podem mudar a qualquer momento.</p>
           <p>Links direcionados às lojas parceiras utilizam códigos de identificação de afiliados oficiais para sustentar gratuitamente a operação da plataforma.</p>`,
  },
};

function showToast(msg) {
  el.portalToast.textContent = msg;
  el.portalToast.classList.add('show');
  setTimeout(() => el.portalToast.classList.remove('show'), 2400);
}

function formatBRL(val) {
  return Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function getStoreClass(store) {
  const s = (store || '').toLowerCase();
  if (s.includes('mercado')) return 'ml';
  if (s.includes('kabum')) return 'kbm';
  if (s.includes('amazon')) return 'amz';
  if (s.includes('shopee')) return 'shp';
  if (s.includes('magalu')) return 'mgl';
  return '';
}

function makeFallbackSvg(store) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180" viewBox="0 0 240 180">
    <rect width="240" height="180" fill="#f8fafc"/>
    <text x="120" y="92" font-size="48" text-anchor="middle">🏷️</text>
    <text x="120" y="130" font-family="Segoe UI, sans-serif" font-size="13" font-weight="bold" fill="#334155" text-anchor="middle">${store}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function renderCard(deal) {
  const isLiked = state.likes.has(deal.id);
  const heatScore = (deal.heat || 100) + (isLiked ? 1 : 0);
  const fallbackImg = makeFallbackSvg(deal.store);

  return `
    <article class="offer-card">
      <div class="offer-card-top">
        <span class="store-tag ${getStoreClass(deal.store)}">${deal.store}</span>
        <button type="button" class="heat-btn ${isLiked ? 'liked' : ''}" data-like-id="${deal.id}">
          🔥 ${heatScore}°
        </button>
      </div>

      <div class="offer-img-box">
        ${deal.discount > 0 ? `<span class="discount-tag">-${deal.discount}%</span>` : ''}
        <img src="${deal.imageUrl || fallbackImg}" alt="${deal.title}" loading="lazy" onerror="this.onerror=null;this.src='${fallbackImg}';" />
      </div>

      <span class="offer-cat">${deal.category}</span>
      <h3 class="offer-title" title="${deal.title}">${deal.title}</h3>

      <div class="offer-pricing">
        ${deal.oldPrice > deal.newPrice ? `<span class="offer-old">De ${formatBRL(deal.oldPrice)}</span>` : ''}
        <span class="offer-new">${formatBRL(deal.newPrice)}</span>
        <span class="offer-meta">${deal.installments || ''} • ${deal.shipping || 'Conferir frete'}</span>
      </div>

      ${deal.coupon ? `<button type="button" class="offer-coupon-btn" data-coupon="${deal.coupon}">🎟️ Cupom: ${deal.coupon}</button>` : ''}

      <a class="offer-cta" href="${deal.url}" target="_blank" rel="noopener noreferrer">
        Ir para a oferta ↗
      </a>
    </article>
  `;
}

function bindCardEvents(container) {
  container.querySelectorAll('.heat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.likeId;
      if (state.likes.has(id)) {
        state.likes.delete(id);
      } else {
        state.likes.add(id);
      }
      localStorage.setItem(LIKES_KEY, JSON.stringify(Array.from(state.likes)));
      renderPortal();
    });
  });

  container.querySelectorAll('.offer-coupon-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.coupon);
      showToast(`🎟️ Cupom ${btn.dataset.coupon} copiado!`);
    });
  });
}

function renderPortal() {
  el.statOffersCount.textContent = state.deals.length;

  // Featured top 3 deals by heat
  const featured = [...state.deals]
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.heat - a.heat)
    .slice(0, 3);
  el.featuredGrid.innerHTML = featured.map(renderCard).join('');
  bindCardEvents(el.featuredGrid);

  // Filtered offers
  const q = state.search.trim().toLowerCase();
  const filtered = state.deals
    .filter((d) => {
      const matchCat = state.category === 'all' || d.niche === state.category;
      const matchStore = state.store === 'all' || d.store === state.store;
      const matchSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.store.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q);
      return matchCat && matchStore && matchSearch;
    })
    .sort((a, b) => {
      if (state.sort === 'discount') return (b.discount || 0) - (a.discount || 0);
      if (state.sort === 'price') return (a.newPrice || 0) - (b.newPrice || 0);
      if (state.sort === 'recent') return new Date(b.createdAt) - new Date(a.createdAt);
      return (b.heat || 0) - (a.heat || 0);
    });

  el.resultsCount.textContent = `${filtered.length} oferta(s) encontrada(s)`;

  if (!filtered.length) {
    el.offersGrid.innerHTML = `<div class="empty-offers">Nenhuma promoção encontrada para este filtro. Tente selecionar "Todas" ou buscar outro termo.</div>`;
    return;
  }

  el.offersGrid.innerHTML = filtered.map(renderCard).join('');
  bindCardEvents(el.offersGrid);
}

async function loadDeals() {
  try {
    const res = await fetch(`${API_BASE}/api/portal/deals`).then((r) => r.json());
    if (res.ok && Array.isArray(res.deals)) {
      state.deals = res.deals;
      renderPortal();
      return;
    }
  } catch {}
  el.resultsCount.textContent = 'Não foi possível conectar ao servidor local.';
}

/* FILTER & UI EVENTS */
document.querySelectorAll('#categoryPills .filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#categoryPills .filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.category = btn.dataset.cat;
    renderPortal();
  });
});

document.querySelectorAll('#storePills .store-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#storePills .store-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.store = btn.dataset.store;
    renderPortal();
  });
});

el.portalSearch.addEventListener('input', () => {
  state.search = el.portalSearch.value;
  renderPortal();
});

el.sortSelect.addEventListener('change', () => {
  state.sort = el.sortSelect.value;
  renderPortal();
});

el.bestPriceNav.addEventListener('click', () => {
  state.sort = 'price';
  el.sortSelect.value = 'price';
  renderPortal();
});

document.querySelectorAll('.coupon-copy-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    navigator.clipboard.writeText(btn.dataset.coupon);
    showToast(`🎟️ Cupom ${btn.dataset.coupon} copiado!`);
  });
});

document.querySelectorAll('.footer-link-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = LEGAL_CONTENT[btn.dataset.modal];
    if (!item) return;
    el.modalTitle.textContent = item.title;
    el.modalBody.innerHTML = item.body;
    el.infoModal.classList.remove('hidden');
  });
});

el.closeModalBtn.addEventListener('click', () => el.infoModal.classList.add('hidden'));
el.infoModal.addEventListener('click', (e) => {
  if (e.target === el.infoModal) el.infoModal.classList.add('hidden');
});

loadDeals();
