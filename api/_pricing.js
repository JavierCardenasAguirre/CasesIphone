const { PRODUCT_CATALOG } = require('./_catalog');

const MIN_QTY = 1;
const MAX_QTY = 50;

function badRequest(message, details) {
  const error = new Error(message);
  error.statusCode = 400;
  error.details = details;
  return error;
}

function parseBody(req) {
  if (!req || !req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body || '{}'); } catch { throw badRequest('JSON inválido.'); }
  }
  return req.body;
}

function validateItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw badRequest('Debes enviar al menos un producto.');
  }

  const merged = new Map();

  rawItems.forEach((item, idx) => {
    const id = Number(item && item.id);
    const quantity = Number(item && item.quantity);

    if (!Number.isInteger(id) || !PRODUCT_CATALOG[id]) {
      throw badRequest(`Producto inválido en posición ${idx + 1}.`);
    }
    if (!Number.isInteger(quantity) || quantity < MIN_QTY || quantity > MAX_QTY) {
      throw badRequest(`Cantidad inválida para producto ${id}. Debe ser entero entre ${MIN_QTY} y ${MAX_QTY}.`);
    }

    merged.set(id, (merged.get(id) || 0) + quantity);
  });

  for (const [id, quantity] of merged.entries()) {
    if (quantity > MAX_QTY) {
      throw badRequest(`Cantidad total inválida para producto ${id}. Máximo ${MAX_QTY}.`);
    }
  }

  return Array.from(merged.entries()).map(([id, quantity]) => ({ id, quantity }));
}

function calculateQuote(items) {
  const normalizedItems = validateItems(items);

  const lineItems = normalizedItems.map(({ id, quantity }) => {
    const product = PRODUCT_CATALOG[id];
    const unitPrice = product.price;
    const lineSubtotal = unitPrice * quantity;
    return {
      id,
      name: product.name,
      quantity,
      unitPrice,
      lineSubtotal
    };
  });

  const totalItems = lineItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = lineItems.reduce((sum, item) => sum + item.lineSubtotal, 0);
  const discount = totalItems >= 10 ? Math.round(subtotal * 0.10) : 0;
  const shipping = 0;
  const taxes = 0;
  const total = subtotal - discount + shipping + taxes;

  return {
    currency: 'COP',
    minQuantity: MIN_QTY,
    maxQuantity: MAX_QTY,
    lineItems,
    totals: {
      totalItems,
      subtotal,
      discount,
      shipping,
      taxes,
      total,
      amountInCents: total * 100
    }
  };
}

module.exports = { parseBody, calculateQuote, badRequest };
