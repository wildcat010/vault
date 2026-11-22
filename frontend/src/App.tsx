import "./App.css";
import { useState } from "react";

import deployments from "../../contracts/broadcast/deployed-addresses.json";

import { ConnectButton } from "@rainbow-me/rainbowkit";

import { useAccount, useReadContract } from "wagmi";
import { formatUnits } from "viem";
import { vaultAbi } from "./contracts/vaultAbi";
import { vtkAbi } from "./contracts/vtkAbi";
import BuyVtkModal from "./components/BuyVtkModal";

function App() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [isBuyModalOpen, setIsBuyModalOpen] = useState(false);

  const { address, isConnected } = useAccount();

  const {
    data: totalAssets,
    isPending,
    isError,
  } = useReadContract({
    address: deployments.VaultProxy as `0x${string}`,
    abi: vaultAbi,
    functionName: "totalAssets",
    query: {
      refetchInterval: 10_000,
    },
  });

  const {
    data: balanceOf,
    isPending: isPendingVtk,
    isError: isErrorVtk,
  } = useReadContract({
    address: deployments.VTK as `0x${string}`,
    abi: vtkAbi,
    functionName: "balanceOf",
    args: [address!],
    query: {
      enabled: isConnected && !!address,
      refetchInterval: 10_000,
    },
  });

  return (
    <div className="app">
      <main className="main-content">
        <header className="topbar">
          <button
            className="btn-primary"
            onClick={() => setIsBuyModalOpen(true)}
          >
            <span>Buy VTK</span>
          </button>

          <ConnectButton
            accountStatus="address"
            chainStatus="icon"
            showBalance={false}
          />
        </header>

        <div className="dashboard-content">
          <section className="balance-card">
            <div className="balance-card-top">
              <div>
                <p className="balance-label">Total vault balance</p>
                <h2>
                  {isPending
                    ? "Loading..."
                    : isError
                      ? "Error"
                      : Number(
                          formatUnits(totalAssets ?? 0n, 18),
                        ).toLocaleString("en-US", {
                          minimumFractionDigits: 5,
                          maximumFractionDigits: 5,
                        })}
                  <span> VTK</span>
                </h2>
              </div>

              <div className="balance-symbol">V</div>
            </div>

            <div className="balance-divider"></div>

            <div className="balance-bottom">
              <div className="earned">
                <div className="earned-icon">↗</div>
                <div>
                  <span>Total interest earned</span>
                  <strong>+3.00 VTK</strong>
                </div>
              </div>

              <div className="balance-actions">
                <button className="btn-primary">
                  <span>＋</span> Deposit
                </button>
                <button className="btn-secondary">
                  <span>↗</span> Withdraw
                </button>
              </div>
            </div>
          </section>

          <section className="yield-card">
            <div className="yield-top">
              <div className="yield-icon">%</div>
              <span className="yield-badge">DEMO RATE</span>
            </div>

            <p className="yield-label">Annual interest rate</p>
            <h2>
              3.00<span>%</span>
            </h2>
            <p className="yield-description">
              Earn interest automatically
              <br />
              while your funds are in the vault.
            </p>

            <div className="yield-footer">
              <span>Fixed annual rate</span>
              <span>↗</span>
            </div>
          </section>

          <section className="stat-card wallet-stat">
            <div className="stat-header">
              <span>Wallet balance</span>
              <div className="stat-icon">◈</div>
            </div>
            <h3>
              {isPendingVtk
                ? "Loading..."
                : isErrorVtk
                  ? "Error"
                  : Number(formatUnits(balanceOf ?? 0n, 18)).toLocaleString(
                      "en-US",
                      {
                        minimumFractionDigits: 5,
                        maximumFractionDigits: 5,
                      },
                    )}{" "}
              <span>VTK</span>
            </h3>
            <p>Available to deposit</p>
          </section>

          <section className="stat-card shares-stat">
            <div className="stat-header">
              <span>Vault shares</span>
              <div className="stat-icon">▤</div>
            </div>
            <h3>
              100.00 <span>vVTK</span>
            </h3>
            <p>Your vault share balance</p>
          </section>

          <section className="activity-card">
            <div className="activity-heading">
              <div>
                <h3>Recent activity</h3>
                <p>Your latest vault transactions</p>
              </div>
              <button
                className="view-all"
                onClick={() => setActiveTab("Activity")}
              >
                View all <span>→</span>
              </button>
            </div>

            <div className="activity-list">
              <div className="activity-row">
                <div className="activity-type deposit-type">↓</div>
                <div className="activity-details">
                  <strong>Deposit</strong>
                  <span>Nov 20, 2026 · Confirmed</span>
                </div>
                <div className="activity-amount positive">+100.00 VTK</div>
              </div>

              <div className="activity-row">
                <div className="activity-type interest-type">↗</div>
                <div className="activity-details">
                  <strong>Interest earned</strong>
                  <span>Nov 20, 2026 · Completed</span>
                </div>
                <div className="activity-amount positive">+3.00 VTK</div>
              </div>

              <div className="activity-row">
                <div className="activity-type withdraw-type">↑</div>
                <div className="activity-details">
                  <strong>Withdrawal</strong>
                  <span>Nov 18, 2026 · Confirmed</span>
                </div>
                <div className="activity-amount negative">−20.00 VTK</div>
              </div>
            </div>
          </section>

          <section className="info-card">
            <div className="info-icon">i</div>
            <div>
              <strong>How your vault works</strong>
              <p>
                Deposit VTK into your vault and earn a demo interest rate of 3%
                annually. You can withdraw your funds whenever you want.
              </p>
            </div>
          </section>
        </div>

        <footer className="footer">
          <span>Vaultly · Demo application</span>
          <span>Built on Ethereum Sepolia</span>
        </footer>
      </main>
      {isBuyModalOpen && (
        <BuyVtkModal onClose={() => setIsBuyModalOpen(false)} />
      )}
    </div>
  );
}

export default App;
