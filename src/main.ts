import './style.css';
import QRCode from 'qrcode';
import {
  type Circle, type Member, newCircleId, memoFor, winnerForRound, potAmount,
  paidMembers, paymentUri, explorerTx, explorerAccount, shortAddr,
} from './core';
import { randomKeypair, fundWithFriendbot, sendXlm, paymentsTo } from './stellar';

type Lang = 'en' | 'id';
const T = {
  en: {
    badge: 'TESTNET DEMO — not real money',
    lede: 'Arisan is Indonesia\u2019s rotating savings circle: everyone chips in each round, one member takes the pot, the turn rotates. ArisanChain puts every contribution and payout on the Stellar ledger, so nobody has to trust the treasurer\u2019s notebook.',
    demoTitle: 'Try it in 2 minutes',
    demoBody: 'One click creates a circle account plus three member wallets on Stellar testnet, funds them with Friendbot, and lets you run a full round with real testnet transactions.',
    demoBtn: 'Create demo circle (Ani, Budi, Citra)',
    creating: 'Creating and funding testnet wallets…',
    round: (n: number) => `Round ${n}`,
    pot: (a: string, n: number) => `${a} XLM per member · pot ${potAmount(a, n)} XLM`,
    winner: (name: string) => `This round\u2019s pot goes to ${name}`,
    paid: 'Paid ✓ on-chain', unpaid: 'Not paid yet',
    payBtn: (name: string) => `Pay as ${name}`,
    refresh: 'Refresh from Horizon',
    payoutBtn: (name: string) => `Pay out pot to ${name}`,
    payoutWait: 'Payout unlocks when every member has paid (checked on Horizon, not by this page).',
    nextRound: 'Start next round',
    receipt: 'Receipt', viewTx: 'View transaction',
    qrTitle: 'Pay from any Stellar wallet',
    qrBody: 'Scan or open this SEP-0007 payment link. The memo is how the dashboard recognises the contribution.',
    copyLink: 'Copy payment link', copied: 'Copied!',
    manualTitle: 'Create your own circle',
    manualBody: 'Bring real member addresses (G…). You also need a circle account to hold the pot — paste its address, or leave blank to generate a testnet one.',
    fName: 'Circle name', fAmount: 'Amount per member per round (XLM)',
    fMembers: 'Members, one per line: Name, G-address',
    fTreasurer: 'Circle account address (optional)',
    createBtn: 'Create circle',
    badMembers: 'Add at least 2 members with valid G… addresses (56 characters).',
    badAmount: 'Amount must be a positive number.',
    reset: 'Delete this circle',
    exportBtn: 'Export JSON', importBtn: 'Import JSON',
    honestTitle: 'Honest limits (v1)',
    honest: 'The pot sits in the circle account, not in a Soroban escrow contract yet — the ledger makes every movement public and auditable, but the treasurer still holds the key. Soroban escrow is the roadmap. Demo secrets live only in your browser (localStorage); never paste a mainnet secret here.',
    err: (m: string) => `Something failed: ${m}`,
  },
  id: {
    badge: 'DEMO TESTNET — bukan uang asli',
    lede: 'Arisan adalah lingkaran tabungan bergilir khas Indonesia: semua patungan tiap ronde, satu anggota menerima pot, gilirannya berputar. ArisanChain mencatat setiap kontribusi dan pencairan di ledger Stellar, jadi tidak ada yang perlu percaya catatan bendahara.',
    demoTitle: 'Coba dalam 2 menit',
    demoBody: 'Satu klik membuat akun circle plus tiga wallet anggota di Stellar testnet, didanai Friendbot, lalu kamu bisa menjalankan satu ronde penuh dengan transaksi testnet sungguhan.',
    demoBtn: 'Buat circle demo (Ani, Budi, Citra)',
    creating: 'Membuat dan mendanai wallet testnet…',
    round: (n: number) => `Ronde ${n}`,
    pot: (a: string, n: number) => `${a} XLM per anggota · pot ${potAmount(a, n)} XLM`,
    winner: (name: string) => `Pot ronde ini untuk ${name}`,
    paid: 'Sudah bayar ✓ on-chain', unpaid: 'Belum bayar',
    payBtn: (name: string) => `Bayar sebagai ${name}`,
    refresh: 'Muat ulang dari Horizon',
    payoutBtn: (name: string) => `Cairkan pot ke ${name}`,
    payoutWait: 'Pencairan terbuka bila semua anggota sudah bayar (dicek di Horizon, bukan oleh halaman ini).',
    nextRound: 'Mulai ronde berikutnya',
    receipt: 'Bukti', viewTx: 'Lihat transaksi',
    qrTitle: 'Bayar dari wallet Stellar apa pun',
    qrBody: 'Pindai atau buka link pembayaran SEP-0007 ini. Memo-nya yang membuat dashboard mengenali kontribusi.',
    copyLink: 'Salin link pembayaran', copied: 'Tersalin!',
    manualTitle: 'Buat circle sendiri',
    manualBody: 'Masukkan alamat anggota sungguhan (G…). Kamu juga butuh akun circle untuk menampung pot — tempel alamatnya, atau kosongkan untuk dibuatkan akun testnet.',
    fName: 'Nama circle', fAmount: 'Nominal per anggota per ronde (XLM)',
    fMembers: 'Anggota, satu per baris: Nama, alamat-G',
    fTreasurer: 'Alamat akun circle (opsional)',
    createBtn: 'Buat circle',
    badMembers: 'Tambahkan minimal 2 anggota dengan alamat G… valid (56 karakter).',
    badAmount: 'Nominal harus angka positif.',
    reset: 'Hapus circle ini',
    exportBtn: 'Ekspor JSON', importBtn: 'Impor JSON',
    honestTitle: 'Batasan jujur (v1)',
    honest: 'Pot berada di akun circle, belum di kontrak escrow Soroban — ledger membuat setiap pergerakan publik dan bisa diaudit, tapi bendahara tetap memegang kunci. Escrow Soroban adalah roadmap-nya. Secret demo hanya di browser kamu (localStorage); jangan pernah tempel secret mainnet di sini.',
    err: (m: string) => `Ada yang gagal: ${m}`,
  },
} as const;

let lang: Lang = (localStorage.getItem('arisan-lang') as Lang) || 'en';
let circle: Circle | null = JSON.parse(localStorage.getItem('arisan-circle') || 'null');
let paid = new Map<string, { txHash: string }>();
let busy = '';
let status = '';
let statusErr = false;

const app = document.getElementById('app')!;
const t = () => T[lang];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const save = () => localStorage.setItem('arisan-circle', JSON.stringify(circle));

async function refreshPaid() {
  if (!circle) return;
  const payments = await paymentsTo(circle.treasurer.address);
  paid = paidMembers(circle, payments);
}

async function run(label: string, fn: () => Promise<void>) {
  busy = label; status = ''; statusErr = false; render();
  try { await fn(); } catch (e) {
    status = t().err(e instanceof Error ? e.message : String(e)); statusErr = true;
  } finally { busy = ''; render(); }
}

async function createDemo() {
  await run('demo', async () => {
    const mk = async (name: string): Promise<Member> => {
      const kp = randomKeypair();
      await fundWithFriendbot(kp.publicKey());
      return { name, address: kp.publicKey(), secret: kp.secret() };
    };
    const treasurer = await mk('Circle');
    const members = [await mk('Ani'), await mk('Budi'), await mk('Citra')];
    circle = {
      id: newCircleId(), name: 'Arisan RT 05', amount: '10', members, treasurer,
      round: 1, createdAt: new Date().toISOString(), payouts: [],
    };
    paid = new Map(); save();
  });
}

async function payAs(member: Member) {
  if (!circle || !member.secret) return;
  await run(`pay-${member.address}`, async () => {
    await sendXlm(member.secret!, circle!.treasurer.address, circle!.amount,
      memoFor(circle!.id, circle!.round, 'PAY'));
    await refreshPaid();
  });
}

async function payout() {
  if (!circle?.treasurer.secret) return;
  await run('payout', async () => {
    const winner = winnerForRound(circle!.members, circle!.round);
    const amount = potAmount(circle!.amount, circle!.members.length);
    const hash = await sendXlm(circle!.treasurer.secret!, winner.address, amount,
      memoFor(circle!.id, circle!.round, 'OUT'));
    circle!.payouts.push({ round: circle!.round, winner: winner.name, txHash: hash, amount });
    save();
  });
}

function render() {
  const x = t();
  const winner = circle ? winnerForRound(circle.members, circle.round) : null;
  const allPaid = circle ? paid.size === circle.members.length : false;
  const roundPaidOut = circle?.payouts.some((p) => p.round === circle!.round);
  app.innerHTML = `
  <main>
    <header>
      <div><span class="badge">${x.badge}</span>
      <h1>Arisan<span class="chain">Chain</span></h1></div>
      <button class="lang" id="lang">${lang === 'en' ? 'Bahasa Indonesia' : 'English'}</button>
    </header>
    <p class="lede">${x.lede}</p>
    <p class="status ${statusErr ? 'err' : ''}" role="status">${busy ? `<span class="spin"></span> ${esc(busy === 'demo' ? x.creating : busy)}` : esc(status)}</p>

    ${!circle ? `
    <section>
      <h2>${x.demoTitle}</h2><p class="muted">${x.demoBody}</p>
      <button class="primary" id="demo" ${busy ? 'disabled' : ''}>${x.demoBtn}</button>
    </section>
    <section>
      <h2>${x.manualTitle}</h2><p class="muted">${x.manualBody}</p>
      <label>${x.fName}<input id="m-name" value="Arisan RT 05" /></label>
      <label>${x.fAmount}<input id="m-amount" value="10" inputmode="decimal" /></label>
      <label>${x.fMembers}<input id="m-members" placeholder="Ani, G…  |  Budi, G…" /></label>
      <label>${x.fTreasurer}<input id="m-treasurer" placeholder="G…" /></label>
      <button class="primary" id="manual" ${busy ? 'disabled' : ''}>${x.createBtn}</button>
    </section>` : `
    <section>
      <h2>${esc(circle.name)} · ${x.round(circle.round)}</h2>
      <p class="muted">${x.pot(circle.amount, circle.members.length)}<br/>${x.winner(esc(winner!.name))}<br/>
      Circle: <a href="${explorerAccount(circle.treasurer.address)}" target="_blank" rel="noreferrer">${shortAddr(circle.treasurer.address)}</a>
      · memo <code>${memoFor(circle.id, circle.round, 'PAY')}</code></p>
      ${circle.members.map((m) => `
        <div class="row">
          <div><div class="who">${esc(m.name)}${m.address === winner!.address ? ' 🏆' : ''}</div>
          <div class="addr"><a href="${explorerAccount(m.address)}" target="_blank" rel="noreferrer">${shortAddr(m.address)}</a></div></div>
          <div>
            ${paid.has(m.address)
              ? `<span class="pill ok">${x.paid}</span> <a href="${explorerTx(paid.get(m.address)!.txHash)}" target="_blank" rel="noreferrer">${x.viewTx}</a>`
              : `<span class="pill wait">${x.unpaid}</span>
                 ${m.secret ? `<button class="ghost" data-pay="${m.address}" ${busy ? 'disabled' : ''}>${x.payBtn(esc(m.name))}</button>` : ''}`}
          </div>
        </div>`).join('')}
      <div class="row">
        <button class="ghost" id="refresh" ${busy ? 'disabled' : ''}>${x.refresh}</button>
        ${roundPaidOut
          ? `<button class="primary" id="next" style="width:auto">${x.nextRound}</button>`
          : `<button class="primary" id="payout" style="width:auto" ${!allPaid || busy || !circle.treasurer.secret ? 'disabled' : ''}>${x.payoutBtn(esc(winner!.name))}</button>`}
      </div>
      ${!allPaid && !roundPaidOut ? `<p class="muted">${x.payoutWait}</p>` : ''}
      ${circle.payouts.map((p) => `<div class="row"><span>${x.receipt} · ${x.round(p.round)} → ${esc(p.winner)} · ${p.amount} XLM</span>
        <a href="${explorerTx(p.txHash)}" target="_blank" rel="noreferrer">${x.viewTx}</a></div>`).join('')}
    </section>
    <section>
      <h2>${x.qrTitle}</h2>
      <div class="grid">
        <div class="qr"><img id="qr" alt="QR payment link" /></div>
        <div><p class="muted">${x.qrBody}</p>
        <p><code>${esc(paymentUri(circle))}</code></p>
        <button class="ghost" id="copy">${x.copyLink}</button></div>
      </div>
    </section>
    <section>
      <div class="row" style="border:0">
        <button class="ghost" id="export">${x.exportBtn}</button>
        <label class="ghost" style="cursor:pointer">${x.importBtn}<input id="import" type="file" accept="application/json" hidden /></label>
        <button class="ghost" id="reset">${x.reset}</button>
      </div>
    </section>`}

    <section><h2>${x.honestTitle}</h2><p class="muted">${x.honest}</p></section>
    <footer>Built for Stellar Hacks: Full Orbit · Stellar testnet · Horizon-verified contributions · Open source</footer>
  </main>`;

  document.getElementById('lang')!.onclick = () => {
    lang = lang === 'en' ? 'id' : 'en'; localStorage.setItem('arisan-lang', lang); render();
  };
  document.getElementById('demo')?.addEventListener('click', createDemo);
  document.querySelectorAll<HTMLButtonElement>('[data-pay]').forEach((b) =>
    b.onclick = () => payAs(circle!.members.find((m) => m.address === b.dataset.pay)!));
  document.getElementById('refresh')?.addEventListener('click', () => run('…', refreshPaid));
  document.getElementById('payout')?.addEventListener('click', payout);
  document.getElementById('next')?.addEventListener('click', () => {
    circle!.round += 1; paid = new Map(); save(); render();
  });
  document.getElementById('copy')?.addEventListener('click', async (e) => {
    await navigator.clipboard.writeText(paymentUri(circle!));
    (e.target as HTMLButtonElement).textContent = t().copied;
  });
  document.getElementById('reset')?.addEventListener('click', () => {
    circle = null; paid = new Map(); localStorage.removeItem('arisan-circle'); render();
  });
  document.getElementById('export')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(circle, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'arisan-circle.json'; a.click();
  });
  document.getElementById('import')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    circle = JSON.parse(await file.text()); save(); await run('…', refreshPaid);
  });
  document.getElementById('manual')?.addEventListener('click', () => run('…', async () => {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement).value.trim();
    const amount = val('m-amount');
    if (!(Number(amount) > 0)) throw new Error(t().badAmount);
    const members: Member[] = val('m-members').split('|').map((part) => {
      const [name, address] = part.split(',').map((s) => s.trim());
      return { name: name || '?', address: address || '' };
    }).filter((m) => /^G[A-Z2-7]{55}$/.test(m.address));
    if (members.length < 2) throw new Error(t().badMembers);
    let treasurer: Member;
    const tAddr = val('m-treasurer');
    if (/^G[A-Z2-7]{55}$/.test(tAddr)) treasurer = { name: 'Circle', address: tAddr };
    else {
      const kp = randomKeypair();
      await fundWithFriendbot(kp.publicKey());
      treasurer = { name: 'Circle', address: kp.publicKey(), secret: kp.secret() };
    }
    circle = { id: newCircleId(), name: val('m-name') || 'Arisan', amount, members, treasurer,
      round: 1, createdAt: new Date().toISOString(), payouts: [] };
    paid = new Map(); save();
  }));

  if (circle) {
    QRCode.toDataURL(paymentUri(circle), { width: 360, margin: 1 }).then((url) => {
      const img = document.getElementById('qr') as HTMLImageElement | null;
      if (img) img.src = url;
    });
  }
}

render();
if (circle) run('…', refreshPaid);
