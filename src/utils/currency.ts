/**
 * Indian Rupee (INR - ₹) Currency Formatting Utilities
 * Adheres to Indian numbering system (Lakhs / Crores: 1,00,000 / 1,00,00,000)
 */

export function formatINR(
  amount: number | null | undefined,
  options?: { compact?: boolean; showSymbol?: boolean }
): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return options?.showSymbol === false ? '0' : '₹0';
  }

  const num = Math.round(Number(amount));
  const symbol = options?.showSymbol === false ? '' : '₹';

  if (options?.compact) {
    if (Math.abs(num) >= 10000000) {
      const cr = (num / 10000000).toFixed(2).replace(/\.00$/, '');
      return `${symbol}${cr} Cr`;
    }
    if (Math.abs(num) >= 100000) {
      const lk = (num / 100000).toFixed(2).replace(/\.00$/, '');
      return `${symbol}${lk} L`;
    }
  }

  // Format with Indian English locale: 1,00,000
  return `${symbol}${num.toLocaleString('en-IN')}`;
}

/**
 * Formats amount into friendly Indian real estate denomination (e.g. "₹50.00 Lakh" or "₹1.05 Crore")
 */
export function formatIndianDenomination(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return '₹0';
  const num = Math.round(Number(amount));

  if (Math.abs(num) >= 10000000) {
    const cr = (num / 10000000).toFixed(2).replace(/\.00$/, '');
    return `₹${cr} Crore`;
  }
  if (Math.abs(num) >= 100000) {
    const lk = (num / 100000).toFixed(2).replace(/\.00$/, '');
    return `₹${lk} Lakh`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
}

/**
 * Converts numeric amount to Indian Currency Words (e.g. for official receipts)
 * Example: 7467600 -> "Rupees Seventy-Four Lakh Sixty-Seven Thousand Six Hundred Only"
 */
export function numberToWordsINR(amount: number): string {
  const num = Math.round(Math.abs(amount));
  if (num === 0) return 'Rupees Zero Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];

  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  function convertLessThanOneThousand(n: number): string {
    let str = '';
    if (n >= 100) {
      str += ones[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 20) {
      str += tens[Math.floor(n / 10)] + ' ';
      n %= 10;
    }
    if (n > 0) {
      str += ones[n] + ' ';
    }
    return str.trim();
  }

  let crore = Math.floor(num / 10000000);
  let remainder = num % 10000000;

  let lakh = Math.floor(remainder / 100000);
  remainder = remainder % 100000;

  let thousand = Math.floor(remainder / 1000);
  remainder = remainder % 1000;

  let result = '';

  if (crore > 0) {
    result += convertLessThanOneThousand(crore) + ' Crore ';
  }
  if (lakh > 0) {
    result += convertLessThanOneThousand(lakh) + ' Lakh ';
  }
  if (thousand > 0) {
    result += convertLessThanOneThousand(thousand) + ' Thousand ';
  }
  if (remainder > 0) {
    result += convertLessThanOneThousand(remainder);
  }

  return `Rupees ${result.trim()} Only`;
}
