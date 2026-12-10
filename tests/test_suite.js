const assert = require('assert');
const http = require('http');
const { createServer } = require('../scripts/local_server');
const { runSafePython } = require('../api/_python_sandbox');

function requestJson(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
          : {}
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, raw, json: JSON.parse(raw) });
          } catch (_) {
            resolve({ status: res.statusCode, raw, json: null });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('=== BhashaCode AI Full Automated Test Suite ===');
  let passed = 0;

  // Unit Test 1: Safe Python sandbox — reverse range, def, list comprehension, while
  {
    const r = runSafePython('nums = [x * x for x in range(1, 6)]\nprint(sum(nums))');
    assert.strictEqual(r.safe, true);
    assert.strictEqual(r.output, '55');
    console.log('PASS [Unit 1]: List comprehension & sum() -> 55');
    passed++;
  }
  {
    const r = runSafePython('def add_up(n):\n    total = 0\n    for i in range(1, n + 1):\n        total += i\n    return total\nprint(add_up(10))');
    assert.strictEqual(r.safe, true);
    assert.strictEqual(r.output, '55');
    console.log('PASS [Unit 2]: Custom Python def + return + loop -> 55');
    passed++;
  }
  {
    const r = runSafePython('for i in range(5, 0, -1):\n    print(i, end=" ")');
    assert.strictEqual(r.safe, true);
    assert.strictEqual(r.output, '5 4 3 2 1');
    console.log('PASS [Unit 3]: Negative-step reverse range(5, 0, -1)');
    passed++;
  }

  // Security Tests (Restricted Sandbox)
  for (const [label, badCode] of [
    ['Block import os', 'import os\nprint(os.listdir("."))'],
    ['Block open() file read', 'print(open("/etc/passwd").read())'],
    ['Block eval()/exec()', 'eval("1+1")'],
    ['Block __class__ dunder', 'x = "".__class__.__mro__'],
    ['Block infinite while loop', 'while True:\n    pass']
  ]) {
    const r = runSafePython(badCode);
    assert.strictEqual(r.safe, false, `${label} MUST be rejected!`);
    console.log(`PASS [Security]: ${label} -> ${r.status}`);
    passed++;
  }

  // Live HTTP Integration Tests
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    // 1. HTML Frontend loads
    const home = await requestJson(port, 'GET', '/');
    assert.strictEqual(home.status, 200);
    assert(home.raw.includes('BhashaCode AI'));
    console.log('PASS [HTTP 1]: GET / renders BhashaCode AI HTML');
    passed++;

    // 2. Telugu flagship prompt ("1 nundi 10 varaku numbers print cheyyi")
    const tel = await requestJson(port, 'POST', '/api/translate', {
      prompt: '1 nundi 10 varaku numbers print cheyyi',
      language: 'telugu'
    });
    assert.strictEqual(tel.status, 200);
    assert(tel.json.pythonCode.includes('range(1, 11)'));
    assert(tel.json.overallExplanation.includes('ఈ కోడ్ 1 నుంచి 10 వరకు'));
    assert.strictEqual(tel.json.execution.safe, true);
    assert.strictEqual(tel.json.execution.output, '1 2 3 4 5 6 7 8 9 10');
    console.log('PASS [HTTP 2]: Telugu demo -> Python + Telugu Unicode + Output "1..10"');
    passed++;

    // 3. Hindi even sum prompt
    const hin = await requestJson(port, 'POST', '/api/translate', {
      prompt: '1 se 20 tak even numbers aur unka sum print karo',
      language: 'hindi'
    });
    assert.strictEqual(hin.status, 200);
    assert(hin.json.overallExplanation.includes('यह प्रोग्राम'));
    assert(hin.json.execution.output.includes('110'));
    console.log('PASS [HTTP 3]: Hindi demo -> Python + Hindi Unicode + Sum 110');
    passed++;

    // 4. Telugu list largest number
    const maxRes = await requestJson(port, 'POST', '/api/translate', {
      prompt: 'oka list lo unna pedda number (largest) ni find cheyyi',
      language: 'telugu'
    });
    assert.strictEqual(maxRes.status, 200);
    assert(maxRes.json.execution.output.includes('89'));
    console.log('PASS [HTTP 4]: Telugu largest-in-list -> 89');
    passed++;

    // 5. English prime numbers
    const pr = await requestJson(port, 'POST', '/api/translate', {
      prompt: 'Print all prime numbers up to 30',
      language: 'english'
    });
    assert.strictEqual(pr.status, 200);
    assert(pr.json.execution.output.includes('29'));
    console.log('PASS [HTTP 5]: English primes up to 30 -> verified');
    passed++;

    // 6. Execute API rejects unsafe code
    const badExec = await requestJson(port, 'POST', '/api/execute', {
      code: 'import sys\nprint(sys.version)'
    });
    assert.strictEqual(badExec.status, 200);
    assert.strictEqual(badExec.json.safe, false);
    assert.strictEqual(badExec.json.status, 'BLOCKED_BY_SANDBOX');
    console.log('PASS [HTTP 6]: POST /api/execute blocked import sys safely');
    passed++;

    // 7. Challenges API in Telugu/Hindi
    const ch = await requestJson(port, 'GET', '/api/challenges?language=telugu');
    assert.strictEqual(ch.status, 200);
    assert(Array.isArray(ch.json.challenges) && ch.json.challenges.length >= 4);
    console.log('PASS [HTTP 7]: GET /api/challenges returns regional challenges');
    passed++;

    // 8. Transparent Token Metering included in /api/translate (0% hidden cut)
    assert(tel.json.tokenMetering && tel.json.tokenMetering.hiddenPlatformCutPct === 0);
    assert(tel.json.tokenMetering.peerDirectPct === 100);
    console.log('PASS [HTTP 8]: Transparent tokenMetering returns 0% hidden cut');
    passed++;

    // 9. GET /api/web3 config & ledger (Base Sepolia 84532 + Solana Devnet)
    const w3Get = await requestJson(port, 'GET', '/api/web3');
    assert.strictEqual(w3Get.status, 200);
    assert.strictEqual(w3Get.json.networks.baseSepolia.chainId, 84532);
    assert.strictEqual(w3Get.json.pricing.hiddenPlatformCutPct, 0);
    console.log('PASS [HTTP 9]: GET /api/web3 serves Base Sepolia & Solana config');
    passed++;

    // 10. Prepare EIP-712 UsageSettlement typed payload
    const eip = await requestJson(port, 'POST', '/api/web3', {
      action: 'prepare_eip712',
      user: '0x1111111111111111111111111111111111111111',
      peerRecipient: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      tokensUsed: 50
    });
    assert.strictEqual(eip.status, 200);
    assert.strictEqual(eip.json.domain.chainId, 84532);
    assert.strictEqual(eip.json.hiddenPlatformCutPct, 0);
    console.log('PASS [HTTP 10]: POST /api/web3 prepare_eip712 verified');
    passed++;

    // 11. Settle P2P via Phantom & reject invalid self-transfer
    const phantomSettle = await requestJson(port, 'POST', '/api/web3', {
      action: 'settle',
      walletType: 'Phantom Wallet',
      sender: '5xK9bH3pV7rT2mN8qL4wZ6yF1cD9sP4qBhashaLG09',
      peerRecipient: '9vR2kL8zMentorWalletAddress',
      tokensUsed: 32,
      txOrSig: 'ed25519_test_sig_123456'
    });
    assert.strictEqual(phantomSettle.status, 200);
    assert.strictEqual(phantomSettle.json.record.hiddenPlatformCutPct, 0);
    const badSelf = await requestJson(port, 'POST', '/api/web3', {
      action: 'settle',
      walletType: 'Base Sepolia EVM',
      sender: '0x1111111111111111111111111111111111111111',
      peerRecipient: '0x1111111111111111111111111111111111111111',
      tokensUsed: 10,
      txOrSig: '0xabc'
    });
    assert.strictEqual(badSelf.status, 400);
    console.log('PASS [HTTP 11]: Phantom P2P settle + self-transfer rejection verified');
    passed++;

    console.log(`\nALL ${passed} TESTS PASSED SUCCESSFULLY!`);
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
