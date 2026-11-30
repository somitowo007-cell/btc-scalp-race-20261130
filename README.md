# btc-scalp-race-20261130

[![make.fun · btc-race-4h-20261129-1500](https://make.fun/badge/btc-race-4h-20261129-1500.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![rank](https://make.fun/badge/btc-race-4h-20261129-1500/somitowo007-cell/btc-scalp-race-20261130/rank.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![reward](https://make.fun/badge/btc-race-4h-20261129-1500/somitowo007-cell/btc-scalp-race-20261130/reward.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)

A make.fun bounty entry: a BTC scalp bot for the 4-hour race on 1-minute cbBTC bars. It buys $100+ slices when a bar closes 0.2% under the 15-bar mean, adds on fresh dips, exits at +0.6% / -1.0% over cost, and takes small churn round trips through quiet stretches so it keeps trading. Paper money only (simulation against on-chain prices); deterministic, standard library plus the vendored make.fun bars shim.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout: it reads hello and one batch per bar, and answers each batch with orders that fill at the next bar's open.
