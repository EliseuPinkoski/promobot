import { load } from 'cheerio';
import { db, recordPrice, getPriceStats } from '../db.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

function normalizeStore(rawName = '') {
  const s = rawName.toLowerCase();
  if (s.includes('amazon')) return 'Amazon BR';
  if (s.includes('mercado livre') || s.includes('mercadolivre')) return 'Mercado Livre';
  if (s.includes('shopee')) return 'Shopee';
  if (s.includes('kabum')) return 'KaBuM!';
  if (s.includes('magalu') || s.includes('magazine')) return 'Magalu';
  return rawName || 'Outras Lojas';
}

function mapNicheAndCategory(rawCat = '', title = '') {
  const txt = `${rawCat} ${title}`.toLowerCase();
  if (/ps5|playstation|xbox|nintendo|switch|controle|gamer|cadeira gamer|jogo/.test(txt)) {
    return { niche: 'games', category: rawCat || 'Games & Consoles' };
  }
  if (/ssd|nvme|placa de vídeo|rtx|ryzen|intel|processador|memória|monitor|notebook|mouse|teclado|fone|headset|celular|smartphone|galaxy|iphone/.test(txt)) {
    return { niche: 'tech', category: rawCat || 'Tecnologia & Hardware' };
  }
  if (/air fryer|fritadeira|panela|cafeteira|aspirador|echo|alexa|smart|geladeira|tv|cozinha|casa/.test(txt)) {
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
  return { niche: 'tech', category: rawCat || 'Geral' };
}

async function fetchKabumDeals() {
  const res = await fetch('https://servicespub.prod.api.aws.grupokabum.com.br/home/v1/home/produto', { headers: HEADERS });
  if (!res.ok) return [];
  const data = await res.json();
  const list = data.produtos || [];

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

async function fetchPromobitDeals() {
  const res = await fetch('https://www.promobit.com.br/ofertas/', { headers: HEADERS });
  if (!res.ok) return [];
  const html = await res.text();
  const $ = load(html);
  const raw = $('#__NEXT_DATA__').html();
  if (!raw) return [];

  const nextData = JSON.parse(raw);
  const offers = nextData?.props?.pageProps?.serverOffers?.offers || [];

  return offers.map((o) => {
    const newPrice = Number(o.offerPrice || 0);
    const oldPrice = Number(o.offerOldPrice || newPrice);
    const mapped = mapNicheAndCategory(o.categoryName, o.offerTitle);
    const photo = o.offerPhoto
      ? (o.offerPhoto.startsWith('http') ? o.offerPhoto : `https://i.promobit.com.br/268${o.offerPhoto}`)
      : null;

    return {
      id: `pmb-${o.offerId}`,
      store: normalizeStore(o.storeName),
      niche: mapped.niche,
      category: mapped.category,
      title: o.offerTitle,
      oldPrice: oldPrice > newPrice ? oldPrice : newPrice,
      newPrice,
      installments: 'à vista / conferir loja',
      coupon: o.offerCoupon || null,
      shipping: 'Conferir na loja',
      url: `https://www.promobit.com.br/oferta/${o.offerSlug}`,
      imageUrl: photo,
    };
  }).filter((d) => d.newPrice > 0 && d.title);
}

function upsertAndEnrichDeal(deal) {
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
  const discount = deal.oldPrice > deal.newPrice
    ? Math.round(((deal.oldPrice - deal.newPrice) / deal.oldPrice) * 100)
    : 0;

  return {
    ...deal,
    discount,
    tracked: Boolean(prod?.tracked),
    priceHistory: stats?.history || [deal.newPrice],
    min30: stats?.min30 ?? deal.newPrice,
    avg30: stats?.avg30 ?? deal.newPrice,
  };
}

export async function scanRealDeals() {
  // Apenas fontes diretas (sem atravessadores como Promobit)
  const results = await Promise.allSettled([fetchKabumDeals()]);
  const rawDeals = [];
  for (const r of results) {
    if (r.status === 'fulfilled') rawDeals.push(...r.value);
  }

  const uniqueMap = new Map();
  for (const d of rawDeals) {
    if (!uniqueMap.has(d.id)) uniqueMap.set(d.id, upsertAndEnrichDeal(d));
  }
  return Array.from(uniqueMap.values());
}
