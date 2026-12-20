# ArisanChain — agent notes

- Stellar testnet only. Never add mainnet signing or ask for real secrets.
- Pure logic lives in `src/core.ts` and must stay unit-tested (`npm test`).
- "Who paid" is always derived from Horizon records, never from UI state.
- Memo format is a public contract: `ARISAN:<id6>:R<round>:PAY|OUT` (<=28 bytes).
- No backend, no paid services; static deploy to GitHub Pages.
- UI copy stays bilingual (EN default, ID toggle) in `src/main.ts`.
