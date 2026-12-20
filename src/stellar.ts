// Stellar testnet access via Horizon. Testnet only — no real money, ever.
import { Horizon, Keypair, TransactionBuilder, Networks, Operation, Asset, Memo, BASE_FEE } from '@stellar/stellar-sdk';
import type { HorizonPayment } from './core';

export const HORIZON = 'https://horizon-testnet.stellar.org';
const server = new Horizon.Server(HORIZON);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function retry<T>(fn: () => Promise<T>): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 4; i++) {
    try { return await fn(); } catch (e) { last = e; await sleep(2500 * (i + 1)); }
  }
  throw last;
}

export const randomKeypair = () => Keypair.random();

/** Fund a fresh testnet account with Friendbot (free test XLM). */
export async function fundWithFriendbot(publicKey: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`);
    if (res.ok) return;
    if (attempt === 2) throw new Error(`Friendbot failed (${res.status}). Wait a minute and retry.`);
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
}

export async function xlmBalance(publicKey: string): Promise<string> {
  const acct = await retry(() => server.loadAccount(publicKey));
  return acct.balances.find((b) => b.asset_type === 'native')?.balance ?? '0';
}

/** Send native XLM with a text memo. Signs locally; secret never leaves the browser. */
export async function sendXlm(secret: string, destination: string, amount: string, memo: string): Promise<string> {
  const kp = Keypair.fromSecret(secret);
  const account = await retry(() => server.loadAccount(kp.publicKey()));
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination, asset: Asset.native(), amount }))
    .addMemo(Memo.text(memo))
    .setTimeout(120)
    .build();
  tx.sign(kp);
  const hash = Buffer.from(tx.hash()).toString('hex');
  try {
    const result = await server.submitTransaction(tx);
    return result.hash;
  } catch (e) {
    // A submit timeout does not mean failure: poll the transaction by hash.
    for (let i = 0; i < 12; i++) {
      await sleep(5000);
      try {
        const rec = await server.transactions().transaction(hash).call();
        if (rec.successful) return hash;
      } catch { /* not visible yet */ }
    }
    throw e;
  }
}

/** Recent payments into an account, with their transaction memos (from Horizon). */
export async function paymentsTo(publicKey: string): Promise<HorizonPayment[]> {
  const page = await retry(() => server.payments().forAccount(publicKey).order('desc').limit(100).call());
  const out: HorizonPayment[] = [];
  for (const rec of page.records) {
    if (rec.type !== 'payment' || rec.asset_type !== 'native') continue;
    let memo: string | undefined;
    try {
      const tx = await rec.transaction();
      if (tx.memo_type === 'text') memo = tx.memo;
    } catch { /* memo stays undefined; payment simply won't match */ }
    out.push({ from: rec.from, to: rec.to, amount: rec.amount, memo, txHash: rec.transaction_hash });
  }
  return out;
}
