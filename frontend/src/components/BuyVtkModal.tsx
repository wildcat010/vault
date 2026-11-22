import { useState } from "react";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther } from "viem";
import deployments from "../../../contracts/broadcast/deployed-addresses.json";
import "./BuyVtkModal.css";

interface BuyVtkModalProps {
  onClose: () => void;
}

const vtkAbi = [
  {
    type: "function",
    name: "buyVTK",
    stateMutability: "payable",
    inputs: [],
    outputs: [],
  },
] as const;

export default function BuyVtkModal({ onClose }: BuyVtkModalProps) {
  const [ethAmount, setEthAmount] = useState("0.001");

  const {
    data: hash,
    writeContract,
    isPending,
    error: writeError,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash,
  });

  const handleBuy = () => {
    if (!ethAmount || Number(ethAmount) <= 0) return;

    try {
      writeContract({
        address: deployments.VTK as `0x${string}`,
        abi: vtkAbi,
        functionName: "buyVTK",
        value: parseEther(ethAmount),
      });
    } catch (error) {
      console.error("Invalid ETH amount:", error);
    }
  };

  const estimatedVtk = Number(ethAmount) || 0;

  const errorMessage = writeError?.message || receiptError?.message;

  return (
    <div className="buy-modal-overlay" onClick={onClose}>
      <div className="buy-modal" onClick={(event) => event.stopPropagation()}>
        <div className="buy-modal-header">
          <div>
            <h2>Buy VTK</h2>
            <p>Exchange ETH for VTK tokens</p>
          </div>

          <button
            className="buy-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        {!isSuccess ? (
          <>
            <div className="buy-modal-field">
              <label htmlFor="ethAmount">You pay</label>

              <div className="buy-modal-input-wrapper">
                <input
                  id="ethAmount"
                  type="number"
                  min="0"
                  step="0.001"
                  value={ethAmount}
                  onChange={(event) => setEthAmount(event.target.value)}
                  placeholder="0.00"
                  disabled={isPending || isConfirming}
                />

                <span>ETH</span>
              </div>
            </div>

            <div className="buy-modal-rate">
              <span>Exchange rate</span>
              <strong>1 ETH = 1 VTK</strong>
            </div>

            <div className="buy-modal-receive">
              <span>You receive</span>

              <div>
                <strong>
                  {estimatedVtk.toLocaleString("en-US", {
                    maximumFractionDigits: 6,
                  })}
                </strong>
                <span>VTK</span>
              </div>
            </div>

            <div className="buy-modal-network">
              <span className="buy-modal-network-dot" />
              Sepolia Test Network
            </div>

            {errorMessage && (
              <div className="buy-modal-error">{errorMessage}</div>
            )}

            <button
              className="buy-modal-submit"
              onClick={handleBuy}
              disabled={
                !ethAmount ||
                Number(ethAmount) <= 0 ||
                isPending ||
                isConfirming ||
                !!hash
              }
            >
              {isPending
                ? "Confirm in wallet..."
                : isConfirming
                  ? "Processing transaction..."
                  : "Buy VTK"}
            </button>
          </>
        ) : (
          <div className="buy-modal-success">
            <div className="buy-modal-success-icon">✓</div>

            <h3>Purchase successful!</h3>

            <p>Your VTK tokens have been purchased successfully.</p>

            {hash && (
              <a
                href={`https://sepolia.etherscan.io/tx/${hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="buy-modal-link"
              >
                View transaction on Etherscan ↗
              </a>
            )}

            <button className="buy-modal-submit" onClick={onClose}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
