const pool = require('../config/db');

const CATEGORY_KEYWORDS = {
  Electronics: ['laptop', 'computer', 'pc', 'programming', 'coding', 'developer', 'headphone', 'headphones', 'audio', 'mouse', 'keyboard', 'tech', 'gadget', 'electronic', 'electronics'],
  Fashion: ['bag', 'backpack', 'leather', 'jacket', 'clothes', 'clothing', 'wear', 'shirt', 'fashion', 'style', 'adire'],
  Books: ['book', 'books', 'handbook', 'read', 'study', 'javascript', 'sql', 'guide', 'learn'],
  Beauty: ['beauty', 'skin', 'skincare', 'serum', 'glow', 'cream', 'face', 'facial', 'shea', 'cosmetic'],
};

const STOP_WORDS = new Set([
  'i', 'im', 'am', 'looking', 'for', 'a', 'an', 'the', 'need', 'want', 'find', 'me', 'show',
  'under', 'below', 'less', 'than', 'max', 'budget', 'around', 'above', 'over', 'with', 'to',
  'in', 'on', 'of', 'and', 'or', 'best', 'good', 'cheap', 'affordable', 'something', 'buy',
  'please', 'can', 'you', 'recommend', 'suggest', 'products', 'product', 'naira', 'ngn',
]);

function parseNumericToken(rawNum, suffix = '') {
  const clean = Number(String(rawNum).replace(/,/g, ''));
  if (!Number.isFinite(clean)) return null;
  const lowerSuffix = String(suffix || '').toLowerCase();
  if (lowerSuffix === 'k') return clean * 1000;
  if (lowerSuffix === 'm') return clean * 1000000;
  return clean;
}

function parseShoppingIntent(message) {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();

  let maxPrice = null;
  let minPrice = null;

  const maxMatch = lower.match(/(?:under|below|less than|max(?:imum)?|budget(?: of)?|<=?)\s*(?:₦|ngn|n)?\s*([\d,]+(?:\.\d+)?)\s*([km])?/i);
  if (maxMatch) {
    maxPrice = parseNumericToken(maxMatch[1], maxMatch[2]);
  } else {
    const currencyMatch = lower.match(/(?:₦|ngn)\s*([\d,]+(?:\.\d+)?)\s*([km])?/i);
    if (currencyMatch) {
      maxPrice = parseNumericToken(currencyMatch[1], currencyMatch[2]);
    }
  }

  const minMatch = lower.match(/(?:above|over|more than|min(?:imum)?|>=?)\s*(?:₦|ngn|n)?\s*([\d,]+(?:\.\d+)?)\s*([km])?/i);
  if (minMatch) {
    minPrice = parseNumericToken(minMatch[1], minMatch[2]);
  }

  const tokens = lower
    .replace(/[₦,?!.]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+[km]?$/.test(t));

  let categoryHint = null;
  for (const [catName, hints] of Object.entries(CATEGORY_KEYWORDS)) {
    if (tokens.some((t) => hints.includes(t)) || hints.some((h) => lower.includes(h))) {
      categoryHint = catName;
      break;
    }
  }

  return { maxPrice, minPrice, categoryHint, keywords: tokens };
}

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

async function recommendProducts(req, res) {
  const { message } = req.body;
  if (!message || !String(message).trim()) {
    return res.status(400).json({ message: 'Please tell the assistant what you are looking for.' });
  }

  const intent = parseShoppingIntent(message);
  const [allProducts] = await pool.query(
    `SELECT p.id, p.product_name, p.description, p.price, p.stock_quantity, p.image,
            p.is_featured, p.category_id, c.category_name,
            COALESCE(u.store_name, u.full_name, 'Marketplace Direct') AS vendor_store
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN users u ON u.id = p.vendor_id
     WHERE p.stock_quantity > 0`
  );

  const scored = allProducts
    .map((p) => {
      const price = Number(p.price);
      if (intent.maxPrice !== null && price > intent.maxPrice) return null;
      if (intent.minPrice !== null && price < intent.minPrice) return null;

      let score = p.is_featured ? 1 : 0;
      const haystack = `${p.product_name} ${p.description || ''} ${p.category_name} ${p.vendor_store}`.toLowerCase();

      if (intent.categoryHint && p.category_name.toLowerCase() === intent.categoryHint.toLowerCase()) {
        score += 4;
      }

      for (const kw of intent.keywords) {
        if (p.product_name.toLowerCase().includes(kw)) score += 5;
        else if (haystack.includes(kw)) score += 2;
      }

      return { ...p, _score: score };
    })
    .filter(Boolean)
    .sort((a, b) => b._score - a._score || Number(a.price) - Number(b.price));

  const hasKeywordOrCategoryMatch = scored.some((p) => p._score > 1);
  const recommendations = (hasKeywordOrCategoryMatch
    ? scored.filter((p) => p._score > 1)
    : scored
  )
    .slice(0, 4)
    .map(({ _score, ...rest }) => rest);

  let reply;
  if (recommendations.length === 0) {
    reply = intent.maxPrice !== null
      ? `I couldn't find an in-stock item under ${formatNaira(intent.maxPrice)} matching that request. Try raising your budget slightly or browsing all categories.`
      : 'I could not find an exact in-stock match right now. Try searching by category (Electronics, Fashion, Books, Beauty) or specifying a Naira budget like "under ₦100,000".';
  } else {
    const budgetText = intent.maxPrice !== null ? ` under ${formatNaira(intent.maxPrice)}` : '';
    const catText = intent.categoryHint ? ` in ${intent.categoryHint}` : '';
    reply = `Here ${recommendations.length === 1 ? 'is the best match' : `are ${recommendations.length} great options`}${catText}${budgetText} from our verified Nigerian SME sellers:`;
  }

  res.json({
    reply,
    products: recommendations,
    parsedIntent: intent,
  });
}

module.exports = { recommendProducts };
