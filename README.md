# ChainProof

**ChainProof** 是一个面向软件交付的链上存证演示项目。用户在浏览器本地计算文件的 SHA-256 指纹，将摘要、项目名和交付标签写入 EVM 智能合约；接收方选择同一个文件后重新计算指纹，即可核验链上记录。

## 架构流程

```mermaid
flowchart LR
  F[交付文件] -->|浏览器 Web Crypto / SHA-256| H[文件指纹]
  H -->|Viem + 钱包签名| C[ProofRegistry.sol]
  C -->|事件读取 / verifyProof| V[独立校验与 JSON 凭证]
```

## 技术栈

- Next.js App Router、React、TypeScript、CSS
- Solidity 0.8.28、Hardhat 3、Hardhat Ignition
- Viem、MetaMask、Hardhat Local EVM
- Web Crypto API（浏览器端 SHA-256）

## 本地运行

需要 Node.js 22.13 或更新版本，以及 pnpm。

```bash
pnpm install
```

先启动本地 EVM 节点：

```bash
pnpm chain
```

另开终端部署合约：

```bash
pnpm deploy:local
```

复制 `.env.example` 为 `.env.local`，将部署输出中的地址填入 `NEXT_PUBLIC_CONTRACT_ADDRESS`。然后启动前端：

```bash
pnpm dev
```

打开 `http://localhost:3000`，在 MetaMask 中添加 Hardhat Local 网络（RPC `http://127.0.0.1:8545`，Chain ID `31337`），再导入 Hardhat 节点启动时显示的本地测试账户。**该测试账户私钥只用于本地链，绝不可用于真实资产或主网。** 修改 `.env.local` 后需要重启 Next.js 开发服务器。

若本地节点重启并清空链状态，使用 `pnpm deploy:local -- --reset` 重新部署，并更新 `.env.local` 中的地址。

## 交互演示

没有启动本地链时，页面仍提供交互演示：可以计算文件哈希、本机保存演示记录、下载 JSON 凭证并校验本机创建的演示记录。演示数据会明确标记为演示，不会冒充链上交易。

启用合约模式后，页面可连接 MetaMask、提交交易、读取合约事件，并通过合约查询验证文件指纹。文件内容始终只在浏览器内读取。

## 隐私与边界

- 文件本身不会上传，也不会写入区块链。
- 文件名、项目名和 SHA-256 摘要会公开写入链上；不要填写客户隐私、商业机密或个人敏感信息。
- 相同文件会产生相同 SHA-256 摘要，适合证明文件一致性；该功能本身不证明文件作者身份、签署意愿或交付内容的法律效力。
- 默认配置只使用 Hardhat 本地网络，没有部署到公共测试网或主网。

## 项目展示要点

- 设计端到端存证流程：浏览器哈希、钱包签名、合约事件、独立验证。
- 在 Solidity 合约中实现摘要去重、字段校验、时间戳记录及只读验证接口。
- 将文件处理留在浏览器，通过明确的演示模式区分本机记录和真实链上记录。

简历描述可据实际完成情况调整：

> 使用 Next.js、TypeScript、Viem、Solidity 与 Hardhat 开发链上交付存证应用，实现浏览器端 SHA-256 指纹计算、钱包签名上链、重复摘要拦截及文件完整性校验。
