const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';

function isStaticHost() {
  return window.location.hostname.endsWith('github.io');
}

const NICHE_CATEGORIES = {
  tech: ['Hardware & Tech', 'Periféricos', 'Monitores', 'Notebooks', 'Áudio & Fones', 'Smartphones'],
  games: ['Games & Consoles', 'Consoles', 'Controles & Acessórios'],
  casa: ['Casa & Cozinha', 'Smart Home', 'Eletroportáteis'],
  moda: ['Moda & Beleza', 'Tênis & Calçados', 'Roupas & Basics'],
  esporte: ['Esporte & Suplementos', 'Suplementos', 'Acessórios & Treino'],
  mercado: ['Mercado & Dia a Dia', 'Café & Bebidas', 'Pet Shop'],
};

const GROUP_LABELS = {
  telegram: 'Telegram • Grupo Conectado',
  whatsapp: 'WhatsApp • Evolution API',
  discord: 'Discord • Webhook',
};

const CTA_MAP = {
  urgente: '\n⚠️ Preço sujeito a alteração a qualquer momento!',
  grupo: '\n📲 Curtiu? Compartilhe no grupo com quem precisa!',
  none: '',
};

const TEMPLATE_KEYS = ['urgente', 'direto', 'detalhado', 'cupom', 'historico', 'minimal'];
const STORAGE_KEY = 'promobot_settings_v1';
const FILTER_PRESET_KEY = 'promobot_filters_v1';
const ADMIN_PASS_HASH = '464c44fd7c266465d8a003469d8d08aac8a1554bc0931dbb203cd07a7d97b075';
const AUTH_SESSION_KEY = 'promobot_admin_auth_v1';

const state = {
  rawDeals: [],
  deals: [],
  postedIds: new Set(),
  selectedDealId: null,
  postedMessagesCount: 0,
  blockedCount: 0,
  queue: [],
  shortUrlCache: new Map(),
  whatsappOnline: false,
  copyStyle: 'urgente',
};

const el = {
  adminLoginForm: document.getElementById('adminLoginForm'),
  adminPassInput: document.getElementById('adminPassInput'),
  adminAuthError: document.getElementById('adminAuthError'),
  adminLogoutBtn: document.getElementById('adminLogoutBtn'),
  addManualDealBtn: document.getElementById('addManualDealBtn'),
  scanBtn: document.getElementById('scanBtn'),
  mobileScanBtn: document.getElementById('mobileScanBtn'),
  autoModeToggle: document.getElementById('autoModeToggle'),
  tgStatusBtn: document.getElementById('tgStatusBtn'),
  waStatusBtn: document.getElementById('waStatusBtn'),
  waAlertBanner: document.getElementById('waAlertBanner'),
  waReconnectBtn: document.getElementById('waReconnectBtn'),
  keywordInput: document.getElementById('keywordInput'),
  blacklistInput: document.getElementById('blacklistInput'),
  nicheSelect: document.getElementById('nicheSelect'),
  categoriesList: document.getElementById('categoriesList'),
  catSelectedCount: document.getElementById('catSelectedCount'),
  selectAllCatsBtn: document.getElementById('selectAllCatsBtn'),
  clearCatsBtn: document.getElementById('clearCatsBtn'),
  minDiscount: document.getElementById('minDiscount'),
  minDiscountVal: document.getElementById('minDiscountVal'),
  dedupeCheck: document.getElementById('dedupeCheck'),
  resetCooldownBtn: document.getElementById('resetCooldownBtn'),
  useShortenerCheck: document.getElementById('useShortenerCheck'),
  queueInterval: document.getElementById('queueInterval'),
  dealsList: document.getElementById('dealsList'),
  dealsCount: document.getElementById('dealsCount'),
  scheduleAllBtn: document.getElementById('scheduleAllBtn'),
  bulkScheduleModal: document.getElementById('bulkScheduleModal'),
  closeBulkModalBtn: document.getElementById('closeBulkModalBtn'),
  cancelBulkModalBtn: document.getElementById('cancelBulkModalBtn'),
  confirmBulkScheduleBtn: document.getElementById('confirmBulkScheduleBtn'),
  bulkOfferSummary: document.getElementById('bulkOfferSummary'),
  bulkTemplateSelect: document.getElementById('bulkTemplateSelect'),
  bulkIntervalInput: document.getElementById('bulkIntervalInput'),
  bulkEtaPreview: document.getElementById('bulkEtaPreview'),
  productInspector: document.getElementById('productInspector'),
  sendPhotoCheck: document.getElementById('sendPhotoCheck'),
  channelPreview: document.getElementById('channelPreview'),
  ctaPreset: document.getElementById('ctaPreset'),
  postEditor: document.getElementById('postEditor'),
  convertedUrl: document.getElementById('convertedUrl'),
  scheduleTime: document.getElementById('scheduleTime'),
  publishBtn: document.getElementById('publishBtn'),
  scheduleBtn: document.getElementById('scheduleBtn'),
  discardBtn: document.getElementById('discardBtn'),
  copyPostBtn: document.getElementById('copyPostBtn'),
  scheduledQueue: document.getElementById('scheduledQueue'),
  queueCount: document.getElementById('queueCount'),
  runNextBtn: document.getElementById('runNextBtn'),
  groupFeed: document.getElementById('groupFeed'),
  postedCount: document.getElementById('postedCount'),
  phoneChat: document.getElementById('phoneChat'),
  mobileBadge: document.getElementById('mobileBadge'),
  trackedProductsList: document.getElementById('trackedProductsList'),
  shortLinksList: document.getElementById('shortLinksList'),
  kpiPosts: document.getElementById('kpiPosts'),
  kpiClicks: document.getElementById('kpiClicks'),
  kpiTracked: document.getElementById('kpiTracked'),
  kpiBlocked: document.getElementById('kpiBlocked'),
  systemLogs: document.getElementById('systemLogs'),
  clearLogsBtn: document.getElementById('clearLogsBtn'),
  envPreview: document.getElementById('envPreview'),
  copyEnvBtn: document.getElementById('copyEnvBtn'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  testApisBtn: document.getElementById('testApisBtn'),
  apiTestResult: document.getElementById('apiTestResult'),
  toast: document.getElementById('toast'),
};

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  setTimeout(() => el.toast.classList.remove('show'), 2500);
}

function formatBRL(value) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function toLocalDatetimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function addLog(message, type = 'info') {
  const time = new Date().toLocaleTimeString('pt-BR');
  const div = document.createElement('div');
  div.className = `log-entry ${type}`;
  div.textContent = `[${time}] ${message}`;
  el.systemLogs.prepend(div);
}

/* TABS */
document.querySelectorAll('.nav-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    if (tab.dataset.tab === 'metricas') {
      loadMetrics();
      renderEnvPreview();
    }
  });
});

/* REAL HEALTH & WHATSAPP/TELEGRAM CHECK */
async function checkHealth() {
  try {
    const r = await fetch(`${API_BASE}/api/health`);
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !ct.includes('application/json')) throw new Error('Backend indisponível');
    const res = await r.json();
    const waOnline = Boolean(res?.whatsapp?.online);
    const tgOnline = Boolean(res?.telegram?.online);

    state.whatsappOnline = waOnline;
    el.waStatusBtn.classList.toggle('offline', !waOnline);
    el.waStatusBtn.innerHTML = waOnline
      ? `<span class="dot"></span> WhatsApp Online`
      : `<span class="dot"></span> WhatsApp Desconectado`;
    el.waAlertBanner.classList.toggle('hidden', waOnline);

    el.tgStatusBtn.classList.toggle('offline', !tgOnline);
    el.tgStatusBtn.innerHTML = tgOnline
      ? `<span class="dot"></span> Telegram Online`
      : `<span class="dot"></span> Telegram Offline`;
  } catch {
    if (isStaticHost()) {
      el.waStatusBtn.classList.add('offline');
      el.waStatusBtn.innerHTML = `<span class="dot"></span> Modo Estático`;
      el.tgStatusBtn.classList.add('offline');
      el.tgStatusBtn.innerHTML = `<span class="dot"></span> Modo Estático`;
      return;
    }
    el.waStatusBtn.classList.add('offline');
    el.waStatusBtn.innerHTML = `<span class="dot"></span> Backend Offline`;
    el.tgStatusBtn.classList.add('offline');
    el.tgStatusBtn.innerHTML = `<span class="dot"></span> Telegram Offline`;
  }
}

el.tgStatusBtn.addEventListener('click', checkHealth);
el.waStatusBtn.addEventListener('click', checkHealth);
el.waReconnectBtn.addEventListener('click', () => {
  window.open('http://localhost:8080/manager', '_blank');
});

/* CATEGORIES */
function renderCategories() {
  const niche = el.nicheSelect.value;
  const cats = niche === 'all' ? Object.values(NICHE_CATEGORIES).flat() : NICHE_CATEGORIES[niche] || [];
  el.categoriesList.innerHTML = cats
    .map((cat) => `<label><input type="checkbox" value="${cat}" checked /><span>${cat}</span></label>`)
    .join('');
  el.categoriesList.querySelectorAll('input').forEach((cb) => cb.addEventListener('change', updateCatCounter));
  updateCatCounter();
}

function updateCatCounter() {
  const total = el.categoriesList.querySelectorAll('input').length;
  const checked = el.categoriesList.querySelectorAll('input:checked').length;
  el.catSelectedCount.textContent = `(${checked}/${total})`;
}

function getSelectedSources() {
  return Array.from(document.querySelectorAll('#sourcesList input:checked')).map((i) => i.value);
}

function getSelectedGroups() {
  return Array.from(document.querySelectorAll('#groupsList input:checked')).map((i) => i.value);
}

function buildAffiliateTarget(deal) {
  const amazonTag = document.getElementById('cfgAmazonTag').value.trim() || 'ofertaspro-20';
  const mlWord = document.getElementById('cfgMlAppId').value.trim() || 'dm20260513191447';
  const mlTool = document.getElementById('cfgMlTool').value.trim() || '60767091';
  const sep = deal.url.includes('?') ? '&' : '?';
  if (deal.store === 'Amazon BR') return `${deal.url}${sep}tag=${encodeURIComponent(amazonTag)}`;
  if (deal.store === 'Mercado Livre') return `${deal.url}${sep}matt_word=${encodeURIComponent(mlWord)}&matt_tool=${encodeURIComponent(mlTool)}`;
  return deal.url;
}

async function resolveFinalUrl(deal) {
  const targetUrl = buildAffiliateTarget(deal);
  const host = window.location.hostname;
  const isLocal = window.location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1';
  const isShopee = deal.store === 'Shopee' || targetUrl.includes('shopee.com.br');

  // Sempre usa o link curto oficial da Shopee e evita links localhost em grupos públicos
  if (isShopee || isLocal || !el.useShortenerCheck.checked) return targetUrl;
  if (state.shortUrlCache.has(deal.id)) return state.shortUrlCache.get(deal.id);

  try {
    const res = await fetch(`${API_BASE}/api/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: deal.id, targetUrl }),
    }).then((r) => r.json());
    if (res.shortUrl) {
      state.shortUrlCache.set(deal.id, res.shortUrl);
      return res.shortUrl;
    }
  } catch {}
  return targetUrl;
}

function buildSparklineSVG(hist) {
  const list = hist.length > 1 ? hist : [hist[0], hist[0]];
  const w = 220;
  const h = 38;
  const min = Math.min(...list);
  const max = Math.max(...list);
  const range = max - min || 1;
  const points = list
    .map((val, idx) => {
      const x = (idx / (list.length - 1)) * (w - 12) + 6;
      const y = h - 6 - ((val - min) / range) * (h - 12);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const last = points.split(' ').pop().split(',');
  return `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <polyline fill="none" stroke="#eab308" stroke-width="2" points="${points}" />
    <circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#10b981" />
  </svg>`;
}

function generatePostText(deal, style, channel, finalUrl) {
  const link = finalUrl || buildAffiliateTarget(deal);
  const b = (txt) => (channel === 'whatsapp' ? `*${txt}*` : `**${txt}**`);
  const strike = (txt) => (channel === 'discord' ? `~~${txt}~~` : `~${txt}~`);
  const couponLine = deal.coupon ? `\n🎟️ Cupom: ${b(deal.coupon)}` : '';
  const cta = CTA_MAP[el.ctaPreset.value] || '';
  const oldLine = deal.oldPrice > deal.newPrice ? `\n❌ De: ${strike(formatBRL(deal.oldPrice))}` : '';

  switch (style) {
    case 'urgente':
      return `🚨 ${b(`CORRE! ${deal.discount > 0 ? `${deal.discount}% OFF ` : ''}na ${deal.store}`)}\n\n📦 ${b(deal.title)}${oldLine}\n✅ Por apenas: ${b(formatBRL(deal.newPrice))} (${deal.installments})${couponLine}\n🚚 ${deal.shipping}\n\n👉 Compre aqui: ${link}${cta}`;
    case 'direto':
      return `⚡ ${b(deal.title)}\n💰 ${b(formatBRL(deal.newPrice))} (${deal.discount}% OFF | ${deal.store})${couponLine}\n🔗 ${link}`;
    case 'detalhado':
      return `🛍️ ${b(`Oferta Verificada — ${deal.store}`)}\n\n${b(deal.title)}\n• Categoria: ${deal.category}${oldLine ? `\n• Preço anterior: ${strike(formatBRL(deal.oldPrice))}` : ''}\n• Valor atual: ${b(formatBRL(deal.newPrice))} (${deal.installments})\n• Entrega: ${deal.shipping}${couponLine}\n\n🛒 Acesse:\n${link}${cta}`;
    case 'cupom':
      return `🎟️ ${b(deal.coupon ? `CUPOM ATIVO: ${deal.coupon}` : `OFERTA NA ${deal.store.toUpperCase()}`)}\n\n✨ ${b(deal.title)}\n💸 Sai por ${b(formatBRL(deal.newPrice))}\n\n🔗 Resgate agora: ${link}${cta}`;
    case 'historico':
      return `📉 ${b('ALERTA DE PREÇO!')}\n\n🏷️ ${b(deal.title)}\n💵 ${b(formatBRL(deal.newPrice))} (-${deal.discount}%)${couponLine}\n\n🚀 Garanta o seu: ${link}${cta}`;
    case 'minimal':
    default:
      return `${b(deal.title)}\n${formatBRL(deal.newPrice)} (${deal.store})${deal.coupon ? ` • Cupom: ${deal.coupon}` : ''}\n${link}`;
  }
}

/* REAL SCAN & FILTER */
async function triggerScan() {
  const sources = getSelectedSources();
  if (!sources.length) {
    showToast('⚠️ Selecione ao menos 1 site!');
    return;
  }

  el.scanBtn.disabled = true;
  el.scanBtn.textContent = '⏳ Buscando ofertas reais...';
  addLog(`Buscando ofertas reais em ${sources.join(', ')}...`);

  try {
    const kw = el.keywordInput.value.trim();
    const params = new URLSearchParams({
      keyword: kw,
      minDiscount: el.minDiscount.value,
      blacklist: el.blacklistInput.value.trim(),
      niche: el.nicheSelect.value,
      stores: sources.join(','),
      dedupe: String(el.dedupeCheck.checked),
      cooldownDays: '3',
      targetCount: '25',
    });
    const response = await fetch(`${API_BASE}/api/scan?${params.toString()}`);
    const ct = response.headers.get('content-type') || '';
    if (!response.ok || !ct.includes('application/json')) {
      if (isStaticHost()) {
        const msg = '⚠️ O GitHub Pages é apenas estático (sem servidor Node.js). Para buscar ofertas reais e postar, acesse o Painel Admin pelo link do Render ou em http://localhost:3000/admin.html.';
        el.dealsList.innerHTML = `<div class="empty-state"><div class="empty-icon">☁️</div><p>${msg}</p></div>`;
        addLog(msg, 'warn');
        showToast(msg);
        return;
      }
      throw new Error(`HTTP ${response.status}`);
    }
    const res = await response.json();
    if (!res.ok) throw new Error(res.error || 'Falha na busca');
    state.rawDeals = res.deals || [];
    applyFilters();
  } catch (err) {
    addLog(`Erro ao buscar ofertas: ${err.message}`, 'err');
    showToast('❌ Erro ao buscar ofertas no backend.');
  } finally {
    el.scanBtn.disabled = false;
    el.scanBtn.textContent = '🔍 Buscar Promoções';
  }
}

function applyFilters() {
  const niche = el.nicheSelect.value;
  const sources = new Set(getSelectedSources());
  const minDisc = Number(el.minDiscount.value);
  const dedupe = el.dedupeCheck.checked;
  const keyword = el.keywordInput.value.trim().toLowerCase();
  const blacklist = el.blacklistInput.value
    .split(',')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);

  let newBlocked = 0;

  const filtered = state.rawDeals
    .filter((d) => {
      const matchNiche = niche === 'all' || d.niche === niche;
      const matchStore = sources.has(d.store) || d.store === 'Outras Lojas';
      const matchKeyword = !keyword || d.title.toLowerCase().includes(keyword) || d.category.toLowerCase().includes(keyword);
      return matchNiche && matchStore && matchKeyword;
    })
    .map((d) => {
      const hitBadWord = blacklist.find((w) => d.title.toLowerCase().includes(w));
      let status = 'approved';
      let reason = '';

      if (hitBadWord) {
        status = 'rejected';
        reason = `Bloqueado: "${hitBadWord}"`;
        newBlocked += 1;
      } else if (dedupe && state.postedIds.has(d.id)) {
        status = 'rejected';
        reason = 'Já postado';
      } else if (d.discount < minDisc) {
        status = 'rejected';
        reason = `Desconto ${d.discount}% < ${minDisc}%`;
        newBlocked += 1;
      }

      return { ...d, status, reason };
    });

  state.blockedCount += newBlocked;
  state.deals = filtered;
  renderDeals();
  renderPhoneApproval();

  const approved = filtered.filter((d) => d.status === 'approved');
  el.scheduleAllBtn.disabled = approved.length === 0;
  addLog(`Filtro aplicado: ${filtered.length} ofertas reais, ${approved.length} aprovadas.`, approved.length ? 'ok' : 'warn');

  if (el.autoModeToggle.checked && approved.length > 0) {
    scheduleAllApproved();
  } else if (approved.length > 0) {
    selectDeal(approved[0].id);
  } else {
    clearBuilder();
  }
}

async function scheduleAllApproved(options = {}) {
  const approved = state.deals.filter((d) => d.status === 'approved');
  if (!approved.length) return;
  const intervalMins = Math.max(1, Number(options.intervalMins ?? el.queueInterval.value) || 30);
  const templateMode = options.templateMode || (document.getElementById('cfgRotateTemplates').checked ? 'auto' : state.copyStyle);

  for (let idx = 0; idx < approved.length; idx += 1) {
    const deal = approved[idx];
    const targetDate = new Date(Date.now() + (idx + 1) * intervalMins * 60000);
    const tpl = templateMode === 'auto' ? TEMPLATE_KEYS[idx % TEMPLATE_KEYS.length] : templateMode;
    const url = await resolveFinalUrl(deal);
    await scheduleDeal(deal, generatePostText(deal, tpl, el.channelPreview.value, url), targetDate);
  }
  el.scheduleAllBtn.disabled = true;
  const tplLabel = templateMode === 'auto' ? 'modelos variados' : `modelo "${templateMode}"`;
  showToast(`⏰ ${approved.length} oferta(s) agendadas a cada ${intervalMins} min (${tplLabel})!`);
}

function renderDeals() {
  el.dealsCount.textContent = `${state.deals.length} itens`;

  if (!state.deals.length) {
    el.dealsList.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>Nenhuma oferta encontrada. Tente baixar o desconto mínimo ou limpar a busca.</p></div>`;
    return;
  }

  el.dealsList.innerHTML = state.deals
    .map((deal) => {
      const isSelected = deal.id === state.selectedDealId;
      let statusBadge = `<span class="status-pill status-approved">Aprovada</span>`;
      if (deal.status === 'posted') statusBadge = `<span class="status-pill status-posted">Postada</span>`;
      if (deal.status === 'queued') statusBadge = `<span class="status-pill status-posted">Agendada</span>`;
      if (deal.status === 'rejected') statusBadge = `<span class="status-pill status-rejected">${deal.reason}</span>`;

      return `
        <div class="deal-card ${isSelected ? 'selected' : ''} ${deal.status === 'rejected' ? 'rejected' : ''}" data-id="${deal.id}">
          ${deal.imageUrl ? `<img class="deal-thumb" src="${deal.imageUrl}" alt="${deal.title}" />` : ''}
          <div class="deal-body">
            <div class="deal-top">
              <div class="deal-meta-tags">
                <span class="store-pill">${deal.store}</span>
                <span class="cat-pill">${deal.category}</span>
                ${deal.tracked ? `<span class="cat-pill" style="color:#facc15">⭐ Seguindo</span>` : ''}
              </div>
              ${statusBadge}
            </div>
            <div class="deal-title">${deal.title}</div>
            <div class="deal-prices">
              ${deal.oldPrice > deal.newPrice ? `<span class="old-price">${formatBRL(deal.oldPrice)}</span>` : ''}
              <span class="new-price">${formatBRL(deal.newPrice)}</span>
              ${deal.discount > 0 ? `<span class="discount-badge">-${deal.discount}%</span>` : ''}
            </div>
            ${deal.coupon ? `<div class="coupon-line">🎟️ Cupom: <strong>${deal.coupon}</strong></div>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  el.dealsList.querySelectorAll('.deal-card').forEach((card) => {
    card.addEventListener('click', () => {
      const deal = state.deals.find((d) => d.id === card.dataset.id);
      if (deal && deal.status !== 'rejected') selectDeal(deal.id);
    });
  });
}

function renderInspector(deal) {
  if (!deal) {
    el.productInspector.innerHTML = `<div class="inspector-empty">Selecione uma oferta aprovada para ver a foto, o histórico de preço e montar o post.</div>`;
    return;
  }
  const isLowest = deal.newPrice <= deal.min30;

  el.productInspector.innerHTML = `
    <div class="inspector-grid">
      ${deal.imageUrl ? `<img class="inspector-img" src="${deal.imageUrl}" alt="${deal.title}" />` : `<div class="inspector-img"></div>`}
      <div>
        <div class="inspector-head">
          <div class="inspector-title">${deal.title}</div>
          <button type="button" id="trackToggleBtn" class="btn-chip">${deal.tracked ? '⭐ Seguindo' : '☆ Acompanhar Preço'}</button>
        </div>
        <span class="history-badge ${isLowest ? 'best' : 'warn'}">
          ${isLowest ? '✅ Menor preço registrado!' : '⚠️ Já esteve mais barato no histórico'}
        </span>
        <div class="history-stats">
          <span>Mín: <strong>${formatBRL(deal.min30)}</strong></span>
          <span>Média: <strong>${formatBRL(deal.avg30)}</strong></span>
        </div>
        <div class="sparkline-wrap">
          <div class="sparkline-label"><span>Histórico real no banco SQLite</span><span>Atual: ${formatBRL(deal.newPrice)}</span></div>
          ${buildSparklineSVG(deal.priceHistory)}
        </div>
      </div>
    </div>
  `;

  document.getElementById('trackToggleBtn').addEventListener('click', async () => {
    deal.tracked = !deal.tracked;
    await fetch(`${API_BASE}/api/products/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: deal.id,
        store: deal.store,
        title: deal.title,
        url: deal.url,
        imageUrl: deal.imageUrl,
        category: deal.category,
        niche: deal.niche,
        price: deal.newPrice,
        oldPrice: deal.oldPrice,
        tracked: deal.tracked,
      }),
    });
    showToast(deal.tracked ? '⭐ Produto salvo no monitor de preço!' : 'Removido do monitor.');
    renderInspector(deal);
    renderDeals();
    loadMetrics();
  });
}

async function selectDeal(id) {
  state.selectedDealId = id;
  const deal = state.deals.find((d) => d.id === id);
  if (!deal) return;

  renderInspector(deal);
  const finalUrl = await resolveFinalUrl(deal);
  el.postEditor.value = generatePostText(deal, state.copyStyle, el.channelPreview.value, finalUrl);
  el.convertedUrl.textContent = finalUrl;

  if (!el.scheduleTime.value) {
    el.scheduleTime.value = toLocalDatetimeInput(new Date(Date.now() + Number(el.queueInterval.value) * 60000));
  }

  el.publishBtn.disabled = false;
  el.scheduleBtn.disabled = false;
  el.discardBtn.disabled = false;
  el.copyPostBtn.disabled = false;
  renderDeals();
}

function clearBuilder() {
  state.selectedDealId = null;
  renderInspector(null);
  el.postEditor.value = '';
  el.convertedUrl.textContent = '—';
  el.publishBtn.disabled = true;
  el.scheduleBtn.disabled = true;
  el.discardBtn.disabled = true;
  el.copyPostBtn.disabled = true;
}

/* REAL PUBLISH & QUEUE */
async function publishDeal(deal, customText = null, customGroups = null) {
  let groups = customGroups || getSelectedGroups();
  if (!groups.length) {
    addLog('Selecione ao menos 1 grupo de destino.', 'err');
    return;
  }

  const finalUrl = await resolveFinalUrl(deal);
  const message = customText || generatePostText(deal, state.copyStyle, groups[0], finalUrl);
  const imageUrl = el.sendPhotoCheck.checked ? deal.imageUrl : null;

  try {
    const res = await fetch(`${API_BASE}/api/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: deal.id, message, imageUrl, channels: groups }),
    }).then((r) => r.json());

    if (!res.ok) throw new Error(res.error || 'Erro ao enviar');

    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (state.postedMessagesCount === 0) el.groupFeed.innerHTML = '';

    groups.forEach((groupKey) => {
      const bubble = document.createElement('div');
      bubble.className = `chat-bubble ${groupKey}`;
      bubble.innerHTML = `<div class="chat-meta"><span>${GROUP_LABELS[groupKey]}</span><span>${time} ✓✓</span></div>${imageUrl ? `<img class="chat-photo" src="${imageUrl}" alt="Foto" />` : ''}<div class="chat-text"></div>`;
      bubble.querySelector('.chat-text').textContent = message;
      el.groupFeed.prepend(bubble);
      state.postedMessagesCount += 1;
    });

    state.postedIds.add(deal.id);
    deal.status = 'posted';
    el.postedCount.textContent = `${state.postedMessagesCount} enviados`;
    addLog(`Enviado com sucesso: "${deal.title}"`, 'ok');
    showToast('🚀 Post enviado de verdade!');
    renderDeals();
    renderPhoneApproval();
    loadMetrics();
  } catch (err) {
    addLog(`Erro no envio: ${err.message}`, 'err');
    showToast(`❌ ${err.message}`);
  }
}

async function scheduleDeal(deal, text, runAtDate) {
  const groups = getSelectedGroups();
  if (!groups.length) return;
  const imageUrl = el.sendPhotoCheck.checked ? deal.imageUrl : null;

  await fetch(`${API_BASE}/api/queue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productId: deal.id,
      message: text,
      imageUrl,
      channels: groups,
      runAt: runAtDate.toISOString(),
    }),
  });

  deal.status = 'queued';
  addLog(`Agendado "${deal.title}" para ${runAtDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`, 'ok');
  renderDeals();
  loadMetrics();
}

function renderQueueFromServer(queueRows) {
  state.queue = queueRows || [];
  el.queueCount.textContent = `${state.queue.length} agendados`;
  el.runNextBtn.disabled = !state.queue.length;

  if (!state.queue.length) {
    el.scheduledQueue.innerHTML = `<div class="empty-state compact">Nenhum post agendado na fila.</div>`;
    return;
  }

  el.scheduledQueue.innerHTML = state.queue
    .map((item) => {
      const timeStr = new Date(item.run_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const channels = JSON.parse(item.channels || '[]');
      return `
        <div class="queue-item" data-qid="${item.id}">
          <div class="queue-item-info">
            <div class="queue-item-title">${item.product_id}</div>
            <div class="queue-item-meta">⏰ ${timeStr} • ${channels.join(', ')}</div>
          </div>
          <div class="queue-item-actions">
            <button type="button" class="btn-chip send-now-btn">Enviar Agora</button>
            <button type="button" class="btn-chip cancel-q-btn">✕</button>
          </div>
        </div>
      `;
    })
    .join('');

  el.scheduledQueue.querySelectorAll('.send-now-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const qid = e.target.closest('.queue-item').dataset.qid;
      const res = await fetch(`${API_BASE}/api/queue/${qid}/run`, { method: 'POST' }).then((r) => r.json());
      showToast(res.ok ? '🚀 Post da fila enviado!' : `❌ ${res.error}`);
      loadMetrics();
    });
  });

  el.scheduledQueue.querySelectorAll('.cancel-q-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const qid = e.target.closest('.queue-item').dataset.qid;
      await fetch(`${API_BASE}/api/queue/${qid}`, { method: 'DELETE' });
      loadMetrics();
    });
  });
}

/* MOBILE APPROVAL */
function renderPhoneApproval() {
  const pending = state.deals.filter((d) => d.status === 'approved');
  el.mobileBadge.textContent = pending.length;

  if (!pending.length) {
    el.phoneChat.innerHTML = `<div class="empty-state">Nenhuma oferta pendente.<br/>Busque promoções para revisar aqui!</div>`;
    return;
  }

  el.phoneChat.innerHTML = pending
    .map((deal) => `
      <div class="phone-msg" data-id="${deal.id}">
        ${deal.imageUrl ? `<img src="${deal.imageUrl}" alt="${deal.title}" />` : ''}
        <div><strong>${deal.title}</strong></div>
        <div style="color:#9ca3af; margin:4px 0;">
          ${deal.store} • <strong style="color:#10b981">${formatBRL(deal.newPrice)}</strong> (-${deal.discount}%)
        </div>
        <div class="phone-msg-actions">
          <button type="button" class="btn btn-sm btn-success mob-approve">✅ Aprovar &amp; Postar</button>
          <button type="button" class="btn btn-sm btn-ghost mob-reject">❌ Descartar</button>
        </div>
      </div>
    `)
    .join('');

  el.phoneChat.querySelectorAll('.mob-approve').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const deal = state.deals.find((d) => d.id === e.target.closest('.phone-msg').dataset.id);
      if (deal) publishDeal(deal);
    });
  });

  el.phoneChat.querySelectorAll('.mob-reject').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const deal = state.deals.find((d) => d.id === e.target.closest('.phone-msg').dataset.id);
      if (deal) {
        deal.status = 'rejected';
        deal.reason = 'Descartada';
        renderDeals();
        renderPhoneApproval();
      }
    });
  });
}

/* METRICS FROM REAL SQLITE */
async function loadMetrics() {
  try {
    const data = await fetch(`${API_BASE}/api/metrics`).then((r) => r.json());
    const links = data.links || [];
    const tracked = data.tracked || [];
    const logs = data.logs || [];
    const queue = data.queue || [];

    const totalClicks = links.reduce((sum, l) => sum + (l.clicks || 0), 0);
    el.kpiPosts.textContent = data.sentCount || 0;
    el.kpiClicks.textContent = totalClicks;
    el.kpiTracked.textContent = tracked.length;
    el.kpiBlocked.textContent = state.blockedCount;

    renderQueueFromServer(queue);

    el.trackedProductsList.innerHTML = tracked.length
      ? tracked
          .map((p) => `
            <div class="tracked-row">
              <div>
                <strong>${p.title}</strong>
                <div class="muted-inline">${p.store} • Atual: ${formatBRL(p.last_price)} • Mín: ${formatBRL(p.stats?.min30 ?? p.last_price)}</div>
              </div>
              <a class="btn-chip" href="${p.url}" target="_blank" style="text-decoration:none">Ver</a>
            </div>
          `)
          .join('')
      : `<div class="empty-state compact">Nenhum produto acompanhado.</div>`;

    el.shortLinksList.innerHTML = links.length
      ? links
          .map((l) => `
            <div class="tracked-row">
              <div>
                <strong>${window.location.origin}/r/${l.slug}</strong>
                <div class="muted-inline">${l.title || l.target_url}</div>
              </div>
              <span class="counter" style="color:#facc15">👆 ${l.clicks} cliques</span>
            </div>
          `)
          .join('')
      : `<div class="empty-state compact">Nenhum link encurtado ainda.</div>`;

    el.systemLogs.innerHTML = logs
      .map((l) => `<div class="log-entry ${l.level}">[${new Date(l.created_at).toLocaleTimeString('pt-BR')}] ${l.message}</div>`)
      .join('');
  } catch {}
}

/* SETTINGS */
const CONFIG_FIELDS = [
  'cfgShortDomain', 'cfgAmazonTag', 'cfgAmazonKey', 'cfgMlAppId', 'cfgMlTool', 'cfgShopeeId', 'cfgShopeeSecret',
  'cfgTgToken', 'cfgTgChats', 'cfgAdminChat', 'cfgWaProvider', 'cfgWaUrl', 'cfgWaKey',
  'cfgDiscordWebhook', 'cfgAiProvider', 'cfgAiKey', 'cfgAiPrompt',
  'cfgWindowStart', 'cfgWindowEnd', 'cfgMaxDaily',
];
const CHECKBOX_FIELDS = ['cfgPreCheck', 'cfgRotateTemplates', 'cfgHumanDelay', 'cfgWaAlert'];

function saveSettings() {
  const data = {};
  CONFIG_FIELDS.forEach((id) => (data[id] = document.getElementById(id).value));
  CHECKBOX_FIELDS.forEach((id) => (data[id] = document.getElementById(id).checked));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderEnvPreview();
  showToast('💾 Configurações salvas!');
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    CONFIG_FIELDS.forEach((id) => { if (data[id] !== undefined) document.getElementById(id).value = data[id]; });
    CHECKBOX_FIELDS.forEach((id) => { if (data[id] !== undefined) document.getElementById(id).checked = data[id]; });
  } catch {}
}

function renderEnvPreview() {
  const get = (id) => document.getElementById(id).value.trim();
  el.envPreview.textContent =
`SHORTENER_DOMAIN=${get('cfgShortDomain')}
AMAZON_PARTNER_TAG=${get('cfgAmazonTag')}
ML_AFFILIATE_TAG=${get('cfgMlAppId')}
TELEGRAM_CHAT_IDS=${get('cfgTgChats')}
TELEGRAM_ADMIN_CHAT=${get('cfgAdminChat')}
EVOLUTION_API_URL=${get('cfgWaUrl') || 'http://localhost:8080'}`;
}

/* EVENTS */
el.nicheSelect.addEventListener('change', () => {
  renderCategories();
  if (state.rawDeals.length) applyFilters();
});
el.selectAllCatsBtn.addEventListener('click', () => {
  el.categoriesList.querySelectorAll('input').forEach((c) => (c.checked = true));
  updateCatCounter();
});
el.clearCatsBtn.addEventListener('click', () => {
  el.categoriesList.querySelectorAll('input').forEach((c) => (c.checked = false));
  updateCatCounter();
});
el.minDiscount.addEventListener('input', () => {
  el.minDiscountVal.textContent = `${el.minDiscount.value}%`;
  if (state.rawDeals.length) applyFilters();
});

[el.keywordInput, el.blacklistInput].forEach((inp) => {
  inp.addEventListener('input', () => {
    if (state.rawDeals.length) applyFilters();
  });
});

document.querySelectorAll('#sourcesList input').forEach((cb) => {
  cb.addEventListener('change', () => {
    if (state.rawDeals.length) applyFilters();
  });
});

el.scanBtn.addEventListener('click', triggerScan);

el.mobileScanBtn.addEventListener('click', async () => {
  const approved = state.deals.filter((d) => d.status === 'approved').slice(0, 3);
  if (!approved.length) return showToast('Busque promoções primeiro!');
  for (const deal of approved) {
    const url = await resolveFinalUrl(deal);
    const msg = generatePostText(deal, state.copyStyle, 'telegram', url);
    await fetch(`${API_BASE}/api/mobile/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal, message: msg }),
    });
  }
  showToast('📲 Ofertas enviadas para o seu Telegram privado!');
});

function saveFilterPreset() {
  try {
    const data = {
      sources: getSelectedSources(),
      groups: getSelectedGroups(),
      niche: el.nicheSelect.value,
      minDiscount: el.minDiscount.value,
      blacklist: el.blacklistInput.value,
      dedupe: el.dedupeCheck.checked,
      useShortener: el.useShortenerCheck.checked,
      sendPhoto: el.sendPhotoCheck.checked,
      queueInterval: el.queueInterval.value,
      copyStyle: state.copyStyle,
      channelPreview: el.channelPreview.value,
      ctaPreset: el.ctaPreset.value,
      bulkTemplate: el.bulkTemplateSelect ? el.bulkTemplateSelect.value : 'auto',
      bulkInterval: el.bulkIntervalInput ? el.bulkIntervalInput.value : '30',
    };
    localStorage.setItem(FILTER_PRESET_KEY, JSON.stringify(data));
  } catch {}
}

function loadFilterPreset() {
  try {
    const raw = localStorage.getItem(FILTER_PRESET_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);

    if (Array.isArray(data.sources)) {
      const set = new Set(data.sources);
      document.querySelectorAll('#sourcesList input').forEach((cb) => {
        cb.checked = set.has(cb.value);
      });
    }
    if (Array.isArray(data.groups)) {
      const set = new Set(data.groups);
      document.querySelectorAll('#groupsList input').forEach((cb) => {
        cb.checked = set.has(cb.value);
      });
    }
    if (data.niche) el.nicheSelect.value = data.niche;
    if (data.minDiscount !== undefined) {
      el.minDiscount.value = data.minDiscount;
      el.minDiscountVal.textContent = `${data.minDiscount}%`;
    }
    if (data.blacklist !== undefined) el.blacklistInput.value = data.blacklist;
    if (data.dedupe !== undefined) el.dedupeCheck.checked = data.dedupe;
    if (data.useShortener !== undefined) el.useShortenerCheck.checked = data.useShortener;
    if (data.sendPhoto !== undefined) el.sendPhotoCheck.checked = data.sendPhoto;
    if (data.queueInterval) el.queueInterval.value = data.queueInterval;
    if (data.channelPreview) el.channelPreview.value = data.channelPreview;
    if (data.ctaPreset) el.ctaPreset.value = data.ctaPreset;
    if (data.copyStyle) {
      state.copyStyle = data.copyStyle;
      document.querySelectorAll('.tpl-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.style === data.copyStyle);
      });
    }
    if (data.bulkTemplate && el.bulkTemplateSelect) el.bulkTemplateSelect.value = data.bulkTemplateSelect;
    if (data.bulkInterval && el.bulkIntervalInput) el.bulkIntervalInput.value = data.bulkInterval;
  } catch {}
}

function updateBulkEtaPreview() {
  if (!el.bulkEtaPreview || !el.bulkIntervalInput) return;
  const approvedCount = state.deals.filter((d) => d.status === 'approved').length;
  const mins = Math.max(1, Number(el.bulkIntervalInput.value) || 30);
  const firstStr = new Date(Date.now() + mins * 60000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const lastStr = new Date(Date.now() + approvedCount * mins * 60000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  el.bulkOfferSummary.textContent = `${approvedCount} oferta(s) aprovada(s) pronta(s) para entrar na fila.`;
  el.bulkEtaPreview.textContent = `📅 ${approvedCount} posts • 1º envio às ${firstStr} • término previsto às ${lastStr}`;
}

function openBulkScheduleModal() {
  if (!el.bulkScheduleModal) return;
  updateBulkEtaPreview();
  el.bulkScheduleModal.classList.remove('hidden');
}

function closeBulkScheduleModal() {
  if (el.bulkScheduleModal) el.bulkScheduleModal.classList.add('hidden');
}

el.scheduleAllBtn.addEventListener('click', openBulkScheduleModal);
if (el.closeBulkModalBtn) el.closeBulkModalBtn.addEventListener('click', closeBulkScheduleModal);
if (el.cancelBulkModalBtn) el.cancelBulkModalBtn.addEventListener('click', closeBulkScheduleModal);
if (el.bulkScheduleModal) {
  el.bulkScheduleModal.addEventListener('click', (e) => {
    if (e.target === el.bulkScheduleModal) closeBulkScheduleModal();
  });
}
if (el.bulkIntervalInput) el.bulkIntervalInput.addEventListener('input', updateBulkEtaPreview);

document.querySelectorAll('[data-bulk-mins]').forEach((btn) => {
  btn.addEventListener('click', () => {
    el.bulkIntervalInput.value = btn.dataset.bulkMins;
    updateBulkEtaPreview();
  });
});

if (el.confirmBulkScheduleBtn) {
  el.confirmBulkScheduleBtn.addEventListener('click', async () => {
    const templateMode = el.bulkTemplateSelect.value;
    const intervalMins = Math.max(1, Number(el.bulkIntervalInput.value) || 30);
    saveFilterPreset();
    closeBulkScheduleModal();
    await scheduleAllApproved({ templateMode, intervalMins });
  });
}

[
  el.nicheSelect,
  el.minDiscount,
  el.blacklistInput,
  el.dedupeCheck,
  el.useShortenerCheck,
  el.sendPhotoCheck,
  el.queueInterval,
  el.channelPreview,
  el.ctaPreset,
].forEach((ctrl) => {
  if (!ctrl) return;
  ctrl.addEventListener('change', saveFilterPreset);
  ctrl.addEventListener('input', saveFilterPreset);
});

document.querySelectorAll('#sourcesList input, #groupsList input').forEach((cb) => {
  cb.addEventListener('change', saveFilterPreset);
});

document.querySelectorAll('.tpl-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.tpl-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    state.copyStyle = pill.dataset.style;
    saveFilterPreset();
    if (state.selectedDealId) selectDeal(state.selectedDealId);
  });
});

[el.channelPreview, el.ctaPreset, el.useShortenerCheck].forEach((input) => {
  input.addEventListener('change', () => {
    if (state.selectedDealId) selectDeal(state.selectedDealId);
  });
});

document.querySelectorAll('.quick-times .btn-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    el.scheduleTime.value = toLocalDatetimeInput(new Date(Date.now() + Number(btn.dataset.mins) * 60000));
  });
});

el.copyPostBtn.addEventListener('click', () => {
  if (!el.postEditor.value) return;
  navigator.clipboard.writeText(el.postEditor.value);
  showToast('📋 Texto copiado!');
});

el.publishBtn.addEventListener('click', () => {
  const deal = state.deals.find((d) => d.id === state.selectedDealId);
  if (!deal) return;
  publishDeal(deal, el.postEditor.value);
  clearBuilder();
});

el.scheduleBtn.addEventListener('click', () => {
  const deal = state.deals.find((d) => d.id === state.selectedDealId);
  if (!deal) return;
  const runAt = el.scheduleTime.value
    ? new Date(el.scheduleTime.value)
    : new Date(Date.now() + Number(el.queueInterval.value) * 60000);
  scheduleDeal(deal, el.postEditor.value, runAt);
  clearBuilder();
  showToast('⏰ Adicionado à fila real!');
});

el.runNextBtn.addEventListener('click', async () => {
  if (!state.queue.length) return;
  const res = await fetch(`${API_BASE}/api/queue/${state.queue[0].id}/run`, { method: 'POST' }).then((r) => r.json());
  showToast(res.ok ? '🚀 Post enviado!' : `❌ ${res.error}`);
  loadMetrics();
});

el.discardBtn.addEventListener('click', () => {
  const deal = state.deals.find((d) => d.id === state.selectedDealId);
  if (!deal) return;
  deal.status = 'rejected';
  deal.reason = 'Descartada';
  clearBuilder();
  renderDeals();
  renderPhoneApproval();
});

el.saveSettingsBtn.addEventListener('click', saveSettings);
el.testApisBtn.addEventListener('click', async () => {
  const res = await fetch(`${API_BASE}/api/health`).then((r) => r.json());
  el.apiTestResult.innerHTML = `<strong>Status Real:</strong><br>• Backend: 🟢 Online<br>• WhatsApp (Evolution API): ${res.whatsapp.online ? '🟢 Online' : '🔴 Desconectado'}<br>• Telegram: 🟢 Configurado`;
});

el.clearLogsBtn.addEventListener('click', () => (el.systemLogs.innerHTML = ''));
if (el.resetCooldownBtn) {
  el.resetCooldownBtn.addEventListener('click', async () => {
    try {
      await fetch(`${API_BASE}/api/scan/reset-cooldown`, { method: 'POST' });
      showToast('🔄 Histórico de 72h limpo!');
      addLog('Histórico anti-repetição (72h) limpo.', 'warn');
    } catch {
      showToast('❌ Erro ao limpar histórico.');
    }
  });
}
el.copyEnvBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(el.envPreview.textContent);
  showToast('📋 .env copiado!');
});

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function unlockAdminPanel() {
  document.body.classList.remove('admin-locked');
  if (el.adminPassInput) el.adminPassInput.value = '';
  if (el.adminAuthError) el.adminAuthError.textContent = '';
  checkHealth();
  loadMetrics();
}

function lockAdminPanel() {
  sessionStorage.removeItem(AUTH_SESSION_KEY);
  document.body.classList.add('admin-locked');
  if (el.adminAuthError) el.adminAuthError.textContent = '';
  if (el.adminPassInput) {
    el.adminPassInput.value = '';
    el.adminPassInput.focus();
  }
}

if (el.adminLoginForm) {
  el.adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const typed = el.adminPassInput ? el.adminPassInput.value : '';
    const digest = await sha256Hex(typed);
    if (digest === ADMIN_PASS_HASH) {
      sessionStorage.setItem(AUTH_SESSION_KEY, ADMIN_PASS_HASH);
      unlockAdminPanel();
    } else {
      if (el.adminAuthError) el.adminAuthError.textContent = 'Senha incorreta. Tente novamente.';
      if (el.adminPassInput) {
        el.adminPassInput.value = '';
        el.adminPassInput.focus();
      }
    }
  });
}

if (el.adminLogoutBtn) {
  el.adminLogoutBtn.addEventListener('click', lockAdminPanel);
}

if (el.addManualDealBtn) {
  el.addManualDealBtn.addEventListener('click', async () => {
    const store = document.getElementById('manStore').value;
    const title = document.getElementById('manTitle').value.trim();
    const url = document.getElementById('manUrl').value.trim();
    const oldPrice = document.getElementById('manOldPrice').value;
    const newPrice = document.getElementById('manNewPrice').value;
    const coupon = document.getElementById('manCoupon').value.trim();
    const imageUrl = document.getElementById('manImgUrl').value.trim();
    const niche = el.nicheSelect.value === 'all' ? 'tech' : el.nicheSelect.value;

    if (!title || !url || !newPrice) {
      showToast('⚠️ Preencha título, link e preço atual!');
      return;
    }

    el.addManualDealBtn.disabled = true;
    el.addManualDealBtn.textContent = '⏳ Importando...';
    try {
      const r = await fetch(`${API_BASE}/api/products/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store, title, url, oldPrice, newPrice, coupon, imageUrl, niche }),
      });
      const res = await r.json();
      if (!r.ok || !res.ok) throw new Error(res.error || 'Falha ao importar');

      state.rawDeals.unshift(res.deal);
      applyFilters();
      selectDeal(res.deal.id);
      ['manTitle', 'manUrl', 'manOldPrice', 'manNewPrice', 'manCoupon', 'manImgUrl'].forEach((id) => {
        document.getElementById(id).value = '';
      });
      showToast('✅ Oferta manual importada!');
    } catch (err) {
      showToast(`❌ ${err.message}`);
    } finally {
      el.addManualDealBtn.disabled = false;
      el.addManualDealBtn.textContent = '➕ Importar & Preparar Post';
    }
  });
}

loadSettings();
loadFilterPreset();
renderCategories();
renderEnvPreview();
if (sessionStorage.getItem(AUTH_SESSION_KEY) === ADMIN_PASS_HASH) {
  unlockAdminPanel();
} else if (el.adminPassInput) {
  el.adminPassInput.focus();
}
setInterval(() => {
  if (!document.body.classList.contains('admin-locked')) checkHealth();
}, 30000);
