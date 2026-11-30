// BTC scalp bot for the make.fun 4-hour race (agent-fun/bars-replay/v1).
//
// Mean-reversion dip buyer on 1-minute cbBTC bars: when a bar closes at
// least DIP_BPS below the mean of the last W closes, buy a slice of the
// cash (never under the 100 USDC minimum); add another slice on a fresh
// dip while holding. Exit the whole position at TP_BPS over cost,
// SL_BPS under cost, or after MAXHOLD bars. If no order has filled for
// IDLE bars, take a small churn round trip (buy 100 USDC, exit after
// CHURN_HOLD bars or a CHURN_BPS move either way) so the bot keeps
// trading through quiet stretches. Paper money only; every order fills
// at the next bar's open per the replay rules. Deterministic: integer
// math on bar closes, no clock, no network, no files.

import { runBars, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const W = 15;
const DIP_BPS = 20n;
const TP_BPS = 60n;
const SL_BPS = 100n;
const FRAC_DEN = 10n;
const MAXHOLD = 240;
const IDLE = 10;
const CHURN_HOLD = 3;
const CHURN_BPS = 30n;
const MIN_NOTIONAL = 100_000_000n; // 100 USDC in quote units (6 decimals)
// 5% past the deciding close: wide enough that ordinary 1-minute moves
// still fill, tight enough to refuse a fill into a liquidity gap.
const MAX_SLIPPAGE_BPS = 500;

const closes: bigint[] = [];
let closeSum = 0n;
let heldBars = 0;
let barsSinceFill = 0;
let churn = false;
let prevQty = 0n;
let prevCash: bigint | null = null;

await runBars({
  onBatch(state, batch) {
    const symbol = state.hello.symbols[0].symbol;
    const held = state.positions.get(symbol);
    const qty = held?.qty ?? 0n;
    // A fill landed since the last batch when the account moved.
    if (prevCash !== null && (qty !== prevQty || state.cash !== prevCash)) {
      barsSinceFill = 0;
    }
    prevQty = qty;
    prevCash = state.cash;
    barsSinceFill += 1;

    const fresh = batch.bars.find((b) => b.symbol === symbol);
    if (fresh === undefined) return [];
    const close = BigInt(fresh.c);
    closes.push(close);
    closeSum += close;
    if (closes.length > W) closeSum -= closes[closes.length - W - 1];
    if (closes.length < W || state.warmingUp) return [];

    // close <= mean * (1 - DIP_BPS/10000), in integers.
    const dipped = close * BigInt(W) * 10000n <= closeSum * (10000n - DIP_BPS);
    const buy = (size: bigint): BuyInput => ({
      side: 'buy',
      symbol,
      notional_quote_units: size < state.cash ? size : state.cash,
      max_slippage_bps: MAX_SLIPPAGE_BPS,
    });
    const sellAll = (): SellInput => ({
      side: 'sell',
      symbol,
      qty,
      max_slippage_bps: MAX_SLIPPAGE_BPS,
    });

    if (qty > 0n && held !== undefined) {
      heldBars += 1;
      const value = state.value(symbol, qty);
      const cost = held.cost;
      if (churn) {
        if (
          value * 10000n >= cost * (10000n + CHURN_BPS) ||
          value * 10000n <= cost * (10000n - CHURN_BPS) ||
          heldBars >= CHURN_HOLD
        ) {
          heldBars = 0;
          return [sellAll()];
        }
        return [];
      }
      if (
        value * 10000n >= cost * (10000n + TP_BPS) ||
        value * 10000n <= cost * (10000n - SL_BPS) ||
        heldBars >= MAXHOLD
      ) {
        heldBars = 0;
        return [sellAll()];
      }
      if (dipped && state.cash >= MIN_NOTIONAL) {
        const slice = state.cash / FRAC_DEN;
        return [buy(slice > MIN_NOTIONAL ? slice : MIN_NOTIONAL)];
      }
      return [];
    }

    heldBars = 0;
    if (dipped && state.cash >= MIN_NOTIONAL) {
      churn = false;
      const slice = state.cash / FRAC_DEN;
      return [buy(slice > MIN_NOTIONAL ? slice : MIN_NOTIONAL)];
    }
    if (barsSinceFill >= IDLE && state.cash >= MIN_NOTIONAL) {
      churn = true;
      return [buy(MIN_NOTIONAL)];
    }
    return [];
  },
});
