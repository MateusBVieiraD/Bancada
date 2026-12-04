// The editor keeps centavos as digits, so changing the mask never rounds an amount.
export function currencyDigits(text: string, previous: string) {
  const digits = text.replace(/\D/g, '');
  if (previous === '0' && digits.length < 3 && /^0*$/.test(digits)) return '';
  return digits.replace(/^0+(?=\d)/, '');
}

export function money(cents: number | string) {
  if (cents === '') return '';
  const digits = String(cents).padStart(3, '0');
  const reais = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return 'R$\u00a0' + reais + ',' + digits.slice(-2);
}
