// Pure arisan logic — no network, fully unit-tested.

export interface Member { name: string; address: string; secret?: string }
export interface Circle {
  id: string; name: string; amount: string; // XLM per member per round
  members: Member[]; treasurer: Member; // circle account holding the pot
  round: number; createdAt: string;
  payouts: { round: number; winner: string; txHash: string; amount: string }[];
}

export const newCircleId = (): string =>
  Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');

/** Structured memo, max 28 bytes: ARISAN:<id6>:R<round>:<role> */
export function memoFor(circleId: string, round: number, role: 'PAY' | 'OUT'): string {
  const memo = `ARISAN:${circleId.slice(0, 6)}:R${round}:${role}`;
  if (new TextEncoder().encode(memo).length > 28) throw new Error(`Memo too long: ${memo}`);
  return memo;
}

export function parseMemo(memo: string): { circleId: string; round: number; role: string } | null {
  const m = /^ARISAN:([A-Z0-9]{6}):R(\d+):(PAY|OUT)$/.exec(memo.trim());
  return m ? { circleId: m[1], round: Number(m[2]), role: m[3] } : null;
}

/** Rotating winner: round 1 -> member 0, round 2 -> member 1, wraps around. */
export const winnerForRound = (members: Member[], round: number): Member =>
  members[(round - 1) % members.length];

/** Total pot for one round, as a Stellar amount string (7 decimals max). */
export function potAmount(amountPerMember: string, memberCount: number): string {
  const total = Number(amountPerMember) * memberCount;
  if (!Number.isFinite(total) || total <= 0) throw new Error('Invalid amount');
  return total.toFixed(7).replace(/\.?0+$/, '');
}

export interface HorizonPayment {
  from: string; to: string; amount: string; memo?: string; txHash: string;
}

/**
 * Which members have paid this round, derived from on-chain payments —
 * never from UI claims. A payment counts only if it goes to the circle
 * account, carries this circle+round PAY memo, and covers the full amount.
 */
export function paidMembers(circle: Circle, payments: HorizonPayment[]): Map<string, HorizonPayment> {
  const want = memoFor(circle.id, circle.round, 'PAY');
  const paid = new Map<string, HorizonPayment>();
  for (const p of payments) {
    if (p.to !== circle.treasurer.address || p.memo !== want) continue;
    if (Number(p.amount) < Number(circle.amount)) continue;
    if (circle.members.some((m) => m.address === p.from) && !paid.has(p.from)) paid.set(p.from, p);
  }
  return paid;
}

export const isRoundComplete = (circle: Circle, payments: HorizonPayment[]): boolean =>
  paidMembers(circle, payments).size === circle.members.length;

/** SEP-0007 payment URI for wallets / QR codes. */
export function paymentUri(circle: Circle): string {
  const q = new URLSearchParams({
    destination: circle.treasurer.address,
    amount: circle.amount,
    memo: memoFor(circle.id, circle.round, 'PAY'),
    memo_type: 'MEMO_TEXT',
    msg: `${circle.name} round ${circle.round}`,
  });
  return `web+stellar:pay?${q.toString()}`;
}

export const explorerTx = (hash: string): string =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const explorerAccount = (addr: string): string =>
  `https://stellar.expert/explorer/testnet/account/${addr}`;
export const shortAddr = (a: string): string => `${a.slice(0, 6)}…${a.slice(-4)}`;
