"use client";

import {
  ArrowDownToLine,
  ArrowRight,
  BadgeCheck,
  Blocks,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Copy,
  FileCheck2,
  FileCode2,
  FileText,
  Fingerprint,
  Globe2,
  Hash,
  LoaderCircle,
  LockKeyhole,
  MoreHorizontal,
  ScanLine,
  Shield,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  isAddress,
} from "viem";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import {
  contractAddress,
  Eip1193Provider,
  localChain,
  ProofEntry,
  proofAbi,
  rpcUrl,
} from "@/lib/chain";

const DEMO_RECORDS: ProofEntry[] = [
  {
    hash: "0x8c4d1eb2bd7a4b711ee8f67b72f6c8a7bdf4e9a2e5671f60c96a260e6d0f122a",
    projectName: "Nova Studio",
    label: "官网交付包 · v2.4.1.zip",
    issuer: "0x71C7…cD42",
    createdAt: 1764683100,
    demo: true,
  },
  {
    hash: "0x4ac8c22a77c0b99be7d20a03f755a4ca7261ebc4f06c8a00a90e8d1425b9f3d1",
    projectName: "Northstar Labs",
    label: "品牌视觉系统 · final.fig",
    issuer: "0x9a2D…113B",
    createdAt: 1764601800,
    demo: true,
  },
  {
    hash: "0x25d21f80da97b3faea997a09e8399e297ce4436fd6717df0747b6f802b6420a9",
    projectName: "Forma Works",
    label: "产品需求文档 · PRD.pdf",
    issuer: "0x71C7…cD42",
    createdAt: 1764515400,
    demo: true,
  },
];

const LOCAL_STORAGE_KEY = "chainproof.localProofs.v1";
const MAX_FILE_SIZE = 50 * 1024 * 1024;

type Notice = { kind: "success" | "error" | "info"; text: string };
type Verification =
  | { state: "verified"; entry: ProofEntry; mode: "chain" | "local" }
  | { state: "not-found"; hash: string }
  | { state: "error"; text: string };

function getPublicClient() {
  return createPublicClient({ chain: localChain, transport: http(rpcUrl) });
}

async function hashFile(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return `0x${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}` as `0x${string}`;
}

function readLocalProofs(): ProofEntry[] {
  try {
    return JSON.parse(window.localStorage.getItem(LOCAL_STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function subscribeToLocalProofs(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("chainproof:proofs-changed", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("chainproof:proofs-changed", onStoreChange);
  };
}

function getLocalProofsSnapshot() {
  try {
    return window.localStorage.getItem(LOCAL_STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function shortHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function formatDate(unixTime: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(unixTime * 1000));
}

function renderFileIcon(label: string, size = 16) {
  const extension = label.split(".").pop()?.toLowerCase();
  if (extension === "pdf") return <FileText size={size} />;
  if (extension === "fig") return <FileCode2 size={size} />;
  return <FileCheck2 size={size} />;
}

export default function Dashboard() {
  const [walletAddress, setWalletAddress] = useState("");
  const [records, setRecords] = useState<ProofEntry[]>([]);
  const localProofSnapshot = useSyncExternalStore(
    subscribeToLocalProofs,
    getLocalProofsSnapshot,
    () => "[]",
  );
  const localProofs = useMemo(() => {
    try {
      return JSON.parse(localProofSnapshot) as ProofEntry[];
    } catch {
      return [];
    }
  }, [localProofSnapshot]);
  const [projectName, setProjectName] = useState("");
  const [recordFile, setRecordFile] = useState<File | null>(null);
  const [recordHash, setRecordHash] = useState("");
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [verification, setVerification] = useState<Verification | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<"record" | "verify" | "connect" | "">("");
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [copied, setCopied] = useState(false);
  const recordInput = useRef<HTMLInputElement>(null);
  const verifyInput = useRef<HTMLInputElement>(null);

  const contractReady = Boolean(
    contractAddress && isAddress(contractAddress),
  );
  const activeMode = contractReady ? "Hardhat 本地网络" : "交互演示模式";
  const visibleRecords = useMemo(
    () => (contractReady ? records : [...localProofs, ...DEMO_RECORDS]),
    [contractReady, records, localProofs],
  );

  const loadChainRecords = useCallback(async () => {
    if (!contractAddress || !isAddress(contractAddress)) return;
    setLoadingRecords(true);
    try {
      const client = getPublicClient();
      const logs = await client.getLogs({
        address: contractAddress,
        event: proofAbi[3],
        fromBlock: 0n,
        toBlock: "latest",
      });
      const entries: ProofEntry[] = logs.flatMap((log) => {
        const args = log.args;
        if (!args.fileHash || !args.issuer || args.createdAt === undefined) return [];
        return [{
          hash: args.fileHash,
          issuer: args.issuer,
          createdAt: Number(args.createdAt),
          projectName: args.projectName ?? "未命名项目",
          label: args.label ?? "交付文件",
          txHash: log.transactionHash ?? undefined,
        }];
      });
      setRecords(entries.reverse());
    } catch {
      setNotice({ kind: "error", text: "无法读取本地链。请先启动 Hardhat 节点并部署合约。" });
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    if (!contractReady) return;
    const timer = window.setTimeout(() => void loadChainRecords(), 0);
    return () => window.clearTimeout(timer);
  }, [contractReady, loadChainRecords]);

  async function connectWallet() {
    setBusy("connect");
    setNotice(null);
    try {
      const ethereum = (window as Window & { ethereum?: Eip1193Provider }).ethereum;
      if (!ethereum) {
        throw new Error("请先安装 MetaMask 钱包，或使用演示模式浏览界面。");
      }
      const client = createWalletClient({ chain: localChain, transport: custom(ethereum) });
      const [account] = await client.requestAddresses();
      if (!account) throw new Error("没有读取到钱包账户。");
      const chainId = await client.getChainId();
      if (chainId !== localChain.id) {
        try {
          await ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
              chainId: "0x7a69",
              chainName: "Hardhat Local",
              nativeCurrency: { name: "Ethereum", symbol: "ETH", decimals: 18 },
              rpcUrls: [rpcUrl],
            }],
          });
          await client.switchChain({ id: localChain.id });
        } catch {
          throw new Error("请在 MetaMask 中添加并切换到 Hardhat Local（Chain ID 31337）。");
        }
      }
      setWalletAddress(account);
      setNotice({ kind: "success", text: "钱包已连接到本地 Hardhat 网络。" });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "连接钱包失败。" });
    } finally {
      setBusy("");
    }
  }

  async function chooseRecordFile(file?: File) {
    setRecordFile(file ?? null);
    setRecordHash("");
    setNotice(null);
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      setRecordFile(null);
      setNotice({ kind: "error", text: "演示版支持 50 MB 以内的文件。" });
      return;
    }
    setBusy("record");
    try {
      setRecordHash(await hashFile(file));
    } catch {
      setNotice({ kind: "error", text: "读取文件失败，请换一个文件再试。" });
    } finally {
      setBusy("");
    }
  }

  async function createProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (!recordFile || !recordHash) {
      setNotice({ kind: "error", text: "先选择需要存证的交付文件。" });
      return;
    }
    if (!projectName.trim()) {
      setNotice({ kind: "error", text: "请填写项目名称。" });
      return;
    }
    setBusy("record");
    try {
      const entry: ProofEntry = {
        hash: recordHash as `0x${string}`,
        projectName: projectName.trim(),
        label: recordFile.name,
        issuer: walletAddress || "本机演示",
        createdAt: Math.floor(Date.now() / 1000),
      };

      if (contractReady && contractAddress) {
        if (!walletAddress) throw new Error("请先连接 MetaMask 钱包再提交链上交易。");
        if (new TextEncoder().encode(entry.projectName).length > 96) {
          throw new Error("项目名称超过合约的 96 字节限制，请缩短内容。中文通常约 32 个字。");
        }
        if (new TextEncoder().encode(entry.label).length > 160) {
          throw new Error("文件名超过合约的 160 字节限制，请重命名后再存证。中文通常约 53 个字。");
        }
        const ethereum = (window as Window & { ethereum?: Eip1193Provider }).ethereum;
        if (!ethereum) throw new Error("找不到 MetaMask 钱包提供器。");
        const publicClient = getPublicClient();
        const existing = await publicClient.readContract({
          address: contractAddress,
          abi: proofAbi,
          functionName: "verifyProof",
          args: [entry.hash],
        });
        if (existing[0]) throw new Error("该文件哈希已在链上登记，无需重复存证。");

        const walletClient = createWalletClient({ chain: localChain, transport: custom(ethereum) });
        const [account] = await walletClient.requestAddresses();
        if (!account) throw new Error("钱包当前没有可用账户。");
        const hash = await walletClient.writeContract({
          address: contractAddress,
          abi: proofAbi,
          functionName: "recordProof",
          args: [entry.hash, entry.projectName, entry.label],
          account,
        });
        await publicClient.waitForTransactionReceipt({ hash });
        setNotice({ kind: "success", text: `链上存证已确认：${shortHash(hash)}` });
        setRecordFile(null);
        setRecordHash("");
        setProjectName("");
        await loadChainRecords();
      } else {
        if (localProofs.some((proof) => proof.hash === entry.hash)) {
          throw new Error("这个文件已在当前浏览器的演示记录中。");
        }
        const next = [entry, ...localProofs];
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("chainproof:proofs-changed"));
        setNotice({ kind: "info", text: "演示记录已保存在当前浏览器；它没有写入区块链。" });
        setRecordFile(null);
        setRecordHash("");
        setProjectName("");
      }
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "存证失败，请稍后重试。" });
    } finally {
      setBusy("");
    }
  }

  async function verifySelectedFile(file?: File) {
    setVerifyFile(file ?? null);
    setVerification(null);
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      setVerification({ state: "error", text: "演示版支持 50 MB 以内的文件。" });
      return;
    }
    setBusy("verify");
    try {
      const hash = await hashFile(file);
      if (contractReady && contractAddress) {
        const proof = await getPublicClient().readContract({
          address: contractAddress,
          abi: proofAbi,
          functionName: "verifyProof",
          args: [hash],
        });
        if (!proof[0]) {
          setVerification({ state: "not-found", hash });
        } else {
          setVerification({
            state: "verified",
            mode: "chain",
            entry: {
              hash,
              issuer: proof[1],
              createdAt: Number(proof[2]),
              projectName: proof[3],
              label: proof[4],
            },
          });
        }
      } else {
        const entry = readLocalProofs().find((proof) => proof.hash === hash);
        setVerification(
          entry
            ? { state: "verified", entry, mode: "local" }
            : { state: "not-found", hash },
        );
      }
    } catch {
      setVerification({ state: "error", text: "校验未完成。检查链节点是否运行，或重新选择文件。" });
    } finally {
      setBusy("");
    }
  }

  async function copyHash(hash: string) {
    await navigator.clipboard.writeText(hash);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  function downloadProof(entry: ProofEntry) {
    const blob = new Blob([JSON.stringify({
      product: "ChainProof",
      version: 1,
      hashAlgorithm: "SHA-256",
      ...entry,
      proofType: entry.demo || !contractReady ? "local-demo" : "evm-chain",
    }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `chainproof-${entry.hash.slice(2, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="ChainProof 首页">
          <span className="brand-mark"><Fingerprint size={22} strokeWidth={1.8} /></span>
          <span>chain<span className="brand-light">proof</span></span>
          <span className="brand-version">BETA</span>
        </a>
        <nav className="main-nav" aria-label="主导航">
          <a className="nav-active" href="#dashboard">工作台</a>
          <a href="#records">存证记录</a>
          <a href="#how-it-works">工作原理</a>
        </nav>
        <div className="topbar-actions">
          <span className={`network-pill ${contractReady ? "network-live" : ""}`}>
            <span className="pulse-dot" /> {contractReady ? "本地链已配置" : "演示环境"}
          </span>
          <button className="wallet-button" onClick={connectWallet} disabled={busy === "connect"}>
            {busy === "connect" ? <LoaderCircle className="spin" size={16} /> : <Wallet size={16} />}
            {walletAddress ? shortAddress(walletAddress) : "连接钱包"}
          </button>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> DELIVERY PROOF, ON-CHAIN</div>
          <h1>让每一次交付，<br /><span>都有据可验。</span></h1>
          <p className="hero-intro">文件不离开你的设备。只把 SHA-256 指纹写入区块链，<br className="desktop-break" />交付之后，任何人都能验证它是否被改动。</p>
          <div className="hero-cta">
            <a className="button-primary" href="#create">创建存证 <ArrowRight size={16} /></a>
            <a className="text-link" href="#how-it-works">了解验证流程 <ArrowDownToLine size={15} /></a>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="orb orb-back" />
          <div className="orb orb-front"><Fingerprint size={88} strokeWidth={0.9} /></div>
          <div className="orbit orbit-a" /><div className="orbit orbit-b" />
          <div className="visual-node node-one"><span /><b>SHA-256</b></div>
          <div className="visual-node node-two"><Blocks size={13} /><b>EVM</b></div>
          <div className="visual-node node-three"><Check size={14} /><b>VERIFIED</b></div>
          <div className="visual-caption">文件指纹 · 链上时间戳 · 可验证记录</div>
        </div>
      </section>

      <section className="stats-row" id="dashboard" aria-label="项目概览">
        <div className="stat-card">
          <span className="stat-icon"><FileCheck2 size={17} /></span>
          <div><span className="stat-label">当前可见记录</span><strong>{contractReady ? records.length.toString().padStart(2, "0") : (localProofs.length + DEMO_RECORDS.length).toString().padStart(2, "0")}</strong></div>
          <span className="stat-note">{contractReady ? "链上事件" : "含示例数据"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><Hash size={17} /></span>
          <div><span className="stat-label">指纹算法</span><strong className="stat-word">SHA-256</strong></div>
          <span className="stat-note">文件级校验</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><Globe2 size={17} /></span>
          <div><span className="stat-label">运行网络</span><strong className="stat-word stat-network">{contractReady ? "Hardhat" : "Preview"}</strong></div>
          <span className="stat-note">{contractReady ? "Chain ID 31337" : "本地交互演示"}</span>
        </div>
        <div className="stat-card stat-privacy">
          <span className="privacy-icon"><LockKeyhole size={16} /></span>
          <div><strong className="privacy-title">隐私优先</strong><span className="privacy-note">文件留在本地设备</span></div>
          <Shield className="privacy-shield" size={28} strokeWidth={1.2} />
        </div>
      </section>

      {notice && (
        <div className={`notice notice-${notice.kind}`} role="status">
          {notice.kind === "success" ? <CheckCircle2 size={17} /> : notice.kind === "error" ? <CircleHelp size={17} /> : <BadgeCheck size={17} />}
          <span>{notice.text}</span>
          <button aria-label="关闭提示" onClick={() => setNotice(null)}><X size={16} /></button>
        </div>
      )}

      <section className="workspace-grid">
        <div className="primary-column">
          <article className="panel create-panel" id="create">
            <div className="panel-heading">
              <div><span className="section-kicker">01 / RECORD</span><h2>创建交付存证</h2></div>
              <span className="panel-icon"><Fingerprint size={20} /></span>
            </div>
            <p className="panel-description">生成文件指纹并登记到 {contractReady ? "本地 EVM 区块链" : "演示环境"}。</p>
            <form onSubmit={createProof}>
              <label className="field-label" htmlFor="projectName">项目名称 <span>必填</span></label>
              <input
                id="projectName"
                className="text-input"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                maxLength={96}
                placeholder="例如：品牌官网改版"
              />
              <label className="field-label file-label">交付文件 <span>最大 50 MB</span></label>
              <input
                ref={recordInput}
                className="visually-hidden"
                type="file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.currentTarget.value = "";
                  void chooseRecordFile(file);
                }}
              />
              <button type="button" className={`file-drop ${recordFile ? "file-selected" : ""}`} onClick={() => recordInput.current?.click()}>
                <span className="upload-icon">{recordFile ? renderFileIcon(recordFile.name, 21) : <Upload size={21} />}</span>
                <span className="file-drop-copy"><strong>{recordFile ? recordFile.name : "点击选择交付文件"}</strong><small>{recordFile ? `${(recordFile.size / 1024 / 1024).toFixed(2)} MB · 文件仅在浏览器读取` : "PDF、ZIP、图片、设计稿等 · 文件不会上传"}</small></span>
                {recordFile ? <CheckCircle2 className="file-check" size={18} /> : <span className="browse-label">浏览文件</span>}
              </button>
              {recordHash && <div className="hash-preview"><Hash size={13} /><span>{shortHash(recordHash)}</span><button type="button" className="hash-copy" onClick={() => void copyHash(recordHash)} aria-label="复制文件指纹">{copied ? <Check size={12} /> : <Copy size={12} />}</button><span className="hash-ready">{copied ? "已复制" : "指纹已生成"}</span></div>}
              {contractReady && <div className="public-note"><Globe2 size={13} /><span>项目名、文件名和指纹会公开写入链上，请勿填写敏感信息。</span></div>}
              <button className="submit-button" type="submit" disabled={busy === "record" || !recordFile || !recordHash}>
                {busy === "record" ? <LoaderCircle className="spin" size={17} /> : contractReady ? <Blocks size={17} /> : <Fingerprint size={17} />}
                {busy === "record" ? "处理中…" : contractReady ? "签名并写入区块链" : "在本机创建演示存证"}
                {!busy && <ArrowRight size={16} />}
              </button>
              <p className="form-footnote"><LockKeyhole size={12} /> {contractReady ? "写入前会先在链上检查重复哈希；交易需要钱包签名。" : "演示记录只保存在当前浏览器，不会写入区块链。"}</p>
            </form>
          </article>

          <article className="panel records-panel" id="records">
            <div className="panel-heading records-heading">
              <div><span className="section-kicker">02 / LEDGER</span><h2>最近存证</h2></div>
              <div className="records-controls">
                <span className="records-count">{visibleRecords.length} 条记录</span>
                <button className="icon-button" aria-label="刷新记录" onClick={() => contractReady && void loadChainRecords()} disabled={loadingRecords}>
                  <LoaderCircle className={loadingRecords ? "spin" : ""} size={16} />
                </button>
                <button className="icon-button" aria-label="更多选项"><MoreHorizontal size={18} /></button>
              </div>
            </div>
            <div className="records-table-wrap">
              <table className="records-table">
                <thead><tr><th>文件 / 哈希</th><th>项目</th><th>发起人</th><th>时间</th><th aria-label="操作" /></tr></thead>
                <tbody>
                  {visibleRecords.slice(0, 5).map((entry, index) => {
                    return <tr key={`${entry.hash}-${index}`}>
                      <td><div className="file-cell"><span className="record-file-icon">{renderFileIcon(entry.label)}</span><span><strong>{entry.label}</strong><small>{shortHash(entry.hash)} <em className={`record-tag ${entry.demo ? "tag-sample" : entry.issuer === "本机演示" ? "tag-local" : "tag-chain"}`}>{entry.demo ? "样例" : entry.issuer === "本机演示" ? "本机" : "链上"}</em></small></span></div></td>
                      <td><span className="project-cell">{entry.projectName}</span></td>
                      <td><span className="issuer-cell">{entry.issuer === "本机演示" ? "本机演示" : shortAddress(entry.issuer)}</span></td>
                      <td><span className="time-cell">{formatDate(entry.createdAt)}</span></td>
                      <td><button className="icon-button row-action" title="下载存证凭证" onClick={() => downloadProof(entry)}><ArrowDownToLine size={15} /></button></td>
                    </tr>;
                  })}
                  {visibleRecords.length === 0 && <tr><td colSpan={5} className="empty-row">还没有存证记录。选择一个交付文件开始体验。</td></tr>}
                </tbody>
              </table>
            </div>
            {!contractReady && <p className="demo-footnote"><span className="demo-dot" /> 展示记录仅供界面预览；本机创建的演示记录会单独标记。</p>}
          </article>
        </div>

        <aside className="side-column">
          <article className="panel verify-panel">
            <div className="panel-heading">
              <div><span className="section-kicker">03 / VERIFY</span><h2>验证文件</h2></div>
              <span className="verify-mark"><ScanLine size={19} /></span>
            </div>
            <p className="panel-description">选择收到的文件，重新计算指纹并查询存证记录。</p>
              <input ref={verifyInput} className="visually-hidden" type="file" onChange={(event) => {
                const file = event.target.files?.[0];
                event.currentTarget.value = "";
                void verifySelectedFile(file);
              }} />
            <button className="verify-drop" onClick={() => verifyInput.current?.click()} disabled={busy === "verify"}>
              {busy === "verify" ? <LoaderCircle className="spin" size={22} /> : <ScanLine size={22} />}
              <strong>{verifyFile ? verifyFile.name : "选择文件开始校验"}</strong>
              <span>{verifyFile ? "点击重新选择" : "文件不会离开你的设备"}</span>
            </button>
            {verification?.state === "verified" && <div className={`verification-result result-${verification.mode}`}>
              <div className="result-title"><CheckCircle2 size={17} /><strong>{verification.mode === "chain" ? "链上验证通过" : "本地演示记录匹配"}</strong></div>
              <div className="result-meta"><span>项目</span><b>{verification.entry.projectName}</b></div>
              <div className="result-meta"><span>记录时间</span><b>{formatDate(verification.entry.createdAt)}</b></div>
              <div className="result-hash">{shortHash(verification.entry.hash)}</div>
            </div>}
            {verification?.state === "not-found" && <div className="verification-result result-miss"><div className="result-title"><CircleHelp size={17} /><strong>没有找到匹配记录</strong></div><p>文件指纹与当前网络中的存证记录不匹配。</p><div className="result-hash">{shortHash(verification.hash)}</div></div>}
            {verification?.state === "error" && <div className="verification-result result-error"><div className="result-title"><CircleHelp size={17} /><strong>校验失败</strong></div><p>{verification.text}</p></div>}
            <div className="verify-explainer"><span><Shield size={14} /></span><p>文件内容只用于在本机计算 SHA-256 指纹，不会上传或储存在链上。</p></div>
          </article>

          <article className="panel network-panel">
            <div className="network-heading"><span className="chain-emblem"><Blocks size={17} /></span><div><span className="section-kicker">NETWORK STATUS</span><h3>{activeMode}</h3></div><span className="status-tag"><i />{contractReady ? "已配置" : "预览"}</span></div>
            <div className="network-detail"><span>链 ID</span><strong>{contractReady ? localChain.id : "—"}</strong></div>
            <div className="network-detail"><span>合约地址</span><strong>{contractReady ? `${contractAddress!.slice(0, 7)}…${contractAddress!.slice(-5)}` : "未部署"}</strong></div>
            <div className="network-detail"><span>记录读取</span><strong>{contractReady ? "链上事件" : "演示数据"}</strong></div>
            {!contractReady && <a className="setup-link" href="#how-it-works">部署本地合约 <ArrowRight size={14} /></a>}
          </article>

          <article className="how-card" id="how-it-works">
            <div className="how-heading"><span className="how-icon"><LockKeyhole size={17} /></span><div><span className="section-kicker">PRIVATE BY DESIGN</span><h3>怎么保证隐私？</h3></div></div>
            <div className="how-steps">
              <div><span>1</span><p><strong>本机计算指纹</strong><small>SHA-256 将文件转成唯一摘要</small></p></div>
              <div><span>2</span><p><strong>摘要写入合约</strong><small>链上保存哈希、项目名和交付标签</small></p></div>
              <div><span>3</span><p><strong>接收方独立校验</strong><small>同一文件会得到相同指纹</small></p></div>
            </div>
            <a className="how-link" href="https://github.com/" target="_blank" rel="noreferrer">查看项目说明 <ArrowRight size={14} /></a>
          </article>
        </aside>
      </section>

      <footer className="site-footer">
        <span>© 2026 ChainProof · 链上交付存证</span>
        <span><span className="footer-pulse" /> {contractReady ? "合约模式" : "交互演示模式"} · {activeMode}</span>
        <a href="#top">返回顶部 <ChevronDown className="footer-up" size={14} /></a>
      </footer>
    </main>
  );
}
