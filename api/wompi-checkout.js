const crypto = require('crypto');
const { parseBody, calculateQuote, badRequest } = require('./_pricing');

function setCors(res, origin) {
  const allowOrigin = origin || '*';
  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = async (req, res) => {
  setCors(res, req.headers.origin);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const secret = process.env.WOMPI_INTEGRITY_SECRET;
  if (!secret) return res.status(500).json({ error: 'Falta WOMPI_INTEGRITY_SECRET en el servidor' });

  try {
    const body = parseBody(req);

    if ('total' in body || 'subtotal' in body || 'amountInCents' in body || 'unitPrice' in body || 'price' in body) {
      throw badRequest('No envíes montos desde el cliente. Envía solo id y cantidad.');
    }

    const quote = calculateQuote(body.items);
    const amountInCents = quote.totals.amountInCents;
    if (!Number.isInteger(amountInCents) || amountInCents <= 0) {
      throw badRequest('El total calculado es inválido.');
    }

    const currency = 'COP';
    const reference = `PINKCASES-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const raw = `${reference}${amountInCents}${currency}${secret}`;
    const signature = crypto.createHash('sha256').update(raw).digest('hex');

    return res.status(200).json({
      reference,
      signature,
      amountInCents,
      currency,
      quote
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message, details: err.details || null });
  }
};
