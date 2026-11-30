# Vaultly

Vaultly is a demo ERC-4626 tokenized vault application deployed on **Ethereum Sepolia**. Users can exchange Sepolia ETH for VTK, deposit VTK into the vault, and receive vault shares (vVTK) in return.

> **Demo / testnet only:** Vaultly is an educational project on Sepolia. It is not audited and should not be used with real funds. Use Sepolia test ETH and test tokens only.

## Features

- Connect a wallet with RainbowKit.
- View VTK token balance and vault information.
- Buy VTK with Sepolia ETH at a demo exchange rate of **1 ETH = 1 VTK**.
- Deposit VTK into the ERC-4626 vault and receive vault shares (vVTK).
- Withdraw VTK from the vault.
- View recent deposit and withdrawal activity.
- Interact with contracts deployed on Sepolia.

## Architecture

Vaultly consists of smart contracts and a React web application.

### Smart contracts

- **VTK** — the ERC-20 token used as the vault's underlying asset. Users acquire VTK through the app's Buy VTK feature and deposit it into the vault.
- **Vault (ERC-4626)** — the tokenized vault. It accepts VTK deposits and issues vault shares, represented by vVTK.
- **Vault proxy** — the address the frontend interacts with. It delegates execution to the vault implementation, allowing the demo to use an upgradeable deployment.

The intended token flow is:

```text
User wallet
   │
   │ VTK
   ▼
ERC-4626 Vault (proxy)
   │
   ├── Holds deposited VTK
   │
   └── Issues vVTK shares to the depositor
```

When withdrawing, the user requests VTK from the vault and the vault burns or accounts for the corresponding shares according to the ERC-4626 implementation.

### Frontend

The web application is built with:

- **React + TypeScript** — UI and components.
- **Vite** — development server and build tool.
- **Wagmi** — React hooks for wallet and smart-contract interactions.
- **Viem** — Ethereum client, contract calls, transaction handling, and formatting.
- **RainbowKit** — wallet connection UI.
- **React Query** — query caching and asynchronous state management.

The frontend is configured for **Sepolia (chain ID `11155111`)**. Contract addresses are read from the deployment JSON used by the project.

### High-level frontend flow

```text
Browser
  │
  ├── React UI / Components
  │     ├── Wallet connection
  │     ├── Buy VTK (ETH → VTK)
  │     ├── Deposit VTK
  │     ├── Withdraw VTK
  │     ├── Vault information
  │     └── Recent activity
  │
  ├── RainbowKit ── Wallet connection interface
  │
  └── Wagmi / Viem
        │
        └── Sepolia RPC
              ├── Read contract state
              ├── Submit transactions
              └── Read transaction receipts and logs
```

### Buy VTK flow

1. The user clicks **Buy VTK** at the top of the app.
2. The user enters an amount of Sepolia ETH to exchange.
3. The frontend submits the purchase transaction.
4. The transaction converts ETH to VTK at the demo rate of **1 ETH = 1 VTK**.
5. After confirmation, VTK is credited to the user's wallet.

### Deposit flow

1. The user enters an amount of VTK.
2. The frontend checks the user's VTK balance and allowance for the vault.
3. If allowance is insufficient, the user approves the vault to spend VTK.
4. After the approval transaction confirms, the user submits the deposit.
5. The vault receives VTK and issues vVTK shares to the user.

### Withdrawal flow

1. The frontend reads the user's maximum withdrawable amount from the vault.
2. The user enters the VTK amount to withdraw.
3. The frontend submits the vault withdrawal transaction.
4. When confirmed, VTK is returned to the user's wallet.

### Recent activity

Recent activity reads deposit and withdrawal events from the vault contract through the RPC provider. The demo currently uses a limited block scan to reduce RPC usage; therefore, it may not show the user's entire transaction history.

## Deployed contracts (Sepolia)

| Contract / token               | Address                                      | Symbol | Decimals |
| ------------------------------ | -------------------------------------------- | ------ | -------: |
| VTK underlying ERC-20          | `0xD12b8be7D05c4F3A7EdA87841bFe69f2fA867aE1` | VTK    |       18 |
| Vault proxy / vVTK share token | `0x10fB9EC2FbD4d2e95cd0D3D778610Cff5175345a` | vVTK   |       18 |
| Vault implementation           | `0xB5aD4E456C90A9f2E8D8401ec2bd16c6Ea6DA49e` | —      |        — |

The frontend should use the **Vault proxy** address for vault interactions, not the implementation address.

## How to use the website

### 1. Connect your wallet

1. Open Vaultly.
2. Click **Connect Wallet** and select MetaMask.
3. Make sure MetaMask is connected to the **Sepolia test network**.
4. Ensure you have Sepolia test ETH. You need ETH for gas fees and to buy VTK through the app.

### 2. Buy VTK

1. Click **Buy VTK** at the top of the app.
2. Enter the amount of Sepolia ETH you want to exchange for VTK.
3. Confirm the transaction in MetaMask.
4. Wait for the transaction to confirm. The corresponding VTK amount will be credited to your wallet.

The demo exchange rate is **1 ETH = 1 VTK**. Keep some Sepolia ETH in your wallet for transaction gas.

### 3. Deposit VTK into the Vault

1. Open **Deposit**.
2. Enter the amount of VTK you want to deposit, or use the percentage buttons to select an amount based on your available balance.
3. If you haven't approved the Vault to spend your VTK, or your existing approval is insufficient, click **Approve VTK** and confirm the approval transaction in MetaMask.
4. Once the approval is confirmed, click **Deposit** and confirm the deposit transaction in MetaMask.
5. After the deposit confirms, your VTK is deposited into the Vault and vVTK shares are credited to your wallet.

Approval and deposit are separate blockchain transactions, so both require wallet confirmation when approval is needed.

### 4. Withdraw VTK

1. Open **Withdraw**.
2. Enter the amount of VTK you want to withdraw, or use the percentage controls.
3. Confirm the withdrawal transaction in MetaMask.
4. Once the transaction is confirmed, the withdrawn VTK will be returned to your wallet.

### 5. Check your activity

The **Recent Activity** section displays recent vault deposits and withdrawals. Because the demo limits its block scan to reduce RPC requests, older transactions may not appear.

## Add VTK and vVTK tokens to MetaMask

MetaMask can display custom ERC-20 tokens by importing their contract addresses. Import the tokens while connected to **Sepolia**.

### Add VTK (underlying token)

1. Open MetaMask and select **Sepolia**.
2. Go to the tokens/assets list and choose **Import tokens** (or **Import custom token**, depending on the MetaMask version).
3. Paste the VTK token contract address:

   ```text
   0xD12b8be7D05c4F3A7EdA87841bFe69f2fA867aE1
   ```

4. If MetaMask does not automatically fill the fields, enter:
   - Token symbol: `VTK`
   - Token decimals: `18`
5. Click **Next**, then **Import**.

### Add vVTK (vault share token)

vVTK is the ERC-4626 vault share token. Its token contract is the **Vault Proxy**.

1. In MetaMask, remain on **Sepolia**.
2. Choose **Import tokens**.
3. Paste the vault proxy address:

   ```text
   0x10fB9EC2FbD4d2e95cd0D3D778610Cff5175345a
   ```

4. If prompted to enter token details, use:
   - Token symbol: `vVTK`
   - Token decimals: `18`
5. Click **Next**, then **Import**.

After importing, MetaMask should show your VTK balance and your vVTK vault-share balance. Token balances may take a short time to update after a confirmed transaction.

## Development setup

### Requirements

- Node.js (a current LTS version is recommended)
- npm
- MetaMask or another supported wallet
- Sepolia test ETH
- A WalletConnect project ID for RainbowKit

### Install dependencies

From the frontend directory:

```bash
cd frontend
npm install
```

### Environment variables

Create the frontend environment file (for example, `frontend/.env`) and configure the WalletConnect project ID used by the app:

```env
VITE_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id
```

If your local configuration uses a custom RPC endpoint, configure it in the project's Wagmi configuration. Do not expose private keys in frontend environment variables. Any variable prefixed with `VITE_` is included in the client-side build and is public.

### Run locally

From the `frontend` directory:

```bash
npm run dev
```

Vite prints the local URL to open in your browser.

### Build

```bash
npm run build
```

## Project structure

```text
vault/
├── contracts/
│   ├── src/                         # Solidity contracts
│   ├── script/                       # Foundry deployment scripts
│   ├── broadcast/                    # Deployment output (includes addresses JSON)
│   └── ...
└── frontend/
    ├── src/
    │   ├── components/               # UI components and transaction modals
    │   ├── contracts/                 # Frontend contract ABIs
    │   ├── App.tsx
    │   ├── main.tsx
    │   └── wagmi.ts                   # Wallet / chain configuration
    ├── public/
    ├── package.json
    └── ...
```

Your exact directory contents may differ as the project evolves.

## Demo limitations and notes

- Vaultly is a testnet/demo project and is not audited.
- Sepolia tokens have no real-world value.
- The frontend's estimated deposit shares may be a simplified 1:1 estimate; the actual shares are determined by the vault contract.
- The project has a 3% interest simulation in its contract code, but this should **not** be assumed to represent real, withdrawable yield unless it is correctly integrated with the ERC-4626 asset accounting and tested end-to-end.
- Recent activity is limited by the RPC scan range and may omit older events.
- Smart-contract behavior and UI features may change as the demo is developed.

## License

Add your preferred license here if you plan to publish or distribute the repository.
