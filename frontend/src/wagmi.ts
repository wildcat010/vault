import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia } from "wagmi/chains";
import { http } from "wagmi";

const rpcUrl =
  "https://eth-sepolia.g.alchemy.com/v2/alch_45POsFRQPSC7dv1KeGOWM";

export const config = getDefaultConfig({
  appName: "Vaultly",
  projectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID,
  chains: [sepolia],
  transports: {
    [sepolia.id]: http(rpcUrl),
  },
});
