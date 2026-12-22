// Share prices from Alpha Vantage, using the customer's own free key (25 requests a day, one a second).
export async function fetchPrices(symbols, key, http, wait = ms => new Promise(r => setTimeout(r, ms))) {
  const prices = {}; let error = '';
  for (const [i, s] of symbols.slice(0, 25).entries()) {
    if (i) await wait(1300);
    try {
      const r = await http({ method: 'GET', url: `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(s)}&apikey=${encodeURIComponent(key)}`, headers: {} }), j = JSON.parse(r.text), q = j['Global Quote'], p = Math.round(parseFloat(q?.['05. price']) * 1e4) / 100;
      if (p > 0) prices[s] = { price: p, date: q['07. latest trading day'] }; else if (j.Note || j.Information) { error = 'Alpha Vantage’s daily limit is used up. Try again tomorrow.'; break; } else error ||= j['Error Message'] ? 'Alpha Vantage didn’t accept the key.' : `No price found for ${s}.`;
    } catch { error = 'Couldn’t reach Alpha Vantage. Check your internet connection.'; break; }
  }
  return { prices, error };
}
