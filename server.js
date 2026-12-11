import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.get('/api/qr', (req, res) => {
  const rawText = typeof req.query.text === 'string' ? req.query.text.trim() : '';
  const text = rawText.slice(0, 1500);
  if (!text) {
    return res.status(400).json({ error: 'Missing text parameter' });
  }
  const eclParam = typeof req.query.ecl === 'string' ? req.query.ecl.toUpperCase() : 'H';
  const errorCorrectionLevel = ['L', 'M', 'Q', 'H'].includes(eclParam) ? eclParam : 'H';
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      size: qr.modules.size,
      data: Array.from(qr.modules.data),
      ecl: errorCorrectionLevel
    });
  } catch (err) {
    return res.status(400).json({ error: 'Unable to encode QR content' });
  }
});

function buildServerQrPosterSvg(text) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size, data = qr.modules.data;
  const W = 480, H = 630, qrSize = 276, qrX = (W - qrSize) / 2, qrY = 112;
  const qz = 4, total = n + qz * 2, m = qrSize / total;
  const c = { bg: '#0b0b10', plate: '#faf6ea', dark: '#1b1405', accent: '#8c6d12', frame: '#d4af37' };
  const isF = (r, col) => (r < 7 && col < 7) || (r < 7 && col >= n - 7) || (r >= n - 7 && col < 7);
  const cx = qrSize / 2, cy = qrSize / 2, holeR = n * 0.125 * m;
  let paths = '';
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (!data[r * n + col] || isF(r, col)) continue;
      const mx = (col + qz) * m + m / 2, my = (r + qz) * m + m / 2;
      if (Math.hypot(mx - cx, my - cy) < holeR + m * 0.55) continue;
      const d = m * 0.47;
      paths += `<path d="M${mx.toFixed(2)} ${(my - d).toFixed(2)}L${(mx + d).toFixed(2)} ${my.toFixed(2)}L${mx.toFixed(2)} ${(my + d).toFixed(2)}L${(mx - d).toFixed(2)} ${my.toFixed(2)}Z"/>`;
    }
  }
  const eye = (ox, oy) => {
    const ex = ox + 3.5 * m, ey = oy + 3.5 * m;
    return `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="${(3.45 * m).toFixed(2)}" fill="${c.dark}"/>` +
      `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="${(2.45 * m).toFixed(2)}" fill="${c.plate}"/>` +
      `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="${(1.5 * m).toFixed(2)}" fill="${c.dark}"/>` +
      `<circle cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="${(2.95 * m).toFixed(2)}" fill="none" stroke="${c.frame}" stroke-opacity=".55" stroke-width="${(m * 0.18).toFixed(2)}"/>`;
  };
  let guilloche = '', moneyBg = '';
  for (let i = -40; i <= W + 40; i += 24) {
    guilloche += `<path d="M${i} 0 L${i + 120} ${H}" stroke="${c.frame}" stroke-opacity=".045" stroke-width="1"/>`;
  }
  for (let y = 38; y < H; y += 92) {
    for (let x = (y % 184 === 38 ? 26 : 68); x < W; x += 92) {
      moneyBg += `<text x="${x}" y="${y}" font-size="22" font-weight="800" fill="${c.frame}" fill-opacity=".075" font-family="Arial,sans-serif">$</text>`;
    }
  }
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const swatches = [c.bg, c.plate, c.dark, c.accent, c.frame];
  const swW = 76, startX = (W - swatches.length * swW) / 2;
  const palSvg = `<text x="${W / 2}" y="538" text-anchor="middle" direction="rtl" font-size="10" fill="${c.frame}" font-family="Arial,Tahoma,sans-serif">نموذج الألوان: ذهب السبائك والرخام</text>` +
    swatches.map((hx, i) => `<rect x="${startX + i * swW + 4}" y="545" width="${swW - 8}" height="18" rx="5" fill="${hx}" stroke="#ffffff" stroke-opacity=".28"/><text x="${startX + i * swW + swW / 2}" y="574" text-anchor="middle" font-size="9" fill="#cbd5e1" font-family="monospace">${hx.toUpperCase()}</text>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" direction="ltr">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e1e26"/><stop offset="55%" stop-color="${c.bg}"/><stop offset="100%" stop-color="#050508"/></linearGradient>
      <linearGradient id="qr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c.dark}"/><stop offset="100%" stop-color="${c.accent}"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" rx="24" fill="url(#bg)"/>
    ${guilloche}${moneyBg}
    <rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="18" fill="none" stroke="${c.frame}" stroke-opacity=".85" stroke-width="1.8"/>
    <rect x="19" y="19" width="${W - 38}" height="${H - 38}" rx="14" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-dasharray="4 4"/>
    <circle cx="${W - 58}" cy="48" r="21" fill="${c.frame}" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.5"/>
    <circle cx="${W - 58}" cy="48" r="17.5" fill="${c.bg}" stroke="#fff6d6" stroke-opacity=".55" stroke-width="1"/>
    <text x="${W - 58}" y="49.5" text-anchor="middle" font-size="13" font-weight="800" fill="${c.frame}" font-family="Arial,sans-serif">MD</text>
    <circle cx="${W - 58}" cy="60.5" r="5" fill="${c.frame}"/>
    <text x="${W - 58}" y="63" text-anchor="middle" font-size="7.5" font-weight="800" fill="#120e03" font-family="Arial,sans-serif">$</text>
    <text x="${W - 90}" y="45" text-anchor="end" font-size="18" font-weight="800" fill="${c.frame}" font-family="Arial,Tahoma,sans-serif">MD Currency Exchange</text>
    <text x="${W - 90}" y="62" text-anchor="end" direction="rtl" font-size="10.5" fill="#cbd5e1" font-family="Arial,Tahoma,sans-serif">امسح الكود لفتح التطبيق مباشرة</text>
    <g transform="translate(${qrX},${qrY})">
      <rect x="-7" y="-7" width="${qrSize + 14}" height="${qrSize + 14}" rx="22" fill="none" stroke="${c.frame}" stroke-opacity=".7" stroke-width="1.6"/>
      <rect width="${qrSize}" height="${qrSize}" rx="18" fill="${c.plate}"/>
      <g fill="url(#qr)">${paths}</g>
      ${eye(qz * m, qz * m)}${eye((qz + n - 7) * m, qz * m)}${eye(qz * m, (qz + n - 7) * m)}
      <circle cx="${cx}" cy="${cy}" r="${(holeR + m * 0.42).toFixed(2)}" fill="${c.plate}" stroke="${c.frame}" stroke-width="${(m * 0.48).toFixed(2)}"/>
      <circle cx="${cx}" cy="${cy}" r="${(holeR - m * 0.14).toFixed(2)}" fill="${c.bg}"/>
      <text x="${cx}" y="${(cy - holeR * 0.04).toFixed(2)}" text-anchor="middle" font-size="${(holeR * 0.68).toFixed(2)}" font-weight="800" fill="${c.frame}" font-family="Arial,sans-serif">MD</text>
      <circle cx="${cx}" cy="${(cy + holeR * 0.56).toFixed(2)}" r="${(holeR * 0.32).toFixed(2)}" fill="${c.frame}"/>
      <text x="${cx}" y="${(cy + holeR * 0.7).toFixed(2)}" text-anchor="middle" font-size="${(holeR * 0.44).toFixed(2)}" font-weight="800" fill="#140f03" font-family="Arial,sans-serif">$</text>
    </g>
    <text x="${W / 2}" y="418" text-anchor="middle" direction="rtl" font-size="12.5" font-weight="600" fill="#e5e7eb" font-family="Arial,Tahoma,sans-serif">محول عملات ذكي · حاسبة الأرباح والخسائر</text>
    <text x="${W / 2}" y="437" text-anchor="middle" direction="rtl" font-size="12.5" font-weight="600" fill="#e5e7eb" font-family="Arial,Tahoma,sans-serif">مقارنة عروض التحويل ولوحة أسعار بألوان العملات</text>
    <rect x="34" y="458" width="202" height="22" rx="6" fill="#ffffff" fill-opacity=".04" stroke="${c.frame}" stroke-opacity=".22"/><text x="135" y="473" text-anchor="middle" direction="rtl" font-size="10.5" font-weight="700" fill="#f3f4f6" font-family="Arial,Tahoma,sans-serif">⇄ تحويل فوري</text>
    <rect x="244" y="458" width="202" height="22" rx="6" fill="#ffffff" fill-opacity=".04" stroke="${c.frame}" stroke-opacity=".22"/><text x="345" y="473" text-anchor="middle" direction="rtl" font-size="10.5" font-weight="700" fill="#f3f4f6" font-family="Arial,Tahoma,sans-serif">⚖ أرباح وخسائر</text>
    <rect x="34" y="486" width="202" height="22" rx="6" fill="#ffffff" fill-opacity=".04" stroke="${c.frame}" stroke-opacity=".22"/><text x="135" y="501" text-anchor="middle" direction="rtl" font-size="10.5" font-weight="700" fill="#f3f4f6" font-family="Arial,Tahoma,sans-serif">☰ مقارنة العروض</text>
    <rect x="244" y="486" width="202" height="22" rx="6" fill="#ffffff" fill-opacity=".04" stroke="${c.frame}" stroke-opacity=".22"/><text x="345" y="501" text-anchor="middle" direction="rtl" font-size="10.5" font-weight="700" fill="#f3f4f6" font-family="Arial,Tahoma,sans-serif">📊 لوحة الأسعار</text>
    ${palSvg}
    <text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-size="9.5" fill="#94a3b8" font-family="monospace">${esc(text.replace(/^https?:\/\//, '').slice(0, 48))}</text>
  </svg>`;
}

app.get('/qr.svg', (req, res) => {
  const text = (typeof req.query.text === 'string' && req.query.text.trim()) ||
    'https://ais-pre-ck3fiofgbngkwdkw267yqh-702092315107.europe-west2.run.app';
  try {
    const svg = buildServerQrPosterSvg(text.slice(0, 1500));
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(svg);
  } catch (err) {
    return res.status(400).send('Unable to generate QR SVG');
  }
});

app.get('/qr.png', async (req, res) => {
  const text = (typeof req.query.text === 'string' && req.query.text.trim()) ||
    'https://ais-pre-ck3fiofgbngkwdkw267yqh-702092315107.europe-west2.run.app';
  try {
    const buf = await QRCode.toBuffer(text.slice(0, 1500), {
      type: 'png',
      errorCorrectionLevel: 'H',
      width: 720,
      margin: 3,
      color: { dark: '#1b1405', light: '#faf6ea' }
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(buf);
  } catch (err) {
    return res.status(400).send('Unable to generate QR PNG');
  }
});

app.get('/api/check-url', async (req, res) => {
  const raw = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return res.status(400).json({ ok: false, status: 0, error: 'invalid_url' });
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return res.status(400).json({ ok: false, status: 0, error: 'invalid_protocol' });
  }
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 3500);
  try {
    const r = await fetch(parsed.toString(), { method: 'GET', redirect: 'follow', signal: ctrl.signal });
    return res.json({ ok: r.status >= 200 && r.status < 400, status: r.status });
  } catch {
    return res.json({ ok: false, status: 0 });
  } finally {
    clearTimeout(to);
  }
});

app.get('/manifest.webmanifest', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(__dirname, 'public', 'manifest.webmanifest'));
});

app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname, { index: 'index.html' }));

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
