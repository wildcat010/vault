import { useEffect, useState } from "react";
import {
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { formatUnits, parseUnits } from "viem";
import deployments from "../../../contracts/broadcast/deployed-addresses.json";
import "./DepositModal.css";

interface DepositModalProps {
  userAddress?: `0x${string}`;
  onClose: () => void;
}

const vtkAddress = deployments.VTK as `0x${string}`;
const vaultAddress = deployments.VaultProxy as `0x${string}`;

const vtkAbi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

const vaultAbi = [
  {
    type: "function",
    name: "deposit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "assets", type: "uint256" },
      { name: "receiver", type: "address" },
    ],
    outputs: [{ name: "shares", type: "uint256" }],
  },
] as const;

function cleanAmount(value: string) {
  return value.replace(/\.?0+$/, "");
}

export default function DepositModal({
  userAddress,
  onClose,
}: DepositModalProps) {
  const [amount, setAmount] = useState("");
  const [selectedPercentage, setSelectedPercentage] = useState<number | null>(
    null,
  );

  const { data: balance, isPending: isBalancePending } = useReadContract({
    address: vtkAddress,
    abi: vtkAbi,
    functionName: "balanceOf",
    args: userAddress ? [userAddress] : undefined,
    query: {
      enabled: !!userAddress,
    },
  });

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: vtkAddress,
    abi: vtkAbi,
    functionName: "allowance",
    args: userAddress ? [userAddress, vaultAddress] : undefined,
    query: {
      enabled: !!userAddress,
    },
  });

  const {
    writeContract: approve,
    data: approveHash,
    isPending: isApprovePending,
    error: approveError,
  } = useWriteContract();

  const {
    writeContract: deposit,
    data: depositHash,
    isPending: isDepositPending,
    error: depositError,
  } = useWriteContract();

  const { isLoading: isApproveConfirming, isSuccess: isApproveSuccess } =
    useWaitForTransactionReceipt({
      hash: approveHash,
    });

  const { isLoading: isDepositConfirming, isSuccess: isDepositSuccess } =
    useWaitForTransactionReceipt({
      hash: depositHash,
    });

  useEffect(() => {
    if (isApproveSuccess) {
      refetchAllowance();
    }
  }, [isApproveSuccess, refetchAllowance]);

  let parsedAmount: bigint | undefined;

  try {
    if (amount.trim() !== "") {
      parsedAmount = parseUnits(amount, 18);
    }
  } catch {
    parsedAmount = undefined;
  }

  const hasValidAmount =
    parsedAmount !== undefined &&
    parsedAmount > 0n &&
    balance !== undefined &&
    parsedAmount <= balance;

  const needsApproval =
    hasValidAmount && (allowance === undefined || allowance < parsedAmount);

  const formattedBalance = balance ? formatUnits(balance, 18) : "0";

  const selectPercentage = (percentage: number) => {
    if (balance === undefined) return;

    const selectedAmount = (balance * BigInt(percentage)) / 100n;

    setAmount(cleanAmount(formatUnits(selectedAmount, 18)));
    setSelectedPercentage(percentage);
  };

  const handleAmountChange = (value: string) => {
    setAmount(value);
    setSelectedPercentage(null);
  };

  const handleApprove = () => {
    if (!hasValidAmount || !userAddress || !parsedAmount) return;

    approve({
      address: vtkAddress,
      abi: vtkAbi,
      functionName: "approve",
      args: [vaultAddress, parsedAmount],
    });
  };

  const handleDeposit = () => {
    if (!hasValidAmount || !userAddress || !parsedAmount) return;

    deposit({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "deposit",
      args: [parsedAmount, userAddress],
    });
  };

  const isProcessing =
    isApprovePending ||
    isApproveConfirming ||
    isDepositPending ||
    isDepositConfirming;

  const transactionError = approveError || depositError;

  if (isDepositSuccess) {
    return (
      <div className="deposit-overlay" onClick={onClose}>
        <div
          className="deposit-modal"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="deposit-success">
            <div className="deposit-success-icon">✓</div>
            <h2>Deposit successful!</h2>
            <p>
              Your VTK has been deposited into the vault. You received vVTK
              shares.
            </p>

            <a
              className="deposit-link"
              href={`https://sepolia.etherscan.io/tx/${depositHash}`}
              target="_blank"
              rel="noreferrer"
            >
              View transaction on Etherscan ↗
            </a>

            <button className="deposit-button" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="deposit-overlay" onClick={onClose}>
      <div
        className="deposit-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="deposit-header">
          <div>
            <h2>Deposit VTK</h2>
            <p>Deposit your VTK into the vault and receive vVTK.</p>
          </div>

          <button className="deposit-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="deposit-balance">
          <span>Available balance</span>
          <strong>
            {isBalancePending
              ? "Loading..."
              : `${Number(formattedBalance).toLocaleString("en-US", {
                  maximumFractionDigits: 6,
                })} VTK`}
          </strong>
        </div>

        <label className="deposit-label">Amount to deposit</label>

        <div className="deposit-input-wrapper">
          <input
            type="number"
            min="0"
            step="any"
            placeholder="0.00"
            value={amount}
            onChange={(event) => handleAmountChange(event.target.value)}
          />
          <span>VTK</span>
        </div>

        <div className="deposit-percent-buttons">
          {[25, 50, 75, 100].map((percentage) => (
            <button
              key={percentage}
              type="button"
              className={`deposit-percent-button ${
                selectedPercentage === percentage ? "active" : ""
              }`}
              disabled={!balance || balance === 0n || isProcessing}
              onClick={() => selectPercentage(percentage)}
            >
              {percentage === 100 ? "MAX" : `${percentage}%`}
            </button>
          ))}
        </div>

        {amount && parsedAmount !== undefined && (
          <div className="deposit-estimate">
            <span>Selected amount</span>
            <strong>
              {Number(formatUnits(parsedAmount, 18)).toLocaleString("en-US", {
                maximumFractionDigits: 6,
              })}{" "}
              VTK
            </strong>
          </div>
        )}

        {amount &&
          parsedAmount !== undefined &&
          balance !== undefined &&
          parsedAmount > balance && (
            <p className="deposit-error">Insufficient VTK balance.</p>
          )}

        <div className="deposit-info">
          <span>You'll receive</span>
          <strong>vVTK shares</strong>
          <p>The exact number of shares is calculated by the vault.</p>
        </div>

        {isApproveSuccess && needsApproval && (
          <p className="deposit-hint">
            Approval confirmed. Updating allowance...
          </p>
        )}

        {transactionError && (
          <p className="deposit-error">{transactionError.message}</p>
        )}

        <button
          className="deposit-button"
          disabled={!hasValidAmount || isProcessing || isBalancePending}
          onClick={needsApproval ? handleApprove : handleDeposit}
        >
          {isApprovePending
            ? "Waiting for approval..."
            : isApproveConfirming
              ? "Confirming approval..."
              : isDepositPending
                ? "Waiting for deposit..."
                : isDepositConfirming
                  ? "Confirming deposit..."
                  : needsApproval
                    ? "Approve VTK"
                    : "Deposit VTK"}
        </button>
      </div>
    </div>
  );
}
