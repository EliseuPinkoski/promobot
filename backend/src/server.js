import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { db, addLog, recordPrice, getPriceStats, clearCooldown } from './db.js';
import { checkWhatsappStatus, sendWhatsappMessage } from './services/evolution.js';
import { sendTelegramPost, sendAdminApproval, checkTelegramStatus } from './services/telegram.js';
import { scanRealDeals, upsertAndEnrichDeal } from './services/scraper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', '..')));

app.get('/api/health', async (_req, res) => {
  const [wa, tg] = await Promise.all([checkWhatsappStatus(), checkTelegramStatus()]);
  res.json({ ok: true, whatsapp: wa, telegram: tg, time: new Date().toISOString() });
});

app.get('/api/telegram/discover', async (_req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN não configurado.' });
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
    const data = await r.json();
    if (!data.ok) return res.status(400).json(data);

    const chats = new Map();
    for (const upd of data.result || []) {
      const msg = upd.message || upd.channel_post || upd.my_chat_member;
      const chat = msg?.chat;
      if (chat) {
        chats.set(chat.id, {
          id: chat.id,
          type: chat.type,
          title: chat.title || `${chat.first_name || ''} ${chat.last_name || ''}`.trim(),
          username: chat.username || null,
        });
      }
    }
    res.json({ ok: true, chats: Array.from(chats.values()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Real deal scanner with 3-day anti-repeat and server-side filtering
app.get('/api/scan', async (req, res) => {
  try {
    const keyword = String(req.query.keyword || '').trim();
    const minDiscount = req.query.minDiscount !== undefined ? Number(req.query.minDiscount) : 20;
    const blacklist = String(req.query.blacklist || '')
      .split(',')
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    const niche = String(req.query.niche || 'all').trim() || 'all';
    const rawStores = String(req.query.stores || '').trim();
    const stores = rawStores
      ? new Set(rawStores.split(',').map((s) => s.trim()).filter(Boolean))
      : null;
    const dedupe = req.query.dedupe !== 'false';
    const cooldownDays = Number(req.query.cooldownDays || 3) || 3;
    const targetCount = Math.min(50, Math.max(1, Number(req.query.targetCount || 25) || 25));

    const deals = await scanRealDeals({
      keyword,
      minDiscount,
      blacklist,
      niche,
      stores,
      dedupe,
      cooldownDays,
      targetCount,
      markAsShown: true,
    });
    addLog(`Varredura concluída${keyword ? ` ("${keyword}")` : ''}: ${deals.length} ofertas aprovadas (anti-repetição: ${cooldownDays} dias).`, 'ok');
    res.json({ ok: true, deals });
  } catch (err) {
    addLog(`Erro na varredura: ${err.message}`, 'err');
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/scan/reset-cooldown', (_req, res) => {
  clearCooldown();
  addLog('Histórico anti-repetição (72h) limpo manualmente.', 'warn');
  res.json({ ok: true });
});

function makeShowcaseThumb(emoji, store, bg = '#f8fafc') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <rect width="320" height="240" fill="${bg}"/>
    <circle cx="160" cy="105" r="56" fill="#0d1016" fill-opacity="0.06"/>
    <text x="160" y="124" font-size="68" text-anchor="middle">${emoji}</text>
    <text x="160" y="198" font-family="Segoe UI, sans-serif" font-size="14" font-weight="700" fill="#334155" text-anchor="middle">${store}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function getShowcaseDeals() {
  const mlWord = process.env.ML_AFFILIATE_WORD || 'dm20260513191447';
  const mlTool = process.env.ML_AFFILIATE_TOOL || '60767091';
  const amzTag = process.env.AMAZON_PARTNER_TAG || 'ofertaspro-20';
  const mlParams = `matt_word=${encodeURIComponent(mlWord)}&matt_tool=${encodeURIComponent(mlTool)}`;
  const now = Date.now();

  return [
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
      url: `https://www.mercadolivre.com.br/ofertas?${mlParams}`,
      imageUrl: makeShowcaseThumb('🖥️', 'Mercado Livre'),
      heat: 318,
      createdAt: new Date(now - 12 * 60000).toISOString(),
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
      url: `https://www.mercadolivre.com.br/ofertas?${mlParams}`,
      imageUrl: makeShowcaseThumb('🍟', 'Mercado Livre'),
      heat: 284,
      createdAt: new Date(now - 25 * 60000).toISOString(),
      featured: true,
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
      url: `https://www.mercadolivre.com.br/ofertas?${mlParams}`,
      imageUrl: makeShowcaseThumb('👟', 'Mercado Livre'),
      heat: 196,
      createdAt: new Date(now - 45 * 60000).toISOString(),
      featured: false,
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
      url: `https://www.amazon.com.br/dp/B09B8V1LZ3?tag=${encodeURIComponent(amzTag)}`,
      imageUrl: makeShowcaseThumb('🔊', 'Amazon BR'),
      heat: 265,
      createdAt: new Date(now - 18 * 60000).toISOString(),
      featured: true,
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
      url: `https://www.amazon.com.br/gp/bestsellers?tag=${encodeURIComponent(amzTag)}`,
      imageUrl: makeShowcaseThumb('💪', 'Amazon BR'),
      heat: 172,
      createdAt: new Date(now - 60 * 60000).toISOString(),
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
      createdAt: new Date(now - 35 * 60000).toISOString(),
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
      createdAt: new Date(now - 50 * 60000).toISOString(),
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
      url: `https://www.mercadolivre.com.br/ofertas?${mlParams}`,
      imageUrl: makeShowcaseThumb('☕', 'Mercado Livre'),
      heat: 138,
      createdAt: new Date(now - 75 * 60000).toISOString(),
      featured: false,
    },
  ];
}

// Public portal deals feed (direct store URLs only, zero middlemen)
app.get('/api/portal/deals', async (_req, res) => {
  let liveDeals = [];
  try {
    liveDeals = await scanRealDeals({ minDiscount: 0, dedupe: false, markAsShown: false, targetCount: 15 });
  } catch {
    liveDeals = [];
  }

  const dbProducts = db
    .prepare("SELECT * FROM products WHERE url NOT LIKE '%promobit.com.br%' ORDER BY updated_at DESC LIMIT 30")
    .all();

  const mergedMap = new Map();

  // Add live direct deals (e.g. KaBuM!)
  liveDeals
    .filter((d) => d.url && !d.url.includes('promobit.com.br'))
    .forEach((d, idx) => {
      mergedMap.set(d.id, {
        ...d,
        heat: 120 + ((d.discount || 10) * 4) + (15 - Math.min(idx, 15)),
        createdAt: new Date(Date.now() - idx * 8 * 60000).toISOString(),
        featured: idx === 0 && (d.discount || 0) >= 15,
      });
    });

  // Add curated direct-link showcase deals
  for (const item of getShowcaseDeals()) {
    if (!mergedMap.has(item.id)) {
      mergedMap.set(item.id, item);
    }
  }

  // Merge any additional direct products stored in SQLite
  for (const p of dbProducts) {
    if (!mergedMap.has(p.id) && p.last_price > 0) {
      const oldP = p.old_price > p.last_price ? p.old_price : p.last_price;
      const discount = oldP > p.last_price ? Math.round(((oldP - p.last_price) / oldP) * 100) : 0;
      mergedMap.set(p.id, {
        id: p.id,
        store: p.store,
        niche: p.niche || 'tech',
        category: p.category || 'Ofertas',
        title: p.title,
        oldPrice: oldP,
        newPrice: p.last_price,
        discount,
        installments: 'conferir na loja',
        coupon: null,
        shipping: 'Consultar loja',
        url: p.url,
        imageUrl: p.image_url || makeShowcaseThumb('🏷️', p.store),
        heat: 95 + discount * 2,
        createdAt: p.updated_at || new Date().toISOString(),
        featured: false,
      });
    }
  }

  res.json({ ok: true, deals: Array.from(mergedMap.values()) });
});

// Mercado Livre OAuth Callback endpoint
app.get('/api/ml/callback', (req, res) => {
  const { code, error, error_description } = req.query;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (error) {
    return res.status(400).send(`<!DOCTYPE html><html lang="pt-BR"><body style="background:#050608;color:#f3f4f6;font-family:Segoe UI,sans-serif;padding:40px;text-align:center;">
      <h1 style="color:#ef4444;">Erro na autorização do Mercado Livre</h1>
      <p>${String(error_description || error)}</p>
      <a href="/admin.html" style="color:#facc15;">Voltar ao Painel</a>
    </body></html>`);
  }
  return res.send(`<!DOCTYPE html><html lang="pt-BR"><body style="background:#050608;color:#f3f4f6;font-family:Segoe UI,sans-serif;padding:40px;text-align:center;">
    <div style="max-width:560px;margin:0 auto;background:#0d1016;border:1px solid #232936;border-radius:12px;padding:28px;">
      <h1 style="color:#eab308;margin-bottom:12px;">⚡ Mercado Livre Conectado!</h1>
      <p style="color:#9ca3af;margin-bottom:18px;">Código de autorização OAuth recebido com sucesso:</p>
      <pre style="background:#050608;border:1px solid #232936;padding:12px;border-radius:8px;color:#10b981;word-break:break-all;">${code ? String(code) : 'Nenhum código informado na URL (?code=...)'}</pre>
      <p style="margin-top:20px;"><a href="/admin.html" style="background:#eab308;color:#09090b;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:700;">Voltar ao Painel Admin</a></p>
    </div>
  </body></html>`);
});

// Create short link in SQLite
app.post('/api/shorten', (req, res) => {
  const { productId, targetUrl } = req.body;
  if (!targetUrl) return res.status(400).json({ error: 'targetUrl é obrigatório' });
  const existing = db.prepare('SELECT slug FROM short_links WHERE product_id = ? AND target_url = ?').get(productId || null, targetUrl);
  const slug = existing ? existing.slug : Math.random().toString(36).slice(2, 8);
  if (!existing) {
    db.prepare('INSERT INTO short_links (slug, product_id, target_url) VALUES (?, ?, ?)').run(
      slug,
      productId || null,
      targetUrl
    );
  }
  res.json({ slug, shortUrl: `${req.protocol}://${req.get('host')}/r/${slug}` });
});

app.get('/r/:slug', (req, res) => {
  const row = db.prepare('SELECT target_url FROM short_links WHERE slug = ?').get(req.params.slug);
  if (!row) return res.status(404).send('Link não encontrado');
  db.prepare('UPDATE short_links SET clicks = clicks + 1 WHERE slug = ?').run(req.params.slug);
  res.redirect(row.target_url);
});

app.get('/api/metrics', (_req, res) => {
  const links = db.prepare('SELECT l.*, p.title FROM short_links l LEFT JOIN products p ON l.product_id = p.id ORDER BY l.created_at DESC LIMIT 50').all();
  const logs = db.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT 100').all();
  const queue = db.prepare("SELECT * FROM post_queue WHERE status = 'pending' ORDER BY run_at ASC LIMIT 50").all();
  const tracked = db.prepare('SELECT * FROM products WHERE tracked = 1 ORDER BY updated_at DESC').all().map((p) => ({
    ...p,
    stats: getPriceStats(p.id),
  }));
  const sentRow = db.prepare("SELECT COUNT(*) as c FROM post_queue WHERE status = 'sent'").get();
  res.json({ links, logs, queue, tracked, sentCount: sentRow?.c || 0 });
});

// Track / untrack product price
app.post('/api/products/track', (req, res) => {
  const { id, store, title, url, imageUrl, category, niche, price, oldPrice, tracked = true } = req.body;
  db.prepare(`
    INSERT INTO products (id, store, title, url, image_url, category, niche, last_price, old_price, tracked)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET last_price = excluded.last_price, old_price = excluded.old_price, tracked = ?, updated_at = CURRENT_TIMESTAMP
  `).run(id, store, title, url, imageUrl || null, category || '', niche || '', price, oldPrice || price, tracked ? 1 : 0, tracked ? 1 : 0);
  if (tracked) recordPrice(id, price);
  res.json({ ok: true, stats: getPriceStats(id) });
});

// Add manual direct-link offer (Mercado Livre, Amazon, Shopee, etc.)
app.post('/api/products/manual', async (req, res) => {
  const { store, title, url, oldPrice, newPrice, coupon, imageUrl, niche, category } = req.body;
  const priceNum = Number(newPrice);
  const oldNum = Number(oldPrice) || priceNum;

  if (!title || !url || !(priceNum > 0)) {
    return res.status(400).json({ ok: false, error: 'Informe título, URL e preço atual válido.' });
  }

  let resolvedImg = (imageUrl || '').trim() || null;
  if (!resolvedImg) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const r = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      clearTimeout(timer);
      if (r.ok) {
        const html = await r.text();
        const $ = load(html);
        resolvedImg = $('meta[property="og:image"]').attr('content') || null;
      }
    } catch {
      // Silently skip if store blocks og:image fetch
    }
  }

  const deal = upsertAndEnrichDeal({
    id: `man-${Date.now()}`,
    store: store || 'Mercado Livre',
    niche: niche || 'tech',
    category: category || 'Ofertas',
    title: title.trim(),
    oldPrice: oldNum >= priceNum ? oldNum : priceNum,
    newPrice: priceNum,
    installments: 'conferir na loja',
    coupon: coupon ? coupon.trim() : null,
    shipping: 'Consultar frete na loja',
    url: url.trim(),
    imageUrl: resolvedImg,
  });

  addLog(`Oferta manual adicionada (${deal.store}): "${deal.title}"`, 'ok');
  res.json({ ok: true, deal });
});

// Send deal to Admin Private Telegram for 1-tap approval
app.post('/api/mobile/send', async (req, res) => {
  const adminChat = process.env.TELEGRAM_ADMIN_CHAT;
  const { deal, message } = req.body;
  if (!adminChat) return res.status(400).json({ error: 'TELEGRAM_ADMIN_CHAT não configurado.' });
  try {
    await sendAdminApproval(adminChat, deal, message);
    addLog(`Oferta "${deal.title}" enviada para aprovação no seu Telegram privado.`, 'ok');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

async function dispatchToChannels(channels, message, imageUrl) {
  const results = {};
  if (channels.includes('telegram') && process.env.TELEGRAM_CHAT_IDS) {
    const chats = process.env.TELEGRAM_CHAT_IDS.split(',').map((s) => s.trim()).filter(Boolean);
    for (const chatId of chats) {
      await sendTelegramPost(chatId, message, imageUrl);
    }
    results.telegram = 'sent';
  }
  if (channels.includes('whatsapp') && process.env.WHATSAPP_GROUP_JIDS) {
    const waStatus = await checkWhatsappStatus();
    if (!waStatus.online) {
      throw new Error('WhatsApp desconectado na Evolution API');
    }
    const jids = process.env.WHATSAPP_GROUP_JIDS.split(',').map((s) => s.trim()).filter(Boolean);
    for (const jid of jids) {
      await sendWhatsappMessage(jid, message, imageUrl);
    }
    results.whatsapp = 'sent';
  }
  return results;
}

app.post('/api/publish', async (req, res) => {
  const { productId, message, imageUrl, channels } = req.body;
  if (!message || !channels?.length) {
    return res.status(400).json({ error: 'message e channels são obrigatórios' });
  }
  try {
    const results = await dispatchToChannels(channels, message, imageUrl || null);
    db.prepare("INSERT INTO post_queue (product_id, message, image_url, channels, run_at, status) VALUES (?, ?, ?, ?, ?, 'sent')").run(
      productId || 'manual',
      message,
      imageUrl || null,
      JSON.stringify(channels),
      new Date().toISOString()
    );
    addLog(`Post imediato (${productId || 'manual'}) enviado: ${Object.keys(results).join(', ') || 'ok'}.`, 'ok');
    res.json({ ok: true, results });
  } catch (err) {
    addLog(`Erro no envio imediato: ${err.message}`, 'err');
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/queue', (req, res) => {
  const { productId, message, imageUrl, channels, runAt } = req.body;
  if (!message || !channels?.length) {
    return res.status(400).json({ error: 'message e channels são obrigatórios' });
  }
  const info = db
    .prepare('INSERT INTO post_queue (product_id, message, image_url, channels, run_at) VALUES (?, ?, ?, ?, ?)')
    .run(productId || 'manual', message, imageUrl || null, JSON.stringify(channels), runAt || new Date().toISOString());
  addLog(`Post #${info.lastInsertRowid} adicionado à fila real.`, 'ok');
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.post('/api/queue/:id/run', async (req, res) => {
  const job = db.prepare('SELECT * FROM post_queue WHERE id = ?').get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Item não encontrado na fila' });
  try {
    const results = await dispatchToChannels(JSON.parse(job.channels), job.message, job.image_url);
    db.prepare("UPDATE post_queue SET status = 'sent' WHERE id = ?").run(job.id);
    addLog(`Post #${job.id} enviado manualmente da fila.`, 'ok');
    res.json({ ok: true, results });
  } catch (err) {
    db.prepare("UPDATE post_queue SET status = 'failed', error_msg = ? WHERE id = ?").run(err.message, job.id);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/queue/:id', (req, res) => {
  db.prepare('DELETE FROM post_queue WHERE id = ?').run(req.params.id);
  addLog(`Agendamento #${req.params.id} removido da fila.`, 'warn');
  res.json({ ok: true });
});

cron.schedule('* * * * *', async () => {
  const now = new Date().toISOString();
  const due = db
    .prepare("SELECT * FROM post_queue WHERE status = 'pending' AND run_at <= ? ORDER BY run_at ASC LIMIT 5")
    .all(now);

  for (const job of due) {
    const channels = JSON.parse(job.channels);
    try {
      await dispatchToChannels(channels, job.message, job.image_url);
      db.prepare("UPDATE post_queue SET status = 'sent' WHERE id = ?").run(job.id);
      addLog(`Post #${job.id} enviado com sucesso.`, 'ok');
    } catch (err) {
      db.prepare("UPDATE post_queue SET status = 'failed', error_msg = ? WHERE id = ?").run(err.message, job.id);
      addLog(`Falha ao enviar post #${job.id}: ${err.message}`, 'err');
    }
  }
});

app.listen(PORT, () => {
  addLog(`PromoBot Backend rodando em http://localhost:${PORT}`, 'ok');
  console.log(`PromoBot Backend rodando em http://localhost:${PORT}`);
});
