# ArisanChain — transparent arisan on Stellar

**Live demo:** https://tenguu0.github.io/arisan-chain/ (Stellar **testnet** — not real money)

Arisan is Indonesia's rotating savings circle: every member chips in each
round, one member takes the whole pot, and the turn rotates until everyone
has received it once. Millions of people run arisan on trust and a
treasurer's notebook — and disputes start exactly there: *who already paid?
Did the pot really go out?*

ArisanChain moves the proof onto the Stellar ledger:

- **Contributions are public.** Each member pays the circle account with a
  structured memo (`ARISAN:<circle>:R<round>:PAY`). The dashboard derives
  "who has paid" from Horizon payment records — never from UI claims.
- **Payouts are public.** The pot goes to the round's winner with memo
  `ARISAN:<circle>:R<round>:OUT`, and the receipt links straight to the
  transaction on the explorer.
- **Pay from any wallet.** A SEP-0007 payment link + QR code carries the
  destination, amount and memo, so members can pay from their own Stellar
  wallet instead of trusting a web form.

## Try it (2 minutes, no wallet needed)

Open the live demo and tap **"Create demo circle"**. It creates a circle
account plus three member wallets (Ani, Budi, Citra) on Stellar testnet,
funds them with Friendbot, and lets you pay each contribution and pay out
the pot — every step is a real testnet transaction you can open on the
explorer. English and Bahasa Indonesia are both built in.

## Proof it runs on Stellar testnet

A full round executed on 20 Dec 2026 (circle
`GALJDKWHRLPWQVYCUWMOM5ZVCDOSGBBZLHKGDR7RNS7TL6225UDNIYRU`):

| Step | Transaction |
|---|---|
| Ani contributes 10 XLM | [`d10906ec…976c1`](https://stellar.expert/explorer/testnet/tx/d10906ec8578a8466e23700116be5a93b9d986545b100786fc00c69e2cb976c1) |
| Budi contributes 10 XLM | [`77e1e4b5…fdd82c9a`](https://stellar.expert/explorer/testnet/tx/77e1e4b543a6d946709ad8e7180c38bcf2295f5ee16201f053169320fdd82c9a) |
| Citra contributes 10 XLM | [`0633e097…0a0a`](https://stellar.expert/explorer/testnet/tx/0633e097e4d57e54b4a5750b46a8bfaf13b2e78ca8a9b3d79260ff90808a0a0a) |
| Pot of 30 XLM paid out to Ani | [`ee641645…92379`](https://stellar.expert/explorer/testnet/tx/ee6416458bf0a93a760433fd9684b4066c1218a446428ceebbcf90c8b6b92379) |

Testnet resets periodically, so old hashes may disappear. Reproduce a fresh
round any time:

```bash
npm install
node scripts/demo-round.mjs   # prints new public addresses + tx hashes
```

## Run it yourself

```bash
npm install
npm run dev      # local dev server
npm test         # unit tests (rotation, memo, payment matching, pot)
npm run build    # production build to dist/
```

No backend, no API keys, no paid services: a static Vite + TypeScript app
talking to Horizon testnet (`https://horizon-testnet.stellar.org`) via
`@stellar/stellar-sdk`. Circle state lives in `localStorage` with JSON
export/import.

## How it works

- `src/core.ts` — pure logic: winner rotation, memo encode/parse, pot math,
  matching Horizon payments to members, SEP-0007 payment URI. Unit-tested.
- `src/stellar.ts` — Friendbot funding, XLM payments signed in the browser,
  Horizon payment reads, retry + submit-timeout polling by tx hash.
- `src/main.ts` — the UI (EN/ID), demo mode, manual circle creation, QR.

## Honest limits (v1) and roadmap

- The pot sits in the **circle account**, not in a Soroban escrow contract.
  The ledger makes every movement public and auditable, but the treasurer
  still holds that account's key. **Roadmap:** Soroban escrow that releases
  the pot automatically when the round is complete.
- Testnet only in this build. Demo secrets are generated in your browser
  and stored in `localStorage`; **never paste a mainnet secret into it.**
- Member identity is just a name + address; there is no KYC or dispute
  process — arisan groups already know each other, which is the point.

Built solo for **Stellar Hacks: Full Orbit** (Dec 2026). MIT licensed.
