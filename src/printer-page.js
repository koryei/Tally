// Node only: reads the finished printer page and fills it with a receipt.
// The browser uses the same builder, it just fetches the template instead.

import { readFileSync } from 'node:fs';
import { buildPrinterPage } from './printer-build.js';

const TEMPLATE = new URL('./printer.html', import.meta.url);

/** The whole printer page, as HTML text, for one receipt and its options. */
export function toPrinterPage(data, options) {
  return buildPrinterPage(readFileSync(TEMPLATE, 'utf8'), data, options);
}
