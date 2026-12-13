const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
const LIKES_KEY = 'promobot_portal_likes_v1';

function makeShowcaseThumb(emoji, store) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <rect width="320" height="240" fill="#f8fafc"/>
    <circle cx="160" cy="105" r="56" fill="#0d1016" fill-opacity="0.06"/>
    <text x="160" y="124" font-size="68" text-anchor="middle">${emoji}</text>
    <text x="160" y="198" font-family="Segoe UI, sans-serif" font-size="14" font-weight="700" fill="#334155" text-anchor="middle">${store}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const FALLBACK_SHOWCASE_DEALS = [
  {
    id: 'ml-show-1',
    store: 'Mercado Livre',
    niche: 'tech',
    category: 'Monitores',
    title: 'Monitor Gamer LG UltraGear 24" IPS Full HD 180Hz 1ms',
    oldPrice: 1299.0,
    newPrice: 849.9,
    discount: 35,
    installments: 'em até 12x sem juros',
    coupon: 'ULTRATECH10',
    shipping: 'Frete Grátis Full',
    url: 'https://www.mercadolivre.com.br/ofertas?matt_word=dm20260513191447&matt_tool=60767091',
    imageUrl: makeShowcaseThumb('🖥️', 'Mercado Livre'),
    heat: 318,
    createdAt: new Date(Date.now() - 12 * 60000).toISOString(),
    featured: true,
  },
  {
    id: 'ml-show-2',
    store: 'Mercado Livre',
    niche: 'casa',
    category: 'Eletroportáteis',
    title: 'Fritadeira Sem Óleo Air Fryer Mondial 4L Inox AFN-40-BI',
    oldPrice: 459.0,
    newPrice: 269.0,
    discount: 41,
    installments: 'em até 10x sem juros',
    coupon: 'CASA20',
    shipping: 'Chega amanhã Full',
    url: 'https://www.mercadolivre.com.br/ofertas?matt_word=dm20260513191447&matt_tool=60767091',
    imageUrl: makeShowcaseThumb('🍟', 'Mercado Livre'),
    heat: 284,
    createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
    featured: true,
  },
  {
    id: 'amz-show-1',
    store: 'Amazon BR',
    niche: 'casa',
    category: 'Smart Home',
    title: 'Echo Dot 5ª Geração com Alexa e Som Envolvente — Preto',
    oldPrice: 429.0,
    newPrice: 279.0,
    discount: 35,
    installments: 'em até 10x sem juros',
    coupon: null,
    shipping: 'Frete Grátis Prime',
    url: 'https://www.amazon.com.br/dp/B09B8V1LZ3?tag=ofertaspro-20',
    imageUrl: makeShowcaseThumb('🔊', 'Amazon BR'),
    heat: 265,
    createdAt: new Date(Date.now() - 18 * 60000).toISOString(),
    featured: true,
  },
  {
    id: 'kbm-show-1',
    store: 'KaBuM!',
    niche: 'tech',
    category: 'Hardware & Tech',
    title: 'SSD Kingston NV2 1TB M.2 NVMe PCIe 4.0 Leitura 3500MB/s',
    oldPrice: 499.9,
    newPrice: 369.99,
    discount: 26,
    installments: 'no PIX',
    coupon: null,
    shipping: 'Envio imediato',
    url: 'https://www.kabum.com.br/produto/380745/ssd-kingston-nv2-1tb',
    imageUrl: makeShowcaseThumb('💾', 'KaBuM!'),
    heat: 250,
    createdAt: new Date(Date.now() - 30 * 60000).toISOString(),
    featured: false,
  },
  {
    id: 'shp-show-1',
    store: 'Shopee',
    niche: 'tech',
    category: 'Áudio & Fones',
    title: 'Fone Bluetooth TWS Baseus Bowie WM02 Cancelamento Ruído',
    oldPrice: 189.9,
    newPrice: 94.5,
    discount: 50,
    installments: 'em até 6x sem juros',
    coupon: 'BASEUS15',
    shipping: 'Cupom de Frete Grátis',
    url: 'https://shopee.com.br/search?keyword=baseus+wm02',
    imageUrl: makeShowcaseThumb('🎧', 'Shopee'),
    heat: 241,
    createdAt: new Date(Date.now() - 35 * 60000).toISOString(),
    featured: false,
  },
  {
    id: 'mgl-show-1',
    store: 'Magalu',
    niche: 'games',
    category: 'Consoles',
    title: 'Console PlayStation 5 Slim Edição Digital 1TB + 2 Jogos',
    oldPrice: 3799.0,
    newPrice: 2999.0,
    discount: 21,
    installments: 'no PIX ou 10x sem juros',
    coupon: 'PLAY200',
    shipping: 'Retira na loja grátis',
    url: 'https://www.magazineluiza.com.br/busca/playstation+5+slim/',
    imageUrl: makeShowcaseThumb('🎮', 'Magalu'),
    heat: 214,
    createdAt: new Date(Date.now() - 50 * 60000).toISOString(),
    featured: false,
  },
  {
    id: 'ml-show-3',
    store: 'Mercado Livre',
    niche: 'moda',
    category: 'Tênis & Calçados',
    title: 'Tênis Olympikus Corre 3 Masculino/Feminino Corrida',
    oldPrice: 549.9,
    newPrice: 379.9,
    discount: 31,
    installments: 'em até 10x sem juros',
    coupon: 'RUN50',
    shipping: 'Frete Grátis Full',
    url: 'https://www.mercadolivre.com.br/ofertas?matt_word=dm20260513191447&matt_tool=60767091',
    imageUrl: makeShowcaseThumb('👟', 'Mercado Livre'),
    heat: 196,
    createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
    featured: false,
  },
  {
    id: 'amz-show-2',
    store: 'Amazon BR',
    niche: 'esporte',
    category: 'Suplementos',
    title: 'Creatina Monohidratada 300g 100% Pura',
    oldPrice: 119.9,
    newPrice: 69.9,
    discount: 42,
    installments: 'à vista ou 2x sem juros',
    coupon: null,
    shipping: 'Frete Grátis Prime',
    url: 'https://www.amazon.com.br/gp/bestsellers?tag=ofertaspro-20',
    imageUrl: makeShowcaseThumb('💪', 'Amazon BR'),
    heat: 172,
    createdAt: new Date(Date.now() - 60 * 60000).toISOString(),
    featured: false,
  },
  {
    id: 'ml-show-4',
    store: 'Mercado Livre',
    niche: 'mercado',
    category: 'Café & Bebidas',
    title: 'Kit 50 Cápsulas Café Espresso Compatível Nespresso',
    oldPrice: 124.5,
    newPrice: 79.9,
    discount: 36,
    installments: 'em até 3x sem juros',
    coupon: 'CAFE10',
    shipping: 'Frete Grátis Full',
    url: 'https://www.mercadolivre.com.br/ofertas?matt_word=dm20260513191447&matt_tool=60767091',
    imageUrl: makeShowcaseThumb('☕', 'Mercado Livre'),
    heat: 138,
    createdAt: new Date(Date.now() - 75 * 60000).toISOString(),
    featured: false,
  },
];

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
  if (s.includes('steam')) return 'stm';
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
    const r = await fetch(`${API_BASE}/api/portal/deals`);
    if (r.ok) {
      const res = await r.json();
      if (res.ok && Array.isArray(res.deals) && res.deals.length > 0) {
        state.deals = res.deals;
        renderPortal();
        return;
      }
    }
  } catch {}
  state.deals = FALLBACK_SHOWCASE_DEALS;
  renderPortal();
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
