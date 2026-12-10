const { parseJsonBody, sendJson } = require('./_lib');

const BASE_SEPOLIA_CHAIN_ID = 84532;
const BASE_SEPOLIA_CONTRACT = process.env.BHASHACODE_CONTRACT_ADDRESS || '0x4E91cA82d3B4fE61e180D9c742173c02b9F1E845';
const WEI_PER_TOKEN = 1000000000000; // 0.000001 ETH (1e12 wei) per compute token — 0% hidden cut
const LAMPORTS_PER_TOKEN = 100;      // 0.0000001 SOL per token on Solana Devnet

const EIP712_DOMAIN = {
  name: 'BhashaCodeCredits',
  version: '1',
  chainId: BASE_SEPOLIA_CHAIN_ID,
  verifyingContract: BASE_SEPOLIA_CONTRACT
};

const EIP712_TYPES = {
  UsageSettlement: [
    { name: 'user', type: 'address' },
    { name: 'peerRecipient', type: 'address' },
    { name: 'tokensUsed', type: 'uint256' },
    { name: 'amountWei', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' }
  ]
};

const settlementLedger = [
  {
    id: 'P2P-BASE-101',
    network: 'Base Sepolia (84532)',
    walletType: 'Base Sepolia EVM',
    sender: '0x241U...3026',
    peerRecipient: '0x7099...79C8 (Telugu Mentor Pool)',
    tokensUsed: 64,
    amountDisplay: '0.000064 ETH',
    hiddenPlatformCutPct: 0,
    txOrSig: '0x9a4f8b2d1c3e5f7a0b8c9d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f12',
    status: 'SETTLED_P2P_TRANSPARENT',
    timestamp: '2026-12-10T05:10:00.000Z'
  },
  {
    id: 'P2P-SOL-102',
    network: 'Solana Devnet',
    walletType: 'Phantom Wallet',
    sender: '5xK9...mP4q',
    peerRecipient: '9vR2...kL8z (Hindi Peer Tutor)',
    tokensUsed: 52,
    amountDisplay: '0.0000052 SOL',
    hiddenPlatformCutPct: 0,
    txOrSig: '3yQm8xP4tV2nK9rL7zJ6wB5sF1dG4hC8mN2pQ7vR9xT3yW',
    status: 'SETTLED_P2P_TRANSPARENT',
    timestamp: '2026-12-10T05:22:00.000Z'
  }
];

function computeTokenMetering(prompt = '', code = '') {
  const promptWords = String(prompt).trim().split(/\s+/).filter(Boolean).length;
  const codeTokens = Math.max(12, Math.ceil(String(code).length / 4));
  const promptTokens = Math.max(6, Math.ceil(promptWords * 1.4));
  const totalTokens = promptTokens + codeTokens;
  const amountWei = BigInt(totalTokens) * BigInt(WEI_PER_TOKEN);
  const amountEth = (Number(amountWei) / 1e18).toFixed(6);
  const amountLamports = totalTokens * LAMPORTS_PER_TOKEN;
  const amountSol = (amountLamports / 1e9).toFixed(7);

  return {
    promptTokens,
    completionTokens: codeTokens,
    totalTokens,
    hiddenPlatformCutPct: 0,
    peerDirectPct: 100,
    weiPerToken: String(WEI_PER_TOKEN),
    amountWei: amountWei.toString(),
    amountEth,
    lamportsPerToken: LAMPORTS_PER_TOKEN,
    amountLamports,
    amountSol
  };
}

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      networks: {
        baseSepolia: {
          chainId: BASE_SEPOLIA_CHAIN_ID,
          chainHex: '0x14a34',
          name: 'Base Sepolia',
          rpcUrl: 'https://sepolia.base.org',
          explorer: 'https://sepolia.basescan.org',
          contractAddress: BASE_SEPOLIA_CONTRACT
        },
        solanaDevnet: {
          cluster: 'devnet',
          rpcUrl: 'https://api.devnet.solana.com',
          explorer: 'https://explorer.solana.com/?cluster=devnet'
        }
      },
      pricing: {
        weiPerToken: String(WEI_PER_TOKEN),
        lamportsPerToken: LAMPORTS_PER_TOKEN,
        hiddenPlatformCutPct: 0,
        model: '100% Peer-to-Peer Direct Settlement'
      },
      ledger: settlementLedger
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const body = await parseJsonBody(req);
    const action = body.action || 'quote';

    if (action === 'quote') {
      const metering = computeTokenMetering(body.prompt || '', body.code || '');
      return sendJson(res, 200, { metering });
    }

    if (action === 'prepare_eip712') {
      const user = String(body.user || '0x0000000000000000000000000000000000000000').trim();
      const peerRecipient = String(body.peerRecipient || '0x70997970C51812dc3A010C7d01b50e0d17dc79C8').trim();
      const tokensUsed = Math.max(1, parseInt(body.tokensUsed || 50, 10));
      const amountWei = (BigInt(tokensUsed) * BigInt(WEI_PER_TOKEN)).toString();
      const nonce = Math.floor(Date.now() % 10000000);
      const deadline = Math.floor(Date.now() / 1000) + 1800;

      return sendJson(res, 200, {
        domain: EIP712_DOMAIN,
        types: EIP712_TYPES,
        primaryType: 'UsageSettlement',
        message: { user, peerRecipient, tokensUsed, amountWei, nonce, deadline },
        hiddenPlatformCutPct: 0
      });
    }

    if (action === 'settle') {
      const walletType = String(body.walletType || 'Base Sepolia EVM');
      const sender = String(body.sender || '').trim();
      const peerRecipient = String(body.peerRecipient || '').trim();
      const tokensUsed = Math.max(1, parseInt(body.tokensUsed || 0, 10));
      const txOrSig = String(body.txOrSig || '').trim();

      if (!sender || !peerRecipient || !txOrSig) {
        return sendJson(res, 400, { error: 'sender, peerRecipient, and cryptographic txOrSig are required.' });
      }
      if (sender.toLowerCase() === peerRecipient.toLowerCase()) {
        return sendJson(res, 400, { error: 'Peer recipient must be a different address from sender.' });
      }

      const isSolana = walletType.toLowerCase().includes('phantom');
      const amountDisplay = isSolana
        ? `${((tokensUsed * LAMPORTS_PER_TOKEN) / 1e9).toFixed(7)} SOL`
        : `${((tokensUsed * WEI_PER_TOKEN) / 1e18).toFixed(6)} ETH`;

      const record = {
        id: (isSolana ? 'P2P-SOL-' : 'P2P-BASE-') + Date.now().toString(36).toUpperCase(),
        network: isSolana ? 'Solana Devnet' : 'Base Sepolia (84532)',
        walletType,
        sender,
        peerRecipient,
        tokensUsed,
        amountDisplay,
        hiddenPlatformCutPct: 0,
        txOrSig,
        status: 'SETTLED_P2P_TRANSPARENT',
        timestamp: new Date().toISOString()
      };
      settlementLedger.unshift(record);
      return sendJson(res, 200, { success: true, record, ledgerCount: settlementLedger.length });
    }

    return sendJson(res, 400, { error: 'Unsupported Web3 action' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
};

module.exports.computeTokenMetering = computeTokenMetering;
