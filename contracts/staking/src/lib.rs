#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Address, Env, Symbol};

const LEDGERS_PER_DAY: u32 = 17_280;
const XLM_SCALE: i128 = 10_000_000;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StakingPool {
    pub id: u32,
    pub name: Symbol,
    pub apy_bps: i128,
    pub capacity: i128,
    pub staked: i128,
    pub min_stake: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StakeQuote {
    pub pool_id: u32,
    pub amount: i128,
    pub duration_days: u32,
    pub apy_bps: i128,
    pub estimated_reward: i128,
    pub total_return: i128,
    pub remaining_capacity: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StakePosition {
    pub user: Address,
    pub pool_id: u32,
    pub amount: i128,
    pub duration_days: u32,
    pub expected_reward: i128,
    pub start_ledger: u32,
    pub end_ledger: u32,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StakeStatus {
    pub user: Address,
    pub pool_id: u32,
    pub amount: i128,
    pub duration_days: u32,
    pub expected_reward: i128,
    pub accrued_reward: i128,
    pub claimable_reward: i128,
    pub progress_bps: i128,
    pub remaining_ledgers: u32,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ClaimReceipt {
    pub user: Address,
    pub pool_id: u32,
    pub principal: i128,
    pub reward_claimed: i128,
    pub total_claimed: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Pool(u32),
    Position(Address),
}

#[contract]
pub struct StakingRouterContract;

impl StakingRouterContract {
    fn require_valid_pool_id(pool_id: u32) {
        assert!((1..=3).contains(&pool_id));
    }

    fn require_valid_duration(duration_days: u32) {
        assert!(duration_days == 1 || duration_days == 3 || duration_days == 5);
    }

    fn require_valid_amount(amount: i128) {
        assert!(amount > 0);
    }

    fn require_valid_pool_params(pool_id: u32, apy_bps: i128, capacity: i128, min_stake: i128) {
        Self::require_valid_pool_id(pool_id);
        assert!(apy_bps >= 0);
        assert!(capacity > 0);
        assert!(min_stake > 0);
        assert!(min_stake <= capacity);
    }

    fn pool_name(pool_id: u32) -> Symbol {
        match pool_id {
            1 => symbol_short!("SAFE"),
            2 => symbol_short!("BAL"),
            3 => symbol_short!("BOOST"),
            _ => panic!("invalid pool id"),
        }
    }

    fn write_pool(env: &Env, pool: &StakingPool) {
        env.storage()
            .persistent()
            .set(&DataKey::Pool(pool.id), pool);
    }

    fn read_pool(env: &Env, pool_id: u32) -> StakingPool {
        Self::require_valid_pool_id(pool_id);
        env.storage()
            .persistent()
            .get(&DataKey::Pool(pool_id))
            .unwrap()
    }

    fn calculate_quote(env: &Env, pool_id: u32, amount: i128, duration_days: u32) -> StakeQuote {
        Self::require_valid_amount(amount);
        Self::require_valid_duration(duration_days);

        let pool = Self::read_pool(env, pool_id);
        assert!(amount >= pool.min_stake);

        let remaining_capacity = pool.capacity - pool.staked;
        assert!(amount <= remaining_capacity);

        let estimated_reward = amount * pool.apy_bps * i128::from(duration_days) / 365 / 10000;
        let total_return = amount + estimated_reward;

        StakeQuote {
            pool_id,
            amount,
            duration_days,
            apy_bps: pool.apy_bps,
            estimated_reward,
            total_return,
            remaining_capacity,
        }
    }

    fn save_stake(
        env: &Env,
        user: Address,
        pool_id: u32,
        amount: i128,
        duration_days: u32,
    ) -> StakePosition {
        let quote = Self::calculate_quote(env, pool_id, amount, duration_days);
        let mut pool = Self::read_pool(env, pool_id);
        pool.staked += amount;
        Self::write_pool(env, &pool);

        let start_ledger = env.ledger().sequence();
        let position = StakePosition {
            user: user.clone(),
            pool_id,
            amount,
            duration_days,
            expected_reward: quote.estimated_reward,
            start_ledger,
            end_ledger: start_ledger + (duration_days * LEDGERS_PER_DAY),
            claimed: false,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Position(user), &position);

        position
    }

    fn read_position(env: &Env, user: Address) -> StakePosition {
        env.storage()
            .persistent()
            .get(&DataKey::Position(user))
            .unwrap()
    }

    fn status_from_position(env: &Env, position: StakePosition) -> StakeStatus {
        let now = env.ledger().sequence();
        let elapsed_ledgers = if now > position.start_ledger {
            now - position.start_ledger
        } else {
            0
        };
        let total_ledgers = position.duration_days * LEDGERS_PER_DAY;
        let capped_elapsed = if elapsed_ledgers > total_ledgers {
            total_ledgers
        } else {
            elapsed_ledgers
        };
        let accrued_reward =
            position.expected_reward * i128::from(capped_elapsed) / i128::from(total_ledgers);
        let claimable_reward = if position.claimed { 0 } else { accrued_reward };
        let progress_bps = i128::from(capped_elapsed) * 10000 / i128::from(total_ledgers);
        let remaining_ledgers = total_ledgers - capped_elapsed;

        StakeStatus {
            user: position.user,
            pool_id: position.pool_id,
            amount: position.amount,
            duration_days: position.duration_days,
            expected_reward: position.expected_reward,
            accrued_reward,
            claimable_reward,
            progress_bps,
            remaining_ledgers,
            claimed: position.claimed,
        }
    }

    fn set_pool(env: &Env, pool_id: u32, apy_bps: i128, capacity: i128, min_stake: i128) {
        Self::require_valid_pool_params(pool_id, apy_bps, capacity, min_stake);

        let current_staked = env
            .storage()
            .persistent()
            .get::<DataKey, StakingPool>(&DataKey::Pool(pool_id))
            .map(|pool| pool.staked)
            .unwrap_or(0);
        assert!(capacity >= current_staked);

        let pool = StakingPool {
            id: pool_id,
            name: Self::pool_name(pool_id),
            apy_bps,
            capacity,
            staked: current_staked,
            min_stake,
        };

        Self::write_pool(env, &pool);
    }
}

#[contractimpl]
impl StakingRouterContract {
    pub fn init(env: Env) {
        Self::set_pool(&env, 1, 400, 100_000 * XLM_SCALE, 100 * XLM_SCALE);
        Self::set_pool(&env, 2, 600, 100_000 * XLM_SCALE, 100 * XLM_SCALE);
        Self::set_pool(&env, 3, 800, 100_000 * XLM_SCALE, 100 * XLM_SCALE);
    }

    pub fn get_pool(env: Env, pool_id: u32) -> StakingPool {
        Self::read_pool(&env, pool_id)
    }

    pub fn quote_stake(env: Env, pool_id: u32, amount: i128, duration_days: u32) -> StakeQuote {
        Self::calculate_quote(&env, pool_id, amount, duration_days)
    }

    pub fn find_best_pool(env: Env, amount: i128, duration_days: u32) -> StakeQuote {
        Self::require_valid_amount(amount);
        Self::require_valid_duration(duration_days);

        let mut best = Self::calculate_quote(&env, 1, amount, duration_days);
        let pool_2 = Self::calculate_quote(&env, 2, amount, duration_days);
        if pool_2.estimated_reward > best.estimated_reward {
            best = pool_2;
        }

        let pool_3 = Self::calculate_quote(&env, 3, amount, duration_days);
        if pool_3.estimated_reward > best.estimated_reward {
            best = pool_3;
        }

        best
    }

    pub fn stake(
        env: Env,
        user: Address,
        pool_id: u32,
        amount: i128,
        duration_days: u32,
    ) -> StakePosition {
        user.require_auth();
        Self::save_stake(&env, user, pool_id, amount, duration_days)
    }

    pub fn stake_best(env: Env, user: Address, amount: i128, duration_days: u32) -> StakePosition {
        user.require_auth();
        let best = Self::find_best_pool(env.clone(), amount, duration_days);
        Self::save_stake(&env, user, best.pool_id, amount, duration_days)
    }

    pub fn get_position(env: Env, user: Address) -> StakePosition {
        Self::read_position(&env, user)
    }

    pub fn get_stake_status(env: Env, user: Address) -> StakeStatus {
        let position = Self::read_position(&env, user);
        Self::status_from_position(&env, position)
    }

    pub fn claim_reward(env: Env, user: Address) -> ClaimReceipt {
        user.require_auth();

        let mut position = Self::read_position(&env, user.clone());
        assert!(!position.claimed);

        let status = Self::status_from_position(&env, position.clone());
        assert!(status.claimable_reward > 0);

        position.claimed = true;
        env.storage()
            .persistent()
            .set(&DataKey::Position(user.clone()), &position);

        ClaimReceipt {
            user,
            pool_id: status.pool_id,
            principal: status.amount,
            reward_claimed: status.claimable_reward,
            total_claimed: status.amount + status.claimable_reward,
        }
    }

    pub fn update_pool(env: Env, pool_id: u32, apy_bps: i128, capacity: i128, min_stake: i128) {
        Self::set_pool(&env, pool_id, apy_bps, capacity, min_stake);
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;
    use soroban_sdk::testutils::Ledger as _;

    fn create_client(env: &Env) -> StakingRouterContractClient<'_> {
        let contract_id = env.register(StakingRouterContract, ());
        StakingRouterContractClient::new(env, &contract_id)
    }

    #[test]
    fn init_creates_three_staking_pools() {
        let env = Env::default();
        let client = create_client(&env);

        client.init();

        assert_eq!(client.get_pool(&1).capacity, 100_000 * XLM_SCALE);
        assert_eq!(client.get_pool(&2).apy_bps, 600);
        assert_eq!(client.get_pool(&3).min_stake, 100 * XLM_SCALE);
    }

    #[test]
    fn quote_stake_returns_reward_for_valid_duration() {
        let env = Env::default();
        let client = create_client(&env);

        client.init();
        let quote = client.quote_stake(&3, &(10_000 * XLM_SCALE), &5);

        assert_eq!(quote.pool_id, 3);
        assert!(quote.estimated_reward > 0);
        assert_eq!(quote.total_return, quote.amount + quote.estimated_reward);
    }

    #[test]
    fn find_best_pool_returns_highest_reward_pool() {
        let env = Env::default();
        let client = create_client(&env);

        client.init();
        let quote = client.find_best_pool(&(10_000 * XLM_SCALE), &5);

        assert_eq!(quote.pool_id, 3);
    }

    #[test]
    fn stake_stores_position_and_updates_pool_capacity() {
        let env = Env::default();
        env.mock_all_auths();
        let client = create_client(&env);
        let user = Address::generate(&env);

        client.init();
        let position = client.stake(&user, &2, &(10_000 * XLM_SCALE), &3);
        let pool = client.get_pool(&2);

        assert_eq!(position.user, user);
        assert_eq!(position.amount, 10_000 * XLM_SCALE);
        assert_eq!(position.duration_days, 3);
        assert_eq!(pool.staked, 10_000 * XLM_SCALE);
    }

    #[test]
    fn get_position_returns_saved_position() {
        let env = Env::default();
        env.mock_all_auths();
        let client = create_client(&env);
        let user = Address::generate(&env);

        client.init();
        let saved = client.stake_best(&user, &(10_000 * XLM_SCALE), &5);
        let loaded = client.get_position(&user);

        assert_eq!(loaded.pool_id, saved.pool_id);
        assert_eq!(loaded.amount, 10_000 * XLM_SCALE);
    }

    #[test]
    fn stake_status_accrues_and_claim_reward_marks_position_claimed() {
        let env = Env::default();
        env.mock_all_auths();
        let client = create_client(&env);
        let user = Address::generate(&env);

        client.init();
        client.stake(&user, &3, &(20_000 * XLM_SCALE), &1);

        env.ledger().set_sequence_number(LEDGERS_PER_DAY / 2);
        let status = client.get_stake_status(&user);
        assert!(status.accrued_reward > 0);
        assert!(!status.claimed);

        let receipt = client.claim_reward(&user);
        assert!(receipt.reward_claimed > 0);

        let claimed_status = client.get_stake_status(&user);
        assert!(claimed_status.claimed);
        assert_eq!(claimed_status.claimable_reward, 0);
    }
}
