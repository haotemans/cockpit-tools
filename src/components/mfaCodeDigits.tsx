// Keep textContent free of separators, including when selecting the code manually.
export function renderMfaDigits(token: string, concealed: boolean) {
  const digits = concealed ? '•'.repeat(token.length) : token;
  if (digits.length !== 6 && digits.length !== 8) return digits;
  const half = digits.length / 2;
  return [
    <span key="first">{digits.slice(0, half)}</span>,
    <span key="last" style={{ marginInlineStart: '0.35em' }}>{digits.slice(half)}</span>,
  ];
}
