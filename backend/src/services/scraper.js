import crypto from 'node:crypto';
import { db, addLog, recordPrice, getPriceStats, getRecentCooldownIds, markDealsShown } from '../db.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8',
  Referer: 'https://www.kabum.com.br/',
};

function mapNicheAndCategory(rawCat = '', title = '') {
  const txt = `${rawCat} ${title}`.toLowerCase();
  if (/ps5|playstation|xbox|nintendo|switch|controle|gamer|cadeira gamer|jogo|volante|steam/.test(txt)) {
    return { niche: 'games', category: rawCat || 'Games & Consoles' };
  }
  if (/ssd|nvme|placa de vídeo|rtx|ryzen|intel|processador|memória|monitor|notebook|mouse|teclado|fone|headset|celular|smartphone|galaxy|iphone|cooler/.test(txt)) {
    return { niche: 'tech', category: rawCat || 'Hardware & Tech' };
  }
  if (/air fryer|fritadeira|panela|cafeteira|aspirador|echo|alexa|smart|geladeira|tv|projetor|cozinha|casa/.test(txt)) {
    return { niche: 'casa', category: rawCat || 'Casa & Cozinha' };
  }
  if (/tênis|camisa|perfume|relógio|mochila|roupa|calçado|beleza/.test(txt)) {
    return { niche: 'moda', category: rawCat || 'Moda & Beleza' };
  }
  if (/creatina|whey|suplemento|treino|academia|corrida/.test(txt)) {
    return { niche: 'esporte', category: rawCat || 'Esporte & Suplementos' };
  }
  if (/café|ração|cerveja|mercado|limpeza|higiene/.test(txt)) {
    return { niche: 'mercado', category: rawCat || 'Mercado & Dia a Dia' };
  }
  return { niche: 'tech', category: rawCat || 'Hardware & Tech' };
}

function calcDiscount(oldPrice, newPrice) {
  return oldPrice > newPrice ? Math.round(((oldPrice - newPrice) / oldPrice) * 100) : 0;
}

function passesDealFilters(deal, ctx) {
  if (!deal || !(deal.newPrice > 0) || !deal.title) return false;
  if (ctx.cooldownIds.has(deal.id)) return false;

  const discount = deal.discount !== undefined ? deal.discount : calcDiscount(deal.oldPrice, deal.newPrice);
  if (discount < ctx.minDiscount) return false;

  const lowerTitle = deal.title.toLowerCase();
  if (ctx.blacklist.some((w) => lowerTitle.includes(w))) return false;
  if (ctx.keyword && !lowerTitle.includes(ctx.keyword) && !(deal.category || '').toLowerCase().includes(ctx.keyword)) {
    return false;
  }
  if (ctx.niche !== 'all' && deal.niche !== ctx.niche) return false;
  if (ctx.stores && !ctx.stores.has(deal.store)) return false;

  return true;
}

async function fetchKabumDeals() {
  let homeStatus = 'err';
  try {
    const res = await fetch('https://servicespub.prod.api.aws.grupokabum.com.br/home/v1/home/produto', { headers: HEADERS });
    homeStatus = res.status;
    if (res.ok) {
      const data = await res.json();
      const list = data.produtos || [];
      if (list.length > 0) {
        return list.slice(0, 15).map((p) => {
          const newPrice = Number(p.preco_desconto || p.preco || 0);
          const oldPrice = Number(p.preco_antigo || p.preco || newPrice);
          const mapped = mapNicheAndCategory('Hardware & Tech', p.nome);
          return {
            id: `kbm-${p.codigo}`,
            store: 'KaBuM!',
            niche: mapped.niche,
            category: mapped.category,
            title: p.nome,
            oldPrice: oldPrice > newPrice ? oldPrice : newPrice,
            newPrice,
            installments: 'no PIX',
            coupon: null,
            shipping: p.tem_frete_gratis ? 'Frete Grátis' : 'Consultar frete',
            url: `https://www.kabum.com.br${p.link_descricao}`,
            imageUrl: p.img || null,
          };
        }).filter((d) => d.newPrice > 0);
      }
    }
  } catch (err) {
    homeStatus = err.message;
  }

  let v2Status = 'err';
  try {
    const v2Url = 'https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products?page_number=1&page_size=20&sort=most_searched';
    const v2Res = await fetch(v2Url, { headers: HEADERS });
    v2Status = v2Res.status;
    if (v2Res.ok) {
      const v2 = await v2Res.json();
      const items = v2.data || [];
      if (items.length > 0) {
        return items.map((item) => {
          const a = item.attributes || {};
          const newPrice = Number(a.price_with_discount || a.price || 0);
          const rawOld = Number(a.old_price || a.price || newPrice);
          const oldPrice = rawOld > newPrice ? rawOld : Number(a.price || newPrice);
          const mapped = mapNicheAndCategory('Hardware & Tech', a.title || '');
          return {
            id: `kbm-${item.id}`,
            store: 'KaBuM!',
            niche: mapped.niche,
            category: mapped.category,
            title: a.title || `Produto KaBuM #${item.id}`,
            oldPrice: oldPrice > newPrice ? oldPrice : newPrice,
            newPrice,
            installments: 'no PIX',
            coupon: null,
            shipping: 'Consultar frete',
            url: `https://www.kabum.com.br/produto/${item.id}`,
            imageUrl: a.photos?.g?.[0] || a.photos?.m?.[0] || null,
          };
        }).filter((d) => d.newPrice > 0);
      }
    }
  } catch (err) {
    v2Status = err.message;
  }

  addLog(`KaBuM! bloqueou requisição (home: ${homeStatus}, v2: ${v2Status})`, 'warn');
  return [];
}

async function fetchSteamDeals() {
  try {
    const res = await fetch('https://store.steampowered.com/api/featuredcategories?cc=br&l=brazilian', {
      headers: { 'User-Agent': HEADERS['User-Agent'], Accept: 'application/json' },
    });
    if (!res.ok) {
      addLog(`Steam API retornou status ${res.status}`, 'warn');
      return [];
    }
    const data = await res.json();
    const specials = data?.specials?.items || [];
    return specials
      .filter((item) => item.discounted && Number(item.final_price) > 0)
      .slice(0, 15)
      .map((item) => ({
        id: `stm-${item.id}`,
        store: 'Steam',
        niche: 'games',
        category: 'Games & Consoles',
        title: item.name,
        oldPrice: Number(item.original_price) / 100,
        newPrice: Number(item.final_price) / 100,
        installments: 'à vista',
        coupon: null,
        shipping: 'Ativação digital imediata',
        url: `https://store.steampowered.com/app/${item.id}/`,
        imageUrl: item.large_capsule_image || item.header_image || null,
      }));
  } catch (err) {
    addLog(`Steam API erro: ${err.message}`, 'warn');
    return [];
  }
}

async function fetchShopeeAffiliateDeals(keyword = '', ctx = null) {
  const appId = (process.env.SHOPEE_APP_ID || '').trim();
  const secret = (process.env.SHOPEE_SECRET || '').trim();
  if (!appId || !secret) return [];

  const targetCount = ctx?.targetCount || 25;
  const collected = [];
  const seenIds = new Set();

  try {
    for (let page = 1; page <= 8; page += 1) {
      const ts = Math.floor(Date.now() / 1000);
      const bodyObj = keyword
        ? {
            query: `query($kw: String, $p: Int) { productOfferV2(keyword: $kw, page: $p, limit: 50, sortType: 2) { nodes { itemId productName imageUrl offerLink priceMin priceDiscountRate } pageInfo { hasNextPage } } }`,
            variables: { kw: keyword, p: page },
          }
        : {
            query: `query($p: Int) { productOfferV2(page: $p, limit: 50, sortType: 2) { nodes { itemId productName imageUrl offerLink priceMin priceDiscountRate } pageInfo { hasNextPage } } }`,
            variables: { p: page },
          };
      const payload = JSON.stringify(bodyObj);
      const sig = crypto.createHash('sha256').update(`${appId}${ts}${payload}${secret}`).digest('hex');

      const res = await fetch('https://open-api.affiliate.shopee.com.br/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `SHA256 Credential=${appId}, Timestamp=${ts}, Signature=${sig}`,
        },
        body: payload,
      });
      if (!res.ok) {
        addLog(`Shopee Affiliate API retornou status ${res.status}`, 'warn');
        break;
      }
      const json = await res.json();
      if (json?.errors?.length) {
        addLog(`Shopee GraphQL erro: ${json.errors.map((e) => e.message).join('; ')}`, 'warn');
      }

      const offerData = json?.data?.productOfferV2;
      const nodes = offerData?.nodes || [];

      for (const n of nodes) {
        const cleanTitle = String(n.productName || '').replace(/\s+/g, ' ').trim();
        const newPrice = Number(n.priceMin || 0);
        const discRate = Number(n.priceDiscountRate || 0);
        const oldPrice = discRate > 0 && discRate < 95 ? Number((newPrice / (1 - discRate / 100)).toFixed(2)) : newPrice;
        const mapped = mapNicheAndCategory('', cleanTitle);
        const deal = {
          id: `shp-${n.itemId}`,
          store: 'Shopee',
          niche: mapped.niche,
          category: mapped.category,
          title: cleanTitle,
          oldPrice,
          newPrice,
          discount: discRate > 0 ? Math.round(discRate) : calcDiscount(oldPrice, newPrice),
          installments: 'à vista / parcelado',
          coupon: null,
          shipping: 'Conferir na Shopee',
          url: n.offerLink,
          imageUrl: n.imageUrl || null,
        };

        if (seenIds.has(deal.id)) continue;
        seenIds.add(deal.id);

        if (!ctx || passesDealFilters(deal, { ...ctx, keyword: '' })) {
          collected.push(deal);
          if (collected.length >= targetCount) break;
        }
      }

      if (collected.length >= targetCount || !offerData?.pageInfo?.hasNextPage) {
        break;
      }
    }
    return collected;
  } catch (err) {
    addLog(`Shopee Affiliate API erro: ${err.message}`, 'warn');
    return collected;
  }
}

export function upsertAndEnrichDeal(deal) {
  db.prepare(`
    INSERT INTO products (id, store, title, url, image_url, category, niche, last_price, old_price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      last_price = excluded.last_price,
      old_price = excluded.old_price,
      image_url = COALESCE(excluded.image_url, products.image_url),
      updated_at = CURRENT_TIMESTAMP
  `).run(deal.id, deal.store, deal.title, deal.url, deal.imageUrl, deal.category, deal.niche, deal.newPrice, deal.oldPrice);

  const lastRow = db.prepare('SELECT price FROM price_history WHERE product_id = ? ORDER BY id DESC LIMIT 1').get(deal.id);
  if (!lastRow || Number(lastRow.price) !== deal.newPrice) {
    recordPrice(deal.id, deal.newPrice);
  }

  const stats = getPriceStats(deal.id);
  const prod = db.prepare('SELECT tracked FROM products WHERE id = ?').get(deal.id);
  const discount = deal.discount !== undefined ? deal.discount : calcDiscount(deal.oldPrice, deal.newPrice);

  return {
    ...deal,
    discount,
    tracked: Boolean(prod?.tracked),
    priceHistory: stats?.history || [deal.newPrice],
    min30: stats?.min30 ?? deal.newPrice,
    avg30: stats?.avg30 ?? deal.newPrice,
  };
}

export async function scanRealDeals(options = {}) {
  const {
    keyword = '',
    minDiscount = 20,
    blacklist = [],
    niche = 'all',
    stores = null,
    dedupe = true,
    cooldownDays = 3,
    targetCount = 25,
    markAsShown = true,
  } = options;

  const cooldownIds = dedupe ? getRecentCooldownIds(cooldownDays) : new Set();
  const ctx = {
    keyword: String(keyword || '').trim().toLowerCase(),
    minDiscount: Number(minDiscount) || 0,
    blacklist: Array.isArray(blacklist) ? blacklist.map((w) => w.toLowerCase()).filter(Boolean) : [],
    niche: niche || 'all',
    stores: stores instanceof Set ? stores : null,
    cooldownIds,
    targetCount: Math.min(50, Math.max(1, Number(targetCount) || 25)),
  };

  const tasks = [];
  if (!ctx.stores || ctx.stores.has('KaBuM!')) tasks.push(fetchKabumDeals());
  if (!ctx.stores || ctx.stores.has('Steam')) tasks.push(fetchSteamDeals());
  if (!ctx.stores || ctx.stores.has('Shopee')) tasks.push(fetchShopeeAffiliateDeals(String(keyword || '').trim(), ctx));

  const results = await Promise.allSettled(tasks);
  const rawDeals = [];
  for (const r of results) {
    if (r.status === 'fulfilled') rawDeals.push(...r.value);
  }

  const uniqueMap = new Map();
  for (const d of rawDeals) {
    if (uniqueMap.has(d.id)) continue;
    const isShopeeKeywordResult = d.store === 'Shopee' && ctx.keyword;
    const filterCtx = isShopeeKeywordResult ? { ...ctx, keyword: '' } : ctx;
    if (passesDealFilters(d, filterCtx)) {
      uniqueMap.set(d.id, upsertAndEnrichDeal(d));
    }
  }

  // Also include manually imported offers from SQLite (Mercado Livre, Amazon, etc.)
  const manualRows = db
    .prepare("SELECT * FROM products WHERE id LIKE 'man-%' ORDER BY updated_at DESC LIMIT 30")
    .all();

  for (const p of manualRows) {
    if (uniqueMap.has(p.id) || !(p.last_price > 0)) continue;
    const stats = getPriceStats(p.id);
    const oldPrice = p.old_price > p.last_price ? p.old_price : p.last_price;
    const discount = calcDiscount(oldPrice, p.last_price);
    const manualDeal = {
      id: p.id,
      store: p.store,
      niche: p.niche || 'tech',
      category: p.category || 'Ofertas',
      title: p.title,
      oldPrice,
      newPrice: p.last_price,
      discount,
      installments: 'conferir na loja',
      coupon: null,
      shipping: 'Consultar loja',
      url: p.url,
      imageUrl: p.image_url || null,
      tracked: Boolean(p.tracked),
      priceHistory: stats?.history || [p.last_price],
      min30: stats?.min30 ?? p.last_price,
      avg30: stats?.avg30 ?? p.last_price,
    };
    if (passesDealFilters(manualDeal, ctx)) {
      uniqueMap.set(p.id, manualDeal);
    }
  }

  const finalDeals = Array.from(uniqueMap.values()).slice(0, ctx.targetCount);
  if (markAsShown && finalDeals.length > 0) {
    markDealsShown(finalDeals.map((d) => d.id));
  }
  return finalDeals;
}
