// Turn AI usage (tokens and dollars) into ordinary receipt data, so a usage
// report can be printed on the same paper as a cafe receipt.
//
// Pure: no DOM, no file system, no imports. Both helpers can run in Node and in
// a browser.

const oneDecimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * A token count a person can read at a glance: 950, 1.5K, 13,168.1M.
 * The exact number stays available in the receipt's raw data.
 */
export function formatTokens(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    throw new Error('tokens: must be a number');
  }
  if (Math.abs(n) >= 1e6) return oneDecimal.format(n / 1e6) + 'M';
  if (Math.abs(n) >= 1e3) return oneDecimal.format(n / 1e3) + 'K';
  return String(n);
}

function count(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`${field}: must be a number, 0 or more`);
  }
  return value;
}

// Round to whole cents here, so the receipt adds prices in cents and the
// printed total matches the printed lines.
const cents = (cost) => Math.round(cost * 100) / 100;

/**
 * Usage rows become a receipt: one item per row, the token total in the meta
 * lines, and an optional "made by" footer.
 *
 * rows is a non-empty list of { label, tokens, cost }.
 * period, figures and madeBy are optional.
 */
export function usageReceipt(data = {}) {
  if (typeof data.title !== 'string' || data.title.trim() === '') {
    throw new Error('title: a receipt needs a title');
  }
  if (!Array.isArray(data.rows) || data.rows.length === 0) {
    throw new Error('rows: give at least one usage row like { label, tokens, cost }');
  }

  let tokens = 0;
  const items = data.rows.map((row, i) => {
    const where = `rows[${i}]`;
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw new Error(`${where}: must be an object like { label, tokens, cost }`);
    }
    if (typeof row.label !== 'string' || row.label.trim() === '') {
      throw new Error(`${where}.label: a usage row needs a label`);
    }
    const rowTokens = count(row.tokens, `${where}.tokens`);
    const rowCost = count(row.cost, `${where}.cost`);
    tokens += rowTokens;
    return { name: `${row.label} ${formatTokens(rowTokens)}`, price: cents(rowCost) };
  });

  const meta = [['Tokens', formatTokens(tokens)]];
  if (data.figures !== undefined) {
    if (!Array.isArray(data.figures)) {
      throw new Error('figures: must be a list of [label, value] pairs');
    }
    for (const [label, value] of data.figures) meta.push([label, value]);
  }

  const receipt = { title: data.title, meta, items };
  if (data.period !== undefined) receipt.subtitle = String(data.period);
  if (data.madeBy) receipt.footer = 'Made with love by ' + data.madeBy;
  return receipt;
}
