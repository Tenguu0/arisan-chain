import { describe, it, expect } from 'vitest';
import { memoFor, parseMemo, winnerForRound, potAmount, paidMembers, isRoundComplete, paymentUri, type Circle } from './core';

const members = [
  { name: 'Ani', address: 'GAAA' }, { name: 'Budi', address: 'GBBB' }, { name: 'Citra', address: 'GCCC' },
];
const circle: Circle = {
  id: 'ABC123', name: 'Arisan RT 05', amount: '10', members,
  treasurer: { name: 'Circle', address: 'GPOT' }, round: 2,
  createdAt: '2026-12-20T00:00:00Z', payouts: [],
};

describe('memo', () => {
  it('fits 28 bytes and round-trips', () => {
    const m = memoFor('ABC123', 12, 'PAY');
    expect(new TextEncoder().encode(m).length).toBeLessThanOrEqual(28);
    expect(parseMemo(m)).toEqual({ circleId: 'ABC123', round: 12, role: 'PAY' });
  });
  it('rejects foreign memos', () => {
    expect(parseMemo('hello')).toBeNull();
    expect(parseMemo('ARISAN:ABC123:R2:HACK')).toBeNull();
  });
});

describe('rotation', () => {
  it('rotates winner each round and wraps', () => {
    expect(winnerForRound(members, 1).name).toBe('Ani');
    expect(winnerForRound(members, 2).name).toBe('Budi');
    expect(winnerForRound(members, 4).name).toBe('Ani');
  });
  it('computes the pot', () => {
    expect(potAmount('10', 3)).toBe('30');
    expect(potAmount('2.5', 4)).toBe('10');
    expect(() => potAmount('0', 3)).toThrow();
  });
});

describe('payment matching (Horizon fixtures)', () => {
  const pay = (from: string, amount = '10', memo = 'ARISAN:ABC123:R2:PAY', to = 'GPOT') =>
    ({ from, to, amount, memo, txHash: `hash-${from}` });
  it('counts only correct round, destination, sender and full amount', () => {
    const payments = [
      pay('GAAA'), pay('GBBB', '5'), // underpaid
      pay('GCCC', '10', 'ARISAN:ABC123:R1:PAY'), // wrong round
      pay('GZZZ'), // not a member
      pay('GBBB', '10', 'ARISAN:ABC123:R2:PAY', 'GELSE'), // wrong destination
    ];
    const paid = paidMembers(circle, payments);
    expect([...paid.keys()]).toEqual(['GAAA']);
    expect(isRoundComplete(circle, payments)).toBe(false);
  });
  it('completes when everyone paid', () => {
    expect(isRoundComplete(circle, [pay('GAAA'), pay('GBBB'), pay('GCCC')])).toBe(true);
  });
});

describe('payment link', () => {
  it('builds a SEP-0007 URI with destination, amount and memo', () => {
    const uri = paymentUri(circle);
    expect(uri).toContain('web+stellar:pay?');
    expect(uri).toContain('destination=GPOT');
    expect(uri).toContain('amount=10');
    expect(decodeURIComponent(uri)).toContain('ARISAN:ABC123:R2:PAY');
  });
});
