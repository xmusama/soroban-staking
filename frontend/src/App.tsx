import { useEffect, useMemo, useState } from "react";
import {
  getAddress,
  getNetworkDetails,
  isConnected,
  requestAccess,
  signTransaction as freighterSignTransaction,
} from "@stellar/freighter-api";
import { Client, networks } from "./contracts/staking/src";
import type {
  ClaimReceipt,
  StakePosition,
  StakeQuote,
  StakeStatus,
  StakingPool,
} from "./contracts/staking/src";

const RPC_URL = "https://soroban-testnet.stellar.org";
const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FALLBACK_SOURCE = "GDAPHLGQZT5G3H3MVOYB6RDU26DMPI7TJISGZK4323PKA5CHSF247B7M";
const XLM_SCALE = 10_000_000n;

type PoolId = 1 | 2 | 3;
type DurationDays = 1 | 3 | 5;

const POOLS: Record<PoolId, { title: string; tone: string; apyBps: number }> = {
  1: { title: "Stable Pool", tone: "Paling aman", apyBps: 400 },
  2: { title: "Balanced Pool", tone: "Tengah-tengah", apyBps: 600 },
  3: { title: "Boost Pool", tone: "Reward terbesar", apyBps: 800 },
};

function toContractAmount(value: string): bigint {
  if (!/^\d*(\.\d*)?$/.test(value.trim())) return 0n;
  const [whole = "0", fraction = ""] = value.trim().split(".");
  const normalizedFraction = `${fraction}0000000`.slice(0, 7);
  return BigInt(whole || "0") * XLM_SCALE + BigInt(normalizedFraction || "0");
}

function shortAddress(address: string) {
  return `${address.slice(0, 8)}...${address.slice(-8)}`;
}

function asXlm(value?: bigint | number | string) {
  if (value === undefined || value === null) return "-";
  const raw = BigInt(value);
  const sign = raw < 0n ? "-" : "";
  const absolute = raw < 0n ? -raw : raw;
  const whole = absolute / XLM_SCALE;
  const fraction = (absolute % XLM_SCALE).toString().padStart(7, "0");
  const trimmedFraction = fraction.replace(/0+$/, "");
  return `${sign}${whole.toString()}${trimmedFraction ? `.${trimmedFraction}` : ""} XLM`;
}

function bps(value: bigint | number) {
  return `${Number(value) / 100}% APY`;
}

function localReward(amount: string, poolId: PoolId, durationDays: DurationDays) {
  const principal = toContractAmount(amount);
  return (principal * BigInt(POOLS[poolId].apyBps) * BigInt(durationDays)) / 365n / 10000n;
}

export default function App() {
  const [address, setAddress] = useState("");
  const [network, setNetwork] = useState("");
  const [walletBalance, setWalletBalance] = useState("");
  const [amount, setAmount] = useState("10000");
  const [poolId, setPoolId] = useState<PoolId>(3);
  const [durationDays, setDurationDays] = useState<DurationDays>(5);
  const [quote, setQuote] = useState<StakeQuote | null>(null);
  const [pool, setPool] = useState<StakingPool | null>(null);
  const [position, setPosition] = useState<StakePosition | null>(null);
  const [status, setStatus] = useState<StakeStatus | null>(null);
  const [lastClaim, setLastClaim] = useState<ClaimReceipt | null>(null);
  const [message, setMessage] = useState("Ready to stake on Testnet.");
  const [busy, setBusy] = useState("");

  const source = address || FALLBACK_SOURCE;
  const client = useMemo(
    () =>
      new Client({
        ...networks.testnet,
        rpcUrl: RPC_URL,
        publicKey: source,
        signTransaction: freighterSignTransaction,
      }),
    [source],
  );

  const wrongNetwork = network && !network.toLowerCase().includes("test");
  const canTransact = Boolean(address) && !wrongNetwork;
  const instantReward = localReward(amount, poolId, durationDays);
  const contractAmount = toContractAmount(amount);

  async function run<T>(label: string, action: () => Promise<T>) {
    setBusy(label);
    try {
      const output = await action();
      setMessage(`${label} completed.`);
      return output;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMessage(message);
      return null;
    } finally {
      setBusy("");
    }
  }

  async function fetchWalletBalance(walletAddress: string) {
    const response = await fetch(`${HORIZON_URL}/accounts/${walletAddress}`);
    if (!response.ok) {
      setWalletBalance("");
      return "";
    }

    const account = await response.json();
    const nativeBalance = account.balances?.find(
      (balance: { asset_type: string }) => balance.asset_type === "native",
    );
    const balance = nativeBalance?.balance || "";
    setWalletBalance(balance);
    return balance;
  }

  function requireWallet() {
    if (!address) throw new Error("Connect Freighter dulu.");
    if (wrongNetwork) throw new Error("Pindahkan Freighter ke Testnet dulu.");
  }

  async function submit<T>(
    label: string,
    build: () => Promise<{ signAndSend: Function }>,
    onResult?: (result: T | null) => void,
  ) {
    return run(label, async () => {
      requireWallet();
      const tx = await build();
      const sent = await tx.signAndSend({ signTransaction: freighterSignTransaction });
      const result = (sent.result ?? null) as T | null;
      onResult?.(result);
      return {
        result,
        txHash: sent.sendTransactionResponse?.hash,
        status: sent.getTransactionResponse?.status,
      };
    });
  }

  async function connectWallet() {
    await run("Connect wallet", async () => {
      const connected = await isConnected();
      if (!connected.isConnected) throw new Error("Freighter belum terpasang atau aktif.");

      const access = await requestAccess();
      if (access.error) throw new Error(access.error.message);

      const details = await getNetworkDetails();
      if (details.error) throw new Error(details.error.message);

      setAddress(access.address);
      setNetwork(details.network || "Unknown");
      const balance = await fetchWalletBalance(access.address);

      return {
        wallet: access.address,
        balance,
        network: details.network,
        requiredNetwork: "Testnet",
      };
    });
  }

  async function refreshWallet() {
    await run("Refresh wallet", async () => {
      const account = await getAddress();
      if (account.error) throw new Error(account.error.message);

      const details = await getNetworkDetails();
      if (details.error) throw new Error(details.error.message);

      setAddress(account.address);
      setNetwork(details.network || "Unknown");
      const balance = await fetchWalletBalance(account.address);
      return { wallet: account.address, balance, network: details.network };
    });
  }

  async function refreshQuote() {
    const nextQuote = await run("Ambil estimasi dari contract", async () => {
      const [quoteTx, poolTx] = await Promise.all([
        client.quote_stake({
          pool_id: poolId,
          amount: contractAmount,
          duration_days: durationDays,
        }),
        client.get_pool({ pool_id: poolId }),
      ]);
      setPool(poolTx.result);
      return quoteTx.result;
    });
    if (nextQuote) setQuote(nextQuote as StakeQuote);
  }

  async function stakeNow() {
    await submit<StakePosition>(
      "Stake ke pool",
      () =>
        client.stake(
          {
            user: address,
            pool_id: poolId,
            amount: contractAmount,
            duration_days: durationDays,
          },
          { publicKey: address },
        ),
      (nextPosition) => {
        setPosition(nextPosition);
        setLastClaim(null);
      },
    );
    await refreshStatus();
    if (address) await fetchWalletBalance(address);
  }

  async function loadPosition() {
    requireWallet();
    const loaded = await run("Load staking saya", async () => {
      const tx = await client.get_position({ user: address });
      return tx.result;
    });
    if (loaded) setPosition(loaded as StakePosition);
    await refreshStatus();
  }

  async function refreshStatus() {
    if (!address) return;
    const loaded = await run("Refresh reward", async () => {
      const tx = await client.get_stake_status({ user: address });
      return tx.result;
    });
    if (loaded) setStatus(loaded as StakeStatus);
  }

  async function claimReward() {
    await submit<ClaimReceipt>(
      "Claim reward",
      () => client.claim_reward({ user: address }, { publicKey: address }),
      (receipt) => {
        if (receipt) setLastClaim(receipt);
      },
    );
    await refreshStatus();
  }

  useEffect(() => {
    refreshQuote();
  }, [poolId, durationDays, amount]);

  useEffect(() => {
    if (!address) return;
    refreshStatus();
    const timer = window.setInterval(refreshStatus, 60_000);
    return () => window.clearInterval(timer);
  }, [address]);

  return (
    <main className="shell">
      <section className="topbar">
        <div>
          <h1>Earn XLM</h1>
          <p>Simple staking simulator on Stellar Testnet. Rewards update every minute.</p>
        </div>
        <div className="wallet">
          <span className={address ? "status live" : "status"} />
          <div>
            <strong>{address ? shortAddress(address) : "Wallet belum connect"}</strong>
            <small>{network || "Freighter harus Testnet"}</small>
          </div>
          <button onClick={connectWallet} disabled={!!busy}>
            Connect
          </button>
          <button onClick={refreshWallet} disabled={!!busy}>
            Refresh
          </button>
        </div>
      </section>

      {wrongNetwork && (
        <div className="notice">
          Freighter kamu masih di {network}. Pindahkan ke Testnet agar transaksi tidak
          masuk Mainnet/Public.
        </div>
      )}

      {message && <div className="notice neutral">{busy || message}</div>}

      <section className="market-strip">
        <div>
          <span>Wallet Balance</span>
          <strong>{walletBalance ? `${Number(walletBalance).toLocaleString()} XLM` : "-"}</strong>
        </div>
        <div>
          <span>Total Pool Capacity</span>
          <strong>300,000 XLM</strong>
        </div>
        <div>
          <span>Best APY</span>
          <strong>8%</strong>
        </div>
        <div>
          <span>Durations</span>
          <strong>1 / 3 / 5 Days</strong>
        </div>
        <div>
          <span>Network</span>
          <strong>Testnet Only</strong>
        </div>
      </section>

      <section className="staking">
        <div className="main-panel">
          <div className="section-title">
            <h2>Choose a staking product</h2>
            <span>Pick a pool, enter your amount, then stake. No real XLM transfer yet.</span>
          </div>
          <div className="pool-grid">
            {([1, 2, 3] as PoolId[]).map((id) => (
              <button
                className={poolId === id ? "pool-card selected" : "pool-card"}
                key={id}
                onClick={() => setPoolId(id)}
                type="button"
              >
                <span>{POOLS[id].tone}</span>
                <strong>{POOLS[id].title}</strong>
                <b>{bps(POOLS[id].apyBps)}</b>
              </button>
            ))}
          </div>

          <div className="form-grid">
            <label>
              Stake amount
              <span>Type in XLM. Decimals are supported up to 7 places.</span>
              <input value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <label>
              Duration
              <span>Short periods keep testing fast.</span>
              <div className="segments">
                {([1, 3, 5] as DurationDays[]).map((days) => (
                  <button
                    className={durationDays === days ? "selected" : ""}
                    key={days}
                    onClick={() => setDurationDays(days)}
                    type="button"
                  >
                    {days} hari
                  </button>
                ))}
              </div>
            </label>
          </div>

          <div className="actions">
            <button onClick={refreshQuote} disabled={!!busy}>
              Update Estimasi
            </button>
            <button className="primary" onClick={stakeNow} disabled={!!busy || !canTransact}>
              Stake Now
            </button>
            <button onClick={loadPosition} disabled={!!busy || !canTransact}>
              My Stake
            </button>
          </div>
        </div>

        <aside className="summary">
          <span>Estimated Earnings</span>
          <strong>{asXlm(quote?.estimated_reward ?? instantReward)}</strong>
          <dl>
            <div>
              <dt>Pool</dt>
              <dd>{POOLS[poolId].title}</dd>
            </div>
            <div>
              <dt>APY</dt>
              <dd>{bps(quote?.apy_bps ?? POOLS[poolId].apyBps)}</dd>
            </div>
            <div>
              <dt>Total kembali</dt>
              <dd>{asXlm(quote?.total_return ?? contractAmount + instantReward)}</dd>
            </div>
            <div>
              <dt>Sisa kapasitas</dt>
              <dd>{asXlm(quote?.remaining_capacity ?? pool?.capacity)}</dd>
            </div>
          </dl>
        </aside>
      </section>

      <section className="position">
        <div className="panel">
          <div className="section-title">
            <h2>Staking Aktif</h2>
            <span>Accrued reward is refreshed automatically every 1 minute.</span>
          </div>
          {status || position ? (
            <>
              <dl className="facts">
                <div>
                  <dt>Pool</dt>
                  <dd>{POOLS[(status?.pool_id ?? position?.pool_id ?? 1) as PoolId].title}</dd>
                </div>
                <div>
                  <dt>Nominal</dt>
                  <dd>{asXlm(status?.amount ?? position?.amount)}</dd>
                </div>
                <div>
                  <dt>Reward berjalan</dt>
                  <dd>{asXlm(status?.accrued_reward)}</dd>
                </div>
                <div>
                  <dt>Bisa di-claim</dt>
                  <dd>{asXlm(status?.claimable_reward)}</dd>
                </div>
              </dl>
              <div className="progress">
                <span style={{ width: `${Number(status?.progress_bps ?? 0) / 100}%` }} />
              </div>
              <div className="actions">
                <button onClick={refreshStatus} disabled={!!busy || !address}>
                  Refresh Reward
                </button>
                <button
                  className="primary"
                  onClick={claimReward}
                  disabled={!!busy || !canTransact || Boolean(status?.claimed)}
                >
                  Claim Reward
                </button>
              </div>
            </>
          ) : (
            <p className="muted">
              Belum ada staking yang dimuat. Setelah stake, posisi kamu akan muncul di sini.
            </p>
          )}
        </div>

        {lastClaim && (
          <div className="panel">
            <h2>Claim Terakhir</h2>
            <dl className="facts">
              <div>
                <dt>Principal</dt>
                <dd>{asXlm(lastClaim.principal)}</dd>
              </div>
              <div>
                <dt>Reward</dt>
                <dd>{asXlm(lastClaim.reward_claimed)}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{asXlm(lastClaim.total_claimed)}</dd>
              </div>
            </dl>
          </div>
        )}
      </section>

    </main>
  );
}
