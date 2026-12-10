# BhashaCode AI — Programming Without Language Barriers

> **Bharatiya Bhasha Utsav — Hackathon for Language Applications and Tools (10 Dec 2026)**  
> **Problem Statement #25 (`Social Impact Solutions`)**  
> *"Develop an AI tutor that explains educational concepts in students' mother tongues and provides interactive questions and answers."*  
> **Expected Prototype:** Regional-Language AI Learning Companion (`Telugu`, `Hindi`, & `English`)

[![Live on Vercel](https://img.shields.io/badge/Live%20Demo-bhashacode--ai.vercel.app-0F766E?style=flat-square)](https://bhashacode-ai.vercel.app)
[![Node Tests](https://img.shields.io/badge/Node.js%20Tests-19%2F19%20Passed-15803D?style=flat-square)](#testing)
[![Python Sandbox](https://img.shields.io/badge/Python%20AST%20Tests-6%2F6%20Passed-1D4ED8?style=flat-square)](#testing)
[![Base Sepolia & Phantom](https://img.shields.io/badge/Web3%20P2P%20Cut-0%25%20Hidden%20Fee-EA580C?style=flat-square)](#web3-peer-to-peer-token-metering)

- **Live Deployed Web Studio:** https://bhashacode-ai.vercel.app
- **Official Hackathon Deck (6 Slides):** [BHASHACODE_AI_HACKATHON_DECK.pptx](docs/BHASHACODE_AI_HACKATHON_DECK.pptx) | [BHASHACODE_AI_HACKATHON_DECK.pdf](docs/BHASHACODE_AI_HACKATHON_DECK.pdf)
- **Team Name:** **Claude maxx**
- **Participant:** **Jeedimetla Charan** (Roll No: `241U1R3026` · Branch: `CSE-DS`) — Aurora Higher Education and Research Academy
- **Faculty Coordinator:** Prof. K. Ravikanth, Dept. of CSE (Centre for Talent Enrichment)

---

## 1. The Problem Statement (PS-25)

Millions of students across India from **Telugu, Hindi, and regional-medium backgrounds** grasp logical reasoning clearly in their mother tongues, yet face steep friction when learning programming because:
1. Almost all coding tutorials, documentation, and error messages are strictly in **English**.
2. Learners naturally think in **Telugu**, **Hindi**, or code-mixed **Tenglish / Hinglish** (e.g., `"1 nundi 10 varaku numbers print cheyyi"`).
3. Existing AI wrappers either dump raw code without mother-tongue step-by-step pedagogy or execute AI code unsafely via unrestricted Python `exec()` / `eval()`.
4. Centralized credit platforms deduct student AI tokens opaquely with hidden fees.

---

## 2. How BhashaCode AI Solves It

**BhashaCode AI** turns native voice or text queries into **safe, executable Python code**, pairs every line with a **mother-tongue explanation (`తెలుగు`, `हिन्दी`, or `English`)**, offers **interactive Practice Challenges & Q&A**, and protects execution inside a **Zero-`exec()` AST Restricted Sandbox**.

```mermaid
flowchart LR
    U["Telugu / Hindi / English<br/>Text or Mic Voice (ASR)"] --> NLU["Groq / xAI Grok API<br/>+ 1 ms Regional NLU Fallback"]
    NLU --> TUTOR["Line-by-Line Mother-Tongue<br/>Explanation & Q&A Challenge"]
    NLU --> SBX["AST Restricted Python Sandbox<br/>(Zero exec/eval · 2,500-Step Limit)"]
    SBX --> OUT["Live Output + Security Audit"]
    NLU --> WEB3["Web3 P2P Credits (0% Cut)<br/>Phantom Solana + Base Sepolia EIP-712"]
```

---

## 3. Core Features

1. **Multilingual & Code-Mixed Input (`తెలుగు`, `हिन्दी`, `English`):** Automatically understands **Tenglish** (`"1 nundi 10 varaku numbers print cheyyi"`), **Hinglish** (`"1 se 20 tak even numbers aur unka sum print karo"`), Telugu Unicode, Hindi Unicode, and English.
2. **Voice-to-Code (`Mic Voice`):** Built-in browser **Web Speech API** (`te-IN`, `hi-IN`, `en-IN`) allows hands-free regional speech instructions.
3. **Line-by-Line Mother-Tongue Tutor (`Beginner Mode`):** Breaks generated Python down line by line in native script with beginner tips (`చిట్కా` / `टिप`) and conceptual clarity.
4. **Interactive Practice Challenges (`Practice Challenges` Tab):** Curated bilingual tasks (`CH-01` to `CH-04`) with expected outputs and guided hints loaded straight into the editor.
5. **Restricted Python Execution Sandbox (Zero `exec()` / Zero `eval()`):**
   - Custom bounded interpreter implemented in both Node.js ([api/_python_sandbox.js](api/_python_sandbox.js)) for instant Vercel Edge execution and Python `ast` ([sandbox/safe_python.py](sandbox/safe_python.py)).
   - Enforces a strict whitelist (`for`, `while`, `if/elif/else`, `def`, lists, comprehensions, f-strings, `range`, `print`, `sum`, `min`, `max`, `len`, `sorted`, `reversed`, `enumerate`).
   - Blocks `import`, `os`, `sys`, `open()`, `eval()`, `exec()`, `globals()`, `getattr()`, and `__dunder__` escapes (`BLOCKED_BY_SANDBOX`).
   - Caps loops at **`2,500` steps**, `range()` at **`500` elements**, and output at **`200` lines**.
6. **Live Editable Studio (`main.py`):** Learners can modify parameters or test challenges in real time with AST node & step telemetry.
7. **One-Click Security & Language Demos:** Instant buttons for `Telugu: 1 to 10 Print`, `Hindi: Even Sum (1–20)`, `Telugu: Largest in List`, `English: Prime Numbers`, and `Test Blocked Attack`.
8. **Transparent Peer-to-Peer Web3 Token Credits (`0%` Hidden Cut):** Real-time compute token metering (`Prompt + Completion`) with **Phantom Wallet (Solana Devnet)** and **Base Sepolia (Chain ID `84532` EIP-712)**.

---

## 4. Web3 Peer-to-Peer Token Metering & Dual Wallets

Traditional platforms apply opaque server-side credit cuts. BhashaCode AI replaces hidden deductions with auditable P2P settlement:
- **Zero Platform Fee:** `HIDDEN_PLATFORM_CUT_BPS = 0` (`100%` settles peer-to-peer to mentor/creator addresses).
- **Base Sepolia EVM (`Chain ID: 84532`):** [contracts/BhashaCodeMeteredCredits.sol](contracts/BhashaCodeMeteredCredits.sol) verifies `EIP-712 UsageSettlement` user signatures, prevents replay via `usedNonces[user][nonce]`, and executes direct transfers (`settleUsageP2P` / `peerTransferDirect`).
- **Phantom Wallet (Solana Devnet):** Connects `window.phantom.solana` and signs Ed25519 P2P attestations via `signMessage`.

---

## 5. Project Structure

```text
bhashacode-ai/
├── api/
│   ├── _lib.js                    # Groq / xAI Grok client + deterministic Regional NLU engine
│   ├── _python_sandbox.js         # Zero-exec() bounded restricted Python interpreter
│   ├── translate.js               # POST /api/translate (NL -> Python + Explanation + Token Meter)
│   ├── execute.js                 # POST /api/execute (AST-validated code execution)
│   ├── challenges.js              # GET /api/challenges (Telugu / Hindi / English exercises)
│   └── web3.js                    # GET/POST /api/web3 (EIP-712 & Phantom P2P ledger)
├── contracts/
│   └── BhashaCodeMeteredCredits.sol # Base Sepolia 0%-cut EIP-712 credit settlement contract
├── docs/
│   ├── BHASHACODE_AI_HACKATHON_DECK.pptx
│   ├── BHASHACODE_AI_HACKATHON_DECK.pdf
│   ├── hackathon_banner.jpg
│   └── sih_arch_flow.png
├── public/
│   ├── index.html                 # Warm natural Studio UI (Coding, Challenges, Sandbox, Web3)
│   ├── styles.css                 # Minimal paper-white theme + Noto Sans Telugu / Devanagari
│   └── app.js                     # Voice ASR, sandbox telemetry, & Phantom / Base Sepolia flows
├── sandbox/
│   └── safe_python.py             # Python ast.NodeVisitor reference sandbox (zero exec/eval)
├── scripts/
│   ├── local_server.js            # Zero-dependency Node dev server (http://localhost:3000)
│   └── generate_sih_ppt.py        # 6-slide SIH 2026 presentation + PDF generator
├── tests/
│   ├── test_suite.js              # 19 Node.js unit, security, HTTP & Web3 integration tests
│   └── test_safe_python.py        # 6 Python AST sandbox unit tests
├── package.json
└── vercel.json
```

---

## 6. Quick Start & Local Development

### Prerequisites
- Node.js `>= 18.0`
- Python `>= 3.10` (optional, for running Python AST unit tests & SIH PPT generator)

### Run Locally
```bash
git clone https://github.com/JeedimetlaCharan704/bhashacode-ai.git
cd bhashacode-ai
npm start
# Open http://localhost:3000
```

### Optional Live AI Configuration
BhashaCode AI runs completely out of the box using its built-in **Regional NLU Engine**. To enable open-ended generative prompts via Groq or xAI Grok:
1. Click **`Grok / Groq API Key`** in the web header and paste your `gsk_...` or `xai-...` key, **or**
2. Set `GROK_API_KEY` / `GROQ_API_KEY` in Vercel Environment Variables (`.env` locally).

---

## 7. API Reference

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/translate` | `POST` | Translates Telugu/Hindi/English prompt $\rightarrow$ Python code, native line-by-line explanation, sandbox output, and `0%`-cut `tokenMetering`. |
| `/api/execute` | `POST` | Executes edited Python code inside the bounded AST-checked sandbox and returns security audit telemetry. |
| `/api/challenges` | `GET` | Returns localized beginner & intermediate Python challenges (`?language=telugu\|hindi\|english`). |
| `/api/web3` | `GET` / `POST` | Serves Base Sepolia (`84532`) & Solana Devnet config, builds `EIP-712 UsageSettlement` typed data, and records P2P settlements. |

---

## 8. Testing

Run the full automated verification suites:

```bash
# 1. Node.js Unit, Security Guardrail, HTTP & Web3 Suite (19/19 Tests)
npm test

# 2. Python AST Restricted Sandbox Unit Tests (6/6 Tests)
python -m unittest discover -s tests -v
```

**Verified Test Coverage:**
- Multilingual NLU translation (`1 nundi 10 varaku numbers print cheyyi` $\rightarrow$ `1 2 3 4 5 6 7 8 9 10`, Hindi even sum `110`, Telugu largest `89`, primes up to `30`).
- AST Security blocking (`import os`, `open('/etc/passwd')`, `eval()`, `exec()`, `.__class__`, infinite `while True:` `2,500`-step halt).
- Web3 zero-cut metering, `chainId: 84532` EIP-712 signing payload, Phantom settlement, and invalid self-transfer (`HTTP 400`) guard.

---

## 9. Attribution & License
Built by **Team Claude maxx — Jeedimetla Charan (`241U1R3026`, Branch: `CSE-DS`)** at Aurora Higher Education and Research Academy as a multilingual programming tutor aligned with India's regional-language AI ecosystem (**BHASHINI**, **AI4Bharat / IndicTrans2**, and **Sarvam AI**). Released for educational and hackathon demonstration purposes under the MIT License.
