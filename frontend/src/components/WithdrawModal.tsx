import { useEffect, useState } from "react";
import {
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { formatUnits, parseUnits } from "viem";
import deployments from "../../../contracts/broadcast/deployed-addresses.json";
import { vaultAbi } from "../contracts/vaultAbi";
import "./WithdrawModal.css";

interface WithdrawModalProps {
  userAddress: `0x${string}`;
  onClose: () => void;
}

const vaultAddress = deployments.VaultProxy as `0x${string}`;

export default function WithdrawModal({
  userAddress,
  onClose,
}: WithdrawModalProps) {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const {
    data: maxWithdraw,
    isLoading: isLoadingBalance,
    refetch: refetchMaxWithdraw,
  } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "maxWithdraw",
    args: [userAddress],
  });

  const {
    writeContract,
    data: hash,
    isPending,
    error: transactionError,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({
      hash,
    });

  const maxWithdrawFormatted = Number(formatUnits(maxWithdraw ?? 0n, 18));

  const parsedAmount = (() => {
    try {
      return parseUnits(amount || "0", 18);
    } catch {
      return 0n;
    }
  })();

  const isValid = parsedAmount > 0n && parsedAmount <= (maxWithdraw ?? 0n);

  const handlePercentage = (percentage: number) => {
    if (!maxWithdraw) return;

    const value = (maxWithdraw * BigInt(percentage)) / 100n;

    setAmount(formatUnits(value, 18));
    setError("");
  };

  const handleWithdraw = () => {
    setError("");

    if (!amount || parsedAmount <= 0n) {
      setError("Enter a valid withdrawal amount.");
      return;
    }

    if (parsedAmount > (maxWithdraw ?? 0n)) {
      setError("Insufficient vault balance.");
      return;
    }

    writeContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "withdraw",
      args: [parsedAmount, userAddress, userAddress],
    });
  };

  const handleClose = () => {
    if (isPending || isConfirming) return;
    onClose();
  };

  useEffect(() => {
    if (isConfirmed) {
      setSuccess(true);
      refetchMaxWithdraw();
    }
  }, [isConfirmed, refetchMaxWithdraw]);

  return (
    <div className="withdraw-overlay" onClick={handleClose}>
      <div className="withdraw-modal" onClick={(e) => e.stopPropagation()}>
        <div className="withdraw-modal-header">
          <div>
            <h2>Withdraw vVTK</h2>
            <p>Withdraw your funds from the vault</p>
          </div>

          <button
            className="withdraw-close"
            onClick={handleClose}
            disabled={isPending || isConfirming}
          >
            ×
          </button>
        </div>

        <div className="withdraw-balance">
          <span>Available to withdraw</span>

          <strong>
            {isLoadingBalance
              ? "Loading..."
              : maxWithdrawFormatted.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
            VTK
          </strong>
        </div>

        <div className="withdraw-input-section">
          <label htmlFor="withdraw-amount">Amount</label>

          <div className="withdraw-input-wrapper">
            <input
              id="withdraw-amount"
              type="number"
              min="0"
              step="any"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError("");
              }}
              disabled={isPending || isConfirming || success}
            />

            <span>VTK</span>
          </div>

          <div className="withdraw-percentages">
            {[25, 50, 75, 100].map((percentage) => (
              <button
                key={percentage}
                onClick={() => handlePercentage(percentage)}
                disabled={!maxWithdraw || isPending || isConfirming || success}
              >
                {percentage === 100 ? "MAX" : `${percentage}%`}
              </button>
            ))}
          </div>
        </div>

        <div className="withdraw-info">
          <span>You'll receive</span>

          <strong>
            {Number(amount || 0).toLocaleString("en-US", {
              minimumFractionDigits: 6,
              maximumFractionDigits: 6,
            })}{" "}
            VTK
          </strong>
        </div>

        {error && <div className="withdraw-error">{error}</div>}

        {transactionError && (
          <div className="withdraw-error">
            {transactionError.message.split("\n")[0]}
          </div>
        )}

        {success ? (
          <div className="withdraw-success">
            <strong>Withdrawal successful!</strong>

            <a
              href={`https://sepolia.etherscan.io/tx/${hash}`}
              target="_blank"
              rel="noreferrer"
            >
              View transaction on Etherscan ↗
            </a>

            <button className="withdraw-submit" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <button
            className="withdraw-submit"
            onClick={handleWithdraw}
            disabled={!isValid || isPending || isConfirming}
          >
            {isPending
              ? "Confirm in wallet..."
              : isConfirming
                ? "Processing withdrawal..."
                : "Withdraw VTK"}
          </button>
        )}

        <p className="withdraw-footer">
          vVTK shares will be burned in exchange for VTK.
        </p>
      </div>
    </div>
  );
}
