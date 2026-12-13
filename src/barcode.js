// Code 128 barcodes, drawn as plain bar widths so any renderer can use them.
//
// Code 128 has 107 symbols. Each one is a fixed shape made of bars and spaces;
// the digits below are the width of each element in modules (the smallest dot
// the barcode can print). The index in this list is the symbol's value, so
// PATTERNS[104] is "start in set B" and PATTERNS[106] is the stop symbol.
// This is the standard table, copied exactly: a barcode only scans if every
// width is right.

export const PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312',
  '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131',
  '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321',
  '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112',
  '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412',
  '211214', '211232', '2331112',
];

// Set B covers the characters a person can type on a normal keyboard: every
// printable ASCII character sits at value (character code - 32).
const START_B = 104;
const STOP = 106;

// The check symbol is what lets a scanner know it read the bars correctly:
// every symbol's value is weighed by its position and the sum is taken modulo
// 103. We must compute it exactly as the standard says.
function checkSymbol(values) {
  let sum = values[0];
  for (let i = 1; i < values.length; i++) sum += values[i] * i;
  return sum % 103;
}

/**
 * Turn text into a list of bar and space widths (in modules), starting with the
 * start symbol and ending with the stop symbol. The list alternates bar, space,
 * bar, space... so a renderer only has to walk it and flip colour.
 */
export function code128(text) {
  const str = String(text);
  const values = [START_B];
  for (const ch of str) {
    const code = ch.codePointAt(0);
    // Code 128 set B holds ASCII 32..126 only. Anything else would print a
    // wrong barcode, so we say so plainly instead of guessing.
    if (code < 32 || code > 126) {
      throw new Error(`barcode: only printable ASCII can be encoded, got ${JSON.stringify(ch)}`);
    }
    values.push(code - 32);
  }
  values.push(checkSymbol(values));
  values.push(STOP);
  return values.flatMap((v) => [...PATTERNS[v]].map(Number));
}
