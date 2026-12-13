const BASE_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const API_KEY = process.env.EVOLUTION_API_KEY || 'promobot-secret-key-2026';
const INSTANCE = process.env.EVOLUTION_INSTANCE || 'promobot';

async function evoFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      apikey: API_KEY,
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Evolution API (${res.status}): ${txt}`);
  }
  return res.json();
}

export async function checkWhatsappStatus() {
  try {
    const data = await evoFetch(`/instance/connectionState/${INSTANCE}`);
    const state = data?.instance?.state || 'close';
    return { online: state === 'open', state };
  } catch (err) {
    return { online: false, state: 'unreachable', error: err.message };
  }
}

export async function sendWhatsappMessage(groupJid, text, imageUrl = null) {
  if (imageUrl) {
    return evoFetch(`/message/sendMedia/${INSTANCE}`, {
      method: 'POST',
      body: JSON.stringify({
        number: groupJid,
        mediatype: 'image',
        media: imageUrl,
        caption: text,
      }),
    });
  }
  return evoFetch(`/message/sendText/${INSTANCE}`, {
    method: 'POST',
    body: JSON.stringify({
      number: groupJid,
      text,
    }),
  });
}
