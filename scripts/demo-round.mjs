// Reproduce a full arisan round on Stellar testnet from the command line:
// node scripts/demo-round.mjs   (prints public addresses + tx hashes only)
import { Horizon, Keypair, TransactionBuilder, Networks, Operation, Asset, Memo, BASE_FEE } from '@stellar/stellar-sdk';
const server = new Horizon.Server('https://horizon-testnet.stellar.org');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, label) {
  let last;
  for (let i = 0; i < 5; i++) { try { return await fn(); } catch (e) { last = e; await sleep(3000 * (i + 1)); } }
  throw new Error(label + ': ' + (last?.message || last));
}
async function fund(pk) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`https://friendbot.stellar.org/?addr=${pk}`);
    if (r.ok) return;
    await sleep(3000 * (i + 1));
  }
  throw new Error('Friendbot failed for ' + pk);
}
async function send(kp, dest, amount, memo) {
  const acct = await retry(() => server.loadAccount(kp.publicKey()), 'loadAccount');
  const tx = new TransactionBuilder(acct, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: dest, asset: Asset.native(), amount }))
    .addMemo(Memo.text(memo)).setTimeout(180).build();
  tx.sign(kp);
  const hash = tx.hash().toString('hex');
  try { return (await server.submitTransaction(tx)).hash; }
  catch (e) {
    // A submit timeout does not mean failure: poll the tx by hash.
    for (let i = 0; i < 12; i++) {
      await sleep(5000);
      try { const rec = await server.transactions().transaction(hash).call(); if (rec.successful) return hash; }
      catch { /* not visible yet */ }
    }
    throw e;
  }
}
const circle = Keypair.random();
const members = ['Ani', 'Budi', 'Citra'].map((name) => ({ name, kp: Keypair.random() }));
await fund(circle.publicKey());
for (const m of members) await fund(m.kp.publicKey());
const hashes = {};
for (const m of members) hashes[`pay_${m.name}`] = await send(m.kp, circle.publicKey(), '10', 'ARISAN:DEMO01:R1:PAY');
hashes.payout_Ani = await send(circle, members[0].kp.publicKey(), '30', 'ARISAN:DEMO01:R1:OUT');
console.log(JSON.stringify({
  circle: circle.publicKey(),
  members: members.map((m) => ({ name: m.name, address: m.kp.publicKey() })),
  hashes,
}, null, 2));
