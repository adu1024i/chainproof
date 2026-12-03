import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("ProofRegistryModule", (m) => {
  const registry = m.contract("ProofRegistry");
  return { registry };
});
