# soroban-staking

`soroban-staking` is a simple Stellar Testnet staking prototype built with Soroban smart contracts and a small React frontend.

The goal is not to build a full production staking protocol yet. The goal is to make the staking flow easy to understand:

1. Connect a Freighter wallet on Testnet.
2. See your Testnet XLM balance.
3. Choose one of three staking pools.
4. Enter an XLM amount.
5. Pick 1, 3, or 5 days.
6. See estimated earnings.
7. Stake, watch reward progress, and claim a mock reward.

## Vision

Make on-chain staking easier for beginners to understand.

The app should feel like a simplified Bybit/Binance Earn screen, but backed by a small Soroban contract that is easy to read, test, and extend.

## Mission

- Keep the staking UX simple.
- Use Testnet first, not Mainnet.
- Show clear APY, duration, capacity, and estimated reward.
- Avoid hiding important prototype limits.
- Keep the contract small enough for Soroban Studio and unit testing.

## Why This App Exists

Yield routing was too abstract for an early prototype. Staking is easier to explain:

- User chooses a pool.
- User chooses an amount.
- User chooses a lock period.
- Contract stores the staking position.
- Contract calculates reward progress over time.
- User claims the mock reward.

This makes the demo easier for beginners, reviewers, and future contributors.

## Important Prototype Note

This app currently uses **mock staking accounting**.

It does:

- Store staking pools on-chain.
- Store a user's staking position on-chain.
- Calculate estimated and accrued reward.
- Let the user claim the mock reward receipt.
- Display decimals using Stellar-style fixed-point units.

It does not yet:

- Transfer real XLM into the contract.
- Transfer real XLM reward back to the wallet.
- Custody tokens.
- Implement production staking or validator delegation.

So when you click **Claim Reward**, the app returns a claim receipt from the contract, including decimal reward values, but your Freighter wallet balance does not increase from that claim yet.

## Testnet Contract

Current deployed Testnet contract:

```text
CDQPO47LHX2WDP2RLSGY7KQTSCVUW7B63SD7D6R733HZRGZTBM7L2DPW
```

Stellar Lab:

```text
https://lab.stellar.org/r/testnet/contract/CDQPO47LHX2WDP2RLSGY7KQTSCVUW7B63SD7D6R733HZRGZTBM7L2DPW
```

## Staking Pools

`init()` creates 3 default pools:

| Pool | ID | APY | Capacity | Minimum Stake |
| --- | ---: | ---: | ---: | ---: |
| Stable Pool | 1 | 4% | 100,000 XLM | 100 XLM |
| Balanced Pool | 2 | 6% | 100,000 XLM | 100 XLM |
| Boost Pool | 3 | 8% | 100,000 XLM | 100 XLM |

## Units And Decimals

The contract uses integer math only.

APY is stored in basis points:

```text
10000 = 100%
400   = 4%
600   = 6%
800   = 8%
```

Amounts are stored with Stellar-style fixed-point units:

```text
1 XLM = 10,000,000 units
100 XLM = 1,000,000,000 units
10,000 XLM = 100,000,000,000 units
```

The frontend lets users type normal XLM amounts like `10000` or `125.5`, then converts them to contract units. Results are converted back to decimal XLM for display.

## Reward Formula

```text
estimated_reward = amount * apy_bps * duration_days / 365 / 10000
total_return = amount + estimated_reward
```

Reward progress is based on ledger movement:

```text
total_ledgers = duration_days * 17280
progress_bps = elapsed_ledgers * 10000 / total_ledgers
accrued_reward = estimated_reward * elapsed_ledgers / total_ledgers
```

Because amounts use 7 decimal fixed-point units, small rewards can be shown per minute without floating point math.

## Project Structure

```text
contracts/staking/src/lib.rs      Soroban contract
contracts/staking/Cargo.toml      Contract package
frontend/                         Vite + React frontend
frontend/src/contracts/staking/   Generated TypeScript contract bindings
```

## Contract API

```rust
init(env: Env)

get_pool(env: Env, pool_id: u32) -> StakingPool

quote_stake(env: Env, pool_id: u32, amount: i128, duration_days: u32) -> StakeQuote

find_best_pool(env: Env, amount: i128, duration_days: u32) -> StakeQuote

stake(env: Env, user: Address, pool_id: u32, amount: i128, duration_days: u32) -> StakePosition

stake_best(env: Env, user: Address, amount: i128, duration_days: u32) -> StakePosition

get_position(env: Env, user: Address) -> StakePosition

get_stake_status(env: Env, user: Address) -> StakeStatus

claim_reward(env: Env, user: Address) -> ClaimReceipt

update_pool(env: Env, pool_id: u32, apy_bps: i128, capacity: i128, min_stake: i128)
```

## Validation

- `pool_id` must be `1`, `2`, or `3`.
- `duration_days` must be `1`, `3`, or `5`.
- `amount` must be greater than `0`.
- `amount` must be at least the pool minimum stake.
- `amount` must fit inside the pool's remaining capacity.
- `apy_bps` must be greater than or equal to `0`.
- `capacity` and `min_stake` must be greater than `0`.

## Run Contract Tests

```bash
cargo test -p soroban-staking
```

The tests cover:

- Initializing 3 staking pools.
- Quoting reward for a valid stake.
- Finding the best pool.
- Staking and updating pool usage.
- Reading a saved position.
- Accruing and claiming mock reward.

## Run Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

Open:

```text
http://localhost:5173/
```

Frontend features:

- Connect Freighter.
- Warn if Freighter is on Mainnet/Public.
- Read wallet balance from Horizon Testnet.
- Show three staking products.
- Show estimated earnings with decimals.
- Send stake transaction through Freighter.
- Load active staking position.
- Refresh reward status every 1 minute.
- Claim mock reward through Freighter.

## How To Test As A Beginner

1. Install Freighter.
2. Switch Freighter network to **Testnet**.
3. Fund your Testnet account with Friendbot:

```text
https://friendbot.stellar.org/
```

4. Run the frontend.
5. Click **Connect**.
6. Confirm that wallet balance appears.
7. Pick **Boost Pool**.
8. Enter `10000`.
9. Pick `5 hari`.
10. Check **Estimated Earnings**.
11. Click **Stake Now** and approve in Freighter.
12. Wait at least 1 minute or click **Refresh Reward**.
13. Click **Claim Reward**.

The claim receipt can include decimal XLM values. Wallet balance will not increase yet because token transfer is intentionally not implemented in this prototype.

## Testnet XLM

Testnet XLM is free and has no real monetary value. You can fund accounts from Friendbot for testing. Testnet limits, resets, and faucet availability can change, so do not treat Testnet balances as permanent.

## Example CLI Calls

Initialize pools:

```bash
stellar contract invoke \
  --id CDQPO47LHX2WDP2RLSGY7KQTSCVUW7B63SD7D6R733HZRGZTBM7L2DPW \
  --source-account yield-router-deployer \
  --network testnet \
  -- init
```

Quote staking reward for 10,000 XLM in contract units:

```bash
stellar contract invoke \
  --id CDQPO47LHX2WDP2RLSGY7KQTSCVUW7B63SD7D6R733HZRGZTBM7L2DPW \
  --source-account yield-router-deployer \
  --network testnet \
  -- quote_stake \
  --pool_id 3 \
  --amount 100000000000 \
  --duration_days 5
```

Example result:

```json
{
  "amount": "100000000000",
  "apy_bps": "800",
  "duration_days": 5,
  "estimated_reward": "109589041",
  "pool_id": 3,
  "remaining_capacity": "1000000000000",
  "total_return": "100109589041"
}
```

In the frontend, this displays roughly:

```text
Stake amount: 10,000 XLM
Estimated reward: 10.9589041 XLM
Total return: 10,010.9589041 XLM
```

## Next Steps

Good production-oriented follow-ups:

- Add real Stellar Asset Contract transfer.
- Add unstake flow.
- Support multiple positions per wallet.
- Add admin authorization for pool updates.
- Add event logs for stake and claim.
- Add clearer error handling instead of simple panics.
