import { hardhat } from "viem/chains";

export const localChain = hardhat;
export const rpcUrl =
  process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8545";
export const contractAddress = process.env
  .NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}` | undefined;

export const proofAbi = [
  {
    type: "function",
    name: "recordProof",
    stateMutability: "nonpayable",
    inputs: [
      { name: "fileHash", type: "bytes32" },
      { name: "projectName", type: "string" },
      { name: "label", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "verifyProof",
    stateMutability: "view",
    inputs: [{ name: "fileHash", type: "bytes32" }],
    outputs: [
      { name: "exists", type: "bool" },
      { name: "issuer", type: "address" },
      { name: "createdAt", type: "uint64" },
      { name: "projectName", type: "string" },
      { name: "label", type: "string" },
    ],
  },
  {
    type: "function",
    name: "totalProofs",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "event",
    name: "ProofRecorded",
    inputs: [
      { name: "fileHash", type: "bytes32", indexed: true },
      { name: "issuer", type: "address", indexed: true },
      { name: "createdAt", type: "uint64", indexed: false },
      { name: "projectName", type: "string", indexed: false },
      { name: "label", type: "string", indexed: false },
    ],
  },
] as const;

export type ProofEntry = {
  hash: `0x${string}`;
  projectName: string;
  label: string;
  issuer: string;
  createdAt: number;
  txHash?: string;
  demo?: boolean;
};

export type Eip1193Provider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};
