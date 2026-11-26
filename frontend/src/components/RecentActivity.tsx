import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { formatUnits, parseAbiItem } from "viem";
import type { Address } from "viem";
import deployments from "../../../contracts/broadcast/deployed-addresses.json";
import "./RecentActivity.css";

interface Activity {
  id: string;
  eventName: "Deposit" | "Withdraw";
  assets: bigint;
  shares: bigint;
  blockNumber: bigint;
  transactionHash: string;
  date: Date;
}

interface RecentActivityProps {
  userAddress?: `0x${string}`;
}

const vaultAddress = deployments.VaultProxy as Address;

const depositEvent = parseAbiItem(
  "event Deposit(address indexed caller, address indexed owner, uint256 assets, uint256 shares)",
);

const withdrawEvent = parseAbiItem(
  "event Withdraw(address indexed caller, address indexed receiver, address indexed owner, uint256 assets, uint256 shares)",
);

const CHUNK_SIZE = 10n;
const MAX_BLOCKS_TO_SCAN = 100n;
const MAX_ACTIVITIES = 5;
const REQUEST_DELAY = 400;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function RecentActivity({ userAddress }: RecentActivityProps) {
  const publicClient = usePublicClient();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userAddress || !publicClient) {
      setActivities([]);
      setError(null);
      return;
    }

    let cancelled = false;
    let isFetching = false;

    async function fetchActivity() {
      if (isFetching || !publicClient || !userAddress) return;

      isFetching = true;
      setIsLoading(true);
      setError(null);

      try {
        const latestBlock = await publicClient.getBlockNumber();

        const earliestBlock =
          latestBlock > MAX_BLOCKS_TO_SCAN
            ? latestBlock - MAX_BLOCKS_TO_SCAN + 1n
            : 0n;

        const foundActivities: Activity[] = [];

        let toBlock = latestBlock;

        // Scan backwards until we find the latest five transactions.
        while (
          toBlock >= earliestBlock &&
          foundActivities.length < MAX_ACTIVITIES &&
          !cancelled
        ) {
          const fromBlock =
            toBlock - earliestBlock >= CHUNK_SIZE - 1n
              ? toBlock - CHUNK_SIZE + 1n
              : earliestBlock;

          // Fetch deposits first.
          const deposits = await publicClient.getLogs({
            address: vaultAddress,
            event: depositEvent,
            args: {
              owner: userAddress,
            },
            fromBlock,
            toBlock,
          });

          if (cancelled) return;

          await delay(REQUEST_DELAY);

          // Fetch withdrawals sequentially.
          const withdrawals = await publicClient.getLogs({
            address: vaultAddress,
            event: withdrawEvent,
            args: {
              owner: userAddress,
            },
            fromBlock,
            toBlock,
          });

          for (const log of deposits) {
            if (
              log.args.assets === undefined ||
              log.args.shares === undefined ||
              log.blockNumber === null ||
              !log.transactionHash
            ) {
              continue;
            }

            foundActivities.push({
              id: `${log.transactionHash}-${log.logIndex}`,
              eventName: "Deposit",
              assets: log.args.assets,
              shares: log.args.shares,
              blockNumber: log.blockNumber,
              transactionHash: log.transactionHash,
              date: new Date(0),
            });
          }

          for (const log of withdrawals) {
            if (
              log.args.assets === undefined ||
              log.args.shares === undefined ||
              log.blockNumber === null ||
              !log.transactionHash
            ) {
              continue;
            }

            foundActivities.push({
              id: `${log.transactionHash}-${log.logIndex}`,
              eventName: "Withdraw",
              assets: log.args.assets,
              shares: log.args.shares,
              blockNumber: log.blockNumber,
              transactionHash: log.transactionHash,
              date: new Date(0),
            });
          }

          // Move to the previous batch.
          if (fromBlock === 0n) break;

          toBlock = fromBlock - 1n;

          if (foundActivities.length < MAX_ACTIVITIES) {
            await delay(REQUEST_DELAY);
          }
        }

        if (cancelled) return;

        // Newest transactions first.
        foundActivities.sort((a, b) => {
          if (a.blockNumber > b.blockNumber) return -1;
          if (a.blockNumber < b.blockNumber) return 1;
          return 0;
        });

        const latestActivities = foundActivities.slice(0, MAX_ACTIVITIES);

        // Retrieve timestamps sequentially.
        const dateMap = new Map<string, Date>();

        for (const activity of latestActivities) {
          const blockNumber = activity.blockNumber.toString();

          if (!dateMap.has(blockNumber)) {
            const block = await publicClient.getBlock({
              blockNumber: activity.blockNumber,
            });

            dateMap.set(blockNumber, new Date(Number(block.timestamp) * 1000));

            await delay(REQUEST_DELAY);
          }
        }

        const activitiesWithDates = latestActivities.map((activity) => ({
          ...activity,
          date: dateMap.get(activity.blockNumber.toString()) ?? new Date(0),
        }));

        if (!cancelled) {
          setActivities(activitiesWithDates);
        }
      } catch (err) {
        console.error("Failed to fetch vault activity:", err);

        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        isFetching = false;

        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    // Delay the initial request slightly to avoid duplicate
    // requests during React StrictMode's development effect cycle.
    const initialFetch = window.setTimeout(fetchActivity, 100);

    return () => {
      cancelled = true;
      window.clearTimeout(initialFetch);
    };
  }, [userAddress, publicClient]);

  if (!userAddress) {
    return (
      <div className="activity-empty">
        Connect your wallet to see your transactions.
      </div>
    );
  }

  if (isLoading && activities.length === 0) {
    return <div className="activity-empty">Loading activity...</div>;
  }

  return (
    <div className="activity-card">
      <div className="activity-header">
        <div>
          <h3>Recent activity</h3>
          <p>Your latest vault transactions</p>
        </div>

        <span className="activity-count">{activities.length} transactions</span>
      </div>

      {error ? (
        <div className="activity-empty">
          <strong>{error}</strong>
        </div>
      ) : activities.length === 0 ? (
        <div className="activity-empty">
          <span className="activity-empty-icon">↗</span>
          <strong>No transactions yet</strong>
          <p>Your deposits and withdrawals will appear here.</p>
        </div>
      ) : (
        <div className="activity-list">
          {activities.map((activity) => {
            const isDeposit = activity.eventName === "Deposit";

            const amount = Number(formatUnits(activity.assets, 18));
            const shares = Number(formatUnits(activity.shares, 18));

            return (
              <div className="activity-item" key={activity.id}>
                <div
                  className={`activity-icon ${
                    isDeposit ? "deposit" : "withdraw"
                  }`}
                >
                  {isDeposit ? "↓" : "↑"}
                </div>

                <div className="activity-details">
                  <div className="activity-title">
                    <strong>{activity.eventName}</strong>
                  </div>

                  <span className="activity-date">
                    {activity.date.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}

                    {" · "}

                    {activity.date.toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>

                  <div className="activity-meta">
                    <span>
                      {isDeposit ? "Shares received" : "Shares burned"}:{" "}
                      {shares.toFixed(2)} vVTK
                    </span>

                    <span>Block #{activity.blockNumber.toString()}</span>
                  </div>
                </div>

                <div className="activity-amount">
                  <strong className={isDeposit ? "positive" : "negative"}>
                    {isDeposit ? "+" : "-"}
                    {amount.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>

                  <span>VTK</span>

                  <a
                    className="activity-status"
                    href={`https://sepolia.etherscan.io/tx/${activity.transactionHash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span className="status-dot" />
                    Confirmed ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="activity-footer">
        <span>Powered by Sepolia blockchain</span>
      </div>
    </div>
  );
}
