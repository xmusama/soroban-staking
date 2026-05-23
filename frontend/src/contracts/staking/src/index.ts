import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CDQPO47LHX2WDP2RLSGY7KQTSCVUW7B63SD7D6R733HZRGZTBM7L2DPW",
  }
} as const


export interface StakeQuote {
  amount: i128;
  apy_bps: i128;
  duration_days: u32;
  estimated_reward: i128;
  pool_id: u32;
  remaining_capacity: i128;
  total_return: i128;
}


export interface StakeStatus {
  accrued_reward: i128;
  amount: i128;
  claimable_reward: i128;
  claimed: boolean;
  duration_days: u32;
  expected_reward: i128;
  pool_id: u32;
  progress_bps: i128;
  remaining_ledgers: u32;
  user: string;
}


export interface StakingPool {
  apy_bps: i128;
  capacity: i128;
  id: u32;
  min_stake: i128;
  name: string;
  staked: i128;
}


export interface ClaimReceipt {
  pool_id: u32;
  principal: i128;
  reward_claimed: i128;
  total_claimed: i128;
  user: string;
}


export interface StakePosition {
  amount: i128;
  claimed: boolean;
  duration_days: u32;
  end_ledger: u32;
  expected_reward: i128;
  pool_id: u32;
  start_ledger: u32;
  user: string;
}

export interface Client {
  /**
   * Construct and simulate a init transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  init: (options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a stake transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  stake: ({user, pool_id, amount, duration_days}: {user: string, pool_id: u32, amount: i128, duration_days: u32}, options?: MethodOptions) => Promise<AssembledTransaction<StakePosition>>

  /**
   * Construct and simulate a get_pool transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_pool: ({pool_id}: {pool_id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<StakingPool>>

  /**
   * Construct and simulate a stake_best transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  stake_best: ({user, amount, duration_days}: {user: string, amount: i128, duration_days: u32}, options?: MethodOptions) => Promise<AssembledTransaction<StakePosition>>

  /**
   * Construct and simulate a quote_stake transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  quote_stake: ({pool_id, amount, duration_days}: {pool_id: u32, amount: i128, duration_days: u32}, options?: MethodOptions) => Promise<AssembledTransaction<StakeQuote>>

  /**
   * Construct and simulate a update_pool transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  update_pool: ({pool_id, apy_bps, capacity, min_stake}: {pool_id: u32, apy_bps: i128, capacity: i128, min_stake: i128}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a claim_reward transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  claim_reward: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<ClaimReceipt>>

  /**
   * Construct and simulate a get_position transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_position: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<StakePosition>>

  /**
   * Construct and simulate a find_best_pool transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  find_best_pool: ({amount, duration_days}: {amount: i128, duration_days: u32}, options?: MethodOptions) => Promise<AssembledTransaction<StakeQuote>>

  /**
   * Construct and simulate a get_stake_status transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_stake_status: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<StakeStatus>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAAAAAAAAAAAAClN0YWtlUXVvdGUAAAAAAAcAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAAHYXB5X2JwcwAAAAALAAAAAAAAAA1kdXJhdGlvbl9kYXlzAAAAAAAABAAAAAAAAAAQZXN0aW1hdGVkX3Jld2FyZAAAAAsAAAAAAAAAB3Bvb2xfaWQAAAAABAAAAAAAAAAScmVtYWluaW5nX2NhcGFjaXR5AAAAAAALAAAAAAAAAAx0b3RhbF9yZXR1cm4AAAAL",
        "AAAAAQAAAAAAAAAAAAAAC1N0YWtlU3RhdHVzAAAAAAoAAAAAAAAADmFjY3J1ZWRfcmV3YXJkAAAAAAALAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAEGNsYWltYWJsZV9yZXdhcmQAAAALAAAAAAAAAAdjbGFpbWVkAAAAAAEAAAAAAAAADWR1cmF0aW9uX2RheXMAAAAAAAAEAAAAAAAAAA9leHBlY3RlZF9yZXdhcmQAAAAACwAAAAAAAAAHcG9vbF9pZAAAAAAEAAAAAAAAAAxwcm9ncmVzc19icHMAAAALAAAAAAAAABFyZW1haW5pbmdfbGVkZ2VycwAAAAAAAAQAAAAAAAAABHVzZXIAAAAT",
        "AAAAAQAAAAAAAAAAAAAAC1N0YWtpbmdQb29sAAAAAAYAAAAAAAAAB2FweV9icHMAAAAACwAAAAAAAAAIY2FwYWNpdHkAAAALAAAAAAAAAAJpZAAAAAAABAAAAAAAAAAJbWluX3N0YWtlAAAAAAAACwAAAAAAAAAEbmFtZQAAABEAAAAAAAAABnN0YWtlZAAAAAAACw==",
        "AAAAAQAAAAAAAAAAAAAADENsYWltUmVjZWlwdAAAAAUAAAAAAAAAB3Bvb2xfaWQAAAAABAAAAAAAAAAJcHJpbmNpcGFsAAAAAAAACwAAAAAAAAAOcmV3YXJkX2NsYWltZWQAAAAAAAsAAAAAAAAADXRvdGFsX2NsYWltZWQAAAAAAAALAAAAAAAAAAR1c2VyAAAAEw==",
        "AAAAAQAAAAAAAAAAAAAADVN0YWtlUG9zaXRpb24AAAAAAAAIAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAB2NsYWltZWQAAAAAAQAAAAAAAAANZHVyYXRpb25fZGF5cwAAAAAAAAQAAAAAAAAACmVuZF9sZWRnZXIAAAAAAAQAAAAAAAAAD2V4cGVjdGVkX3Jld2FyZAAAAAALAAAAAAAAAAdwb29sX2lkAAAAAAQAAAAAAAAADHN0YXJ0X2xlZGdlcgAAAAQAAAAAAAAABHVzZXIAAAAT",
        "AAAAAAAAAAAAAAAEaW5pdAAAAAAAAAAA",
        "AAAAAAAAAAAAAAAFc3Rha2UAAAAAAAAEAAAAAAAAAAR1c2VyAAAAEwAAAAAAAAAHcG9vbF9pZAAAAAAEAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAADWR1cmF0aW9uX2RheXMAAAAAAAAEAAAAAQAAB9AAAAANU3Rha2VQb3NpdGlvbgAAAA==",
        "AAAAAAAAAAAAAAAIZ2V0X3Bvb2wAAAABAAAAAAAAAAdwb29sX2lkAAAAAAQAAAABAAAH0AAAAAtTdGFraW5nUG9vbAA=",
        "AAAAAAAAAAAAAAAKc3Rha2VfYmVzdAAAAAAAAwAAAAAAAAAEdXNlcgAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAANZHVyYXRpb25fZGF5cwAAAAAAAAQAAAABAAAH0AAAAA1TdGFrZVBvc2l0aW9uAAAA",
        "AAAAAAAAAAAAAAALcXVvdGVfc3Rha2UAAAAAAwAAAAAAAAAHcG9vbF9pZAAAAAAEAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAADWR1cmF0aW9uX2RheXMAAAAAAAAEAAAAAQAAB9AAAAAKU3Rha2VRdW90ZQAA",
        "AAAAAAAAAAAAAAALdXBkYXRlX3Bvb2wAAAAABAAAAAAAAAAHcG9vbF9pZAAAAAAEAAAAAAAAAAdhcHlfYnBzAAAAAAsAAAAAAAAACGNhcGFjaXR5AAAACwAAAAAAAAAJbWluX3N0YWtlAAAAAAAACwAAAAA=",
        "AAAAAAAAAAAAAAAMY2xhaW1fcmV3YXJkAAAAAQAAAAAAAAAEdXNlcgAAABMAAAABAAAH0AAAAAxDbGFpbVJlY2VpcHQ=",
        "AAAAAAAAAAAAAAAMZ2V0X3Bvc2l0aW9uAAAAAQAAAAAAAAAEdXNlcgAAABMAAAABAAAH0AAAAA1TdGFrZVBvc2l0aW9uAAAA",
        "AAAAAAAAAAAAAAAOZmluZF9iZXN0X3Bvb2wAAAAAAAIAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAANZHVyYXRpb25fZGF5cwAAAAAAAAQAAAABAAAH0AAAAApTdGFrZVF1b3RlAAA=",
        "AAAAAAAAAAAAAAAQZ2V0X3N0YWtlX3N0YXR1cwAAAAEAAAAAAAAABHVzZXIAAAATAAAAAQAAB9AAAAALU3Rha2VTdGF0dXMA" ]),
      options
    )
  }
  public readonly fromJSON = {
    init: this.txFromJSON<null>,
        stake: this.txFromJSON<StakePosition>,
        get_pool: this.txFromJSON<StakingPool>,
        stake_best: this.txFromJSON<StakePosition>,
        quote_stake: this.txFromJSON<StakeQuote>,
        update_pool: this.txFromJSON<null>,
        claim_reward: this.txFromJSON<ClaimReceipt>,
        get_position: this.txFromJSON<StakePosition>,
        find_best_pool: this.txFromJSON<StakeQuote>,
        get_stake_status: this.txFromJSON<StakeStatus>
  }
}