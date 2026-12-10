export function parseClinicAmount(input: string, maximum: number): number {
  const value = input.trim();
  const amount = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000_000) {
    throw new Error('Số tiền phải là số nguyên VND từ 1 đến 1.000.000.000.');
  }
  if (!Number.isFinite(maximum) || amount > maximum) throw new Error('Số tiền vượt khoản hiện còn có thể xử lý. Vui lòng đối chiếu số dư.');
  return amount;
}

export function availableRefundCredit(ledger: { amount: string | number }[], refunds: { amount: string | number; status: string }[]): number {
  const paid = ledger.reduce((sum, row) => sum + Number(row.amount), 0);
  const reserved = refunds.filter(row => ['pending', 'approved'].includes(row.status)).reduce((sum, row) => sum + Number(row.amount), 0);
  return Math.max(0, paid - reserved);
}

export function createFinanceAttempts(newKey: () => string = () => crypto.randomUUID()) {
  const operations = new Map<string, { signature: string; key: string }>();
  return {
    key(operation: string, payload: unknown) {
      const signature = JSON.stringify(payload);
      const previous = operations.get(operation);
      if (previous?.signature === signature) return previous.key;
      const key = newKey();
      operations.set(operation, { signature, key });
      return key;
    },
    complete(operation: string) { operations.delete(operation); },
  };
}

export function validClinicDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}
