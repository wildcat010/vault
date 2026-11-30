import { useState } from "react";
import { useReadContract, useWriteContract, usePublicClient } from "wagmi";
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

function getErrorMessage(error: unknown) {
  if (!error) return "";

  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("User rejected")) {
    return "Transaction rejected in your wallet.";
  }

  if (message.includes("insufficient funds")) {
    return "Insufficient ETH to pay for gas.";
  }

  if (message.includes("ERC20InsufficientBalance")) {
    return "You don't have enough VTK tokens.";
  }

  if (message.includes("ERC20InsufficientAllowance")) {
    return "Token approval is insufficient. Please approve again.";
  }

  return message.split("\n")[0];
}

export default function DepositModal({
  userAddress,
  onClose,
}: DepositModalProps) {
  const [amount, setAmount] = useState("");
  const [selectedPercentage, setSelectedPercentage] = useState<number | null>(
    null,
  );

  const [isApproving, setIsApproving] = useState(false);
  const [isDepositing, setIsDepositing] = useState(false);
  const [approvalConfirmedAmount, setApprovalConfirmedAmount] =
    useState<bigint>(0n);

  const [transactionError, setTransactionError] = useState("");
  const [depositSuccess, setDepositSuccess] = useState(false);

  const publicClient = usePublicClient();

  const {
    data: balance,
    isPending: isBalancePending,
    refetch: refetchBalance,
  } = useReadContract({
    address: vtkAddress,
    abi: vtkAbi,
    functionName: "balanceOf",
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: vtkAddress,
    abi: vtkAbi,
    functionName: "allowance",
    args: userAddress ? [userAddress, vaultAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const { writeContractAsync, isPending: isWalletPending } = useWriteContract();

  const balanceFormatted = balance ? formatUnits(balance, 18) : "0";

  const parsedAmount = (() => {
    try {
      if (!amount || Number(amount) <= 0) return 0n;
      return parseUnits(amount, 18);
    } catch {
      return 0n;
    }
  })();

  const hasValidAmount =
    parsedAmount > 0n && balance !== undefined && parsedAmount <= balance;

  const effectiveAllowance =
    (allowance ?? 0n) > approvalConfirmedAmount
      ? allowance!
      : approvalConfirmedAmount;

  const needsApproval = hasValidAmount && effectiveAllowance < parsedAmount;

  const isProcessing = isApproving || isDepositing || isWalletPending;

  const isInsufficientBalance =
    parsedAmount > 0n && balance !== undefined && parsedAmount > balance;

  const canClose = !isProcessing;

  const handleAmountChange = (value: string) => {
    if (!/^\d*\.?\d*$/.test(value)) return;

    setAmount(value);
    setSelectedPercentage(null);
    setTransactionError("");
  };

  const handlePercentage = (percentage: number) => {
    if (!balance) {
      setAmount("0");
      return;
    }

    const selectedAmount = (balance * BigInt(percentage)) / 100n;

    setAmount(cleanAmount(formatUnits(selectedAmount, 18)));
    setSelectedPercentage(percentage);
    setTransactionError("");
  };

  const handleApprove = async () => {
    if (!userAddress || !hasValidAmount || !publicClient) return;

    setTransactionError("");
    setIsApproving(true);

    try {
      const hash = await writeContractAsync({
        address: vtkAddress,
        abi: vtkAbi,
        functionName: "approve",
        args: [vaultAddress, parsedAmount],
      });

      // Wait until approval is actually mined.
      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
      });

      if (receipt.status !== "success") {
        throw new Error("Approval transaction failed.");
      }

      // Keep the approved amount locally. This prevents a stale
      // allowance query from making the button stay on Approve.
      setApprovalConfirmedAmount(parsedAmount);

      // Refresh the on-chain allowance after confirmation.
      await refetchAllowance();
    } catch (error) {
      setTransactionError(getErrorMessage(error));
    } finally {
      setIsApproving(false);
    }
  };

  const handleDeposit = async () => {
    if (!userAddress || !hasValidAmount || !publicClient) return;

    setTransactionError("");
    setIsDepositing(true);

    try {
      // Refresh allowance before submitting the deposit.
      const allowanceResult = await refetchAllowance();

      const currentAllowance = allowanceResult.data ?? allowance ?? 0n;

      const allowanceIsSufficient =
        currentAllowance >= parsedAmount ||
        approvalConfirmedAmount >= parsedAmount;

      if (!allowanceIsSufficient) {
        setTransactionError(
          "Approval is not confirmed yet. Please approve again.",
        );
        return;
      }

      const hash = await writeContractAsync({
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "deposit",
        args: [parsedAmount, userAddress],
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
      });

      if (receipt.status !== "success") {
        throw new Error("Deposit transaction failed.");
      }

      setDepositSuccess(true);

      await refetchBalance();
      await refetchAllowance();
    } catch (error) {
      setTransactionError(getErrorMessage(error));
    } finally {
      setIsDepositing(false);
    }
  };

  const handleClose = () => {
    if (canClose) {
      onClose();
    }
  };

  return (
    <div className="deposit-overlay" onClick={handleClose}>
      <div
        className="deposit-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="deposit-header">
          <div>
            <h2>Deposit VTK</h2>
            <p>Deposit your VTK into the Vault</p>
          </div>

          <button
            className="deposit-close"
            onClick={handleClose}
            disabled={!canClose}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        {!depositSuccess ? (
          <>
            <div className="deposit-balance">
              <span>Available balance</span>
              <strong>
                {isBalancePending
                  ? "Loading..."
                  : `${Number(balanceFormatted).toLocaleString("en-US", {
                      maximumFractionDigits: 6,
                    })} VTK`}
              </strong>
            </div>

            <div className="deposit-input-section">
              <label htmlFor="deposit-amount">Amount to deposit</label>

              <div className="deposit-input-wrapper">
                <input
                  id="deposit-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(event) => handleAmountChange(event.target.value)}
                  disabled={isProcessing}
                />

                <span className="deposit-token">VTK</span>
              </div>

              <div className="deposit-percent-buttons">
                {[25, 50, 75, 100].map((percentage) => (
                  <button
                    key={percentage}
                    type="button"
                    className={`deposit-percent-button ${
                      selectedPercentage === percentage ? "selected" : ""
                    }`}
                    onClick={() => handlePercentage(percentage)}
                    disabled={!balance || isProcessing}
                  >
                    {percentage === 100 ? "MAX" : `${percentage}%`}
                  </button>
                ))}
              </div>
            </div>

            {isInsufficientBalance && (
              <div className="deposit-error">Insufficient VTK balance.</div>
            )}

            <div className="deposit-info">
              <div className="deposit-info-row">
                <span>You deposit</span>
                <strong>
                  {hasValidAmount
                    ? `${formatUnits(parsedAmount, 18)} VTK`
                    : "—"}
                </strong>
              </div>

              <div className="deposit-info-row">
                <span>Estimated shares</span>
                <strong>
                  {hasValidAmount
                    ? `${formatUnits(parsedAmount, 18)} vVTK`
                    : "—"}
                </strong>
              </div>
            </div>

            {transactionError && (
              <div className="deposit-error">{transactionError}</div>
            )}

            <button
              className="deposit-action-button"
              disabled={!hasValidAmount || isProcessing || isBalancePending}
              onClick={needsApproval ? handleApprove : handleDeposit}
            >
              {isApproving
                ? "Approving..."
                : isDepositing
                  ? "Depositing..."
                  : isWalletPending
                    ? "Confirm in wallet..."
                    : needsApproval
                      ? "Approve VTK"
                      : "Deposit"}
            </button>

            <p className="deposit-footnote">
              {needsApproval
                ? "You need to approve the Vault to spend your VTK first."
                : "Your VTK will be deposited into the Vault in exchange for vVTK."}
            </p>
          </>
        ) : (
          <div className="deposit-success">
            <div className="deposit-success-icon">✓</div>

            <h3>Deposit successful!</h3>

            <p>Your VTK has been deposited into the Vault.</p>

            <div className="deposit-success-amount">
              <span>Deposited</span>
              <strong>{formatUnits(parsedAmount, 18)} VTK</strong>
            </div>

            <button className="deposit-action-button" onClick={onClose}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
