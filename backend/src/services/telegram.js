const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

function toSafeTelegramHtml(text) {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|\s)\*(.+?)\*(\s|$)/g, '$1<b>$2</b>$3')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/~(.+?)~/g, '<s>$1</s>');
}

async function tgCall(method, body) {
  if (!BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN não configurado.');
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Telegram API: ${data.description}`);
  return data.result;
}

export async function checkTelegramStatus() {
  if (!BOT_TOKEN) return { online: false, error: 'Token não configurado' };
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
    const data = await res.json();
    if (!data.ok) return { online: false, error: data.description };
    return { online: true, username: data.result.username };
  } catch (err) {
    return { online: false, error: err.message };
  }
}

export async function sendTelegramPost(chatId, text, imageUrl = null) {
  const html = toSafeTelegramHtml(text);

  if (imageUrl && !imageUrl.startsWith('data:')) {
    try {
      const imgRes = await fetch(imageUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      if (imgRes.ok) {
        const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
        const buffer = await imgRes.arrayBuffer();
        if (buffer.byteLength > 500) {
          const form = new FormData();
          form.append('chat_id', String(chatId));
          form.append('caption', html.slice(0, 1020));
          form.append('parse_mode', 'HTML');
          form.append('photo', new Blob([buffer], { type: contentType }), 'oferta.jpg');

          const uploadRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
            method: 'POST',
            body: form,
          });
          const uploadData = await uploadRes.json();
          if (uploadData.ok) return uploadData.result;
          console.error('Telegram sendPhoto erro:', uploadData.description);
        }
      }
    } catch {
      // Fallback to text message if image fetch/upload fails
    }
  }

  return tgCall('sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    disable_web_page_preview: false,
  });
}

export async function sendAdminApproval(adminChatId, deal, text) {
  const keyboard = {
    inline_keyboard: [
      [
        { text: '✅ Aprovar & Postar', callback_data: `approve:${deal.id}` },
        { text: '❌ Descartar', callback_data: `reject:${deal.id}` },
      ],
    ],
  };
  return tgCall('sendMessage', {
    chat_id: adminChatId,
    text: toSafeTelegramHtml(text),
    parse_mode: 'HTML',
    reply_markup: keyboard,
  });
}
