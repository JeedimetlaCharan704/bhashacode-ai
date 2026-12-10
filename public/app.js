let activeLang = 'telugu';

const DEMOS = {
  telugu_loop: {
    lang: 'telugu',
    prompt: '1 nundi 10 varaku numbers print cheyyi'
  },
  hindi_even: {
    lang: 'hindi',
    prompt: '1 se 20 tak even numbers aur unka sum print karo'
  },
  telugu_max: {
    lang: 'telugu',
    prompt: 'oka list lo unna pedda number (largest) ni find cheyyi'
  },
  english_prime: {
    lang: 'english',
    prompt: 'Print all prime numbers up to 30'
  }
};

function getStoredConfig() {
  return {
    key: localStorage.getItem('bhashacode_api_key') || '',
    provider: localStorage.getItem('bhashacode_provider') || 'groq'
  };
}

function updateEngineBadge() {
  const cfg = getStoredConfig();
  const el = document.getElementById('engine-badge');
  el.textContent = cfg.key ? `Live ${cfg.provider.toUpperCase()} AI + AST Sandbox` : 'Grok Engine + AST Sandbox';
}

function setLanguage(lang) {
  activeLang = lang;
  document.querySelectorAll('.lang-pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.lang === lang);
    if (b.dataset.lang !== lang) {
      b.classList.add('bg-white', 'text-slate-700');
    } else {
      b.classList.remove('bg-white', 'text-slate-700');
    }
  });
  const names = { telugu: 'Telugu (తెలుగు)', hindi: 'Hindi (हिन्दी)', english: 'English' };
  document.getElementById('explain-lang-label').textContent = names[lang] || lang;
  loadChallenges();
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
  document.getElementById(`tab-${tabId}`).classList.remove('hidden');
}

function renderSandboxResult(exec) {
  const badge = document.getElementById('sandbox-status-badge');
  const out = document.getElementById('output-console');
  const blockedEl = document.getElementById('audit-blocked');

  if (exec.safe) {
    badge.className = 'px-2.5 py-1 rounded-full text-[11px] font-semibold mono bg-emerald-50 text-emerald-800 border border-emerald-200';
    badge.textContent = exec.status || 'EXECUTED_SAFELY';
    out.className = 'bg-slate-900 text-emerald-300 mono text-xs sm:text-sm rounded-xl p-4 min-h-[110px] whitespace-pre-wrap overflow-x-auto';
    out.textContent = exec.output || '(Done)';
    blockedEl.className = 'font-bold mono text-emerald-700 mt-0.5';
    blockedEl.textContent = '0 Blocked';
  } else {
    badge.className = 'px-2.5 py-1 rounded-full text-[11px] font-semibold mono bg-rose-50 text-rose-800 border border-rose-200';
    badge.textContent = exec.status || 'BLOCKED_BY_SANDBOX';
    out.className = 'bg-rose-950 text-rose-200 mono text-xs sm:text-sm rounded-xl p-4 min-h-[110px] whitespace-pre-wrap overflow-x-auto';
    out.textContent = exec.error || 'Blocked by Restricted Execution Sandbox.';
    const count = (exec.securityAudit?.blockedReasons || []).length || 1;
    blockedEl.className = 'font-bold mono text-rose-700 mt-0.5';
    blockedEl.textContent = `${count} Blocked`;
  }

  const audit = exec.securityAudit || {};
  document.getElementById('audit-nodes').textContent = audit.astNodesChecked ?? '--';
  document.getElementById('audit-steps').textContent = `${audit.stepsExecuted ?? 0} / ${audit.maxStepsAllowed ?? 2500}`;
  document.getElementById('audit-ms').textContent = `${audit.executionMs ?? 1} ms`;
}

function renderTranslation(data) {
  document.getElementById('code-title').textContent = `• ${data.title || 'Generated Python'}`;
  document.getElementById('code-editor').value = data.pythonCode || '';
  document.getElementById('detected-meta').textContent = `Input: ${data.detectedInputLanguage} • ${data.latencyMs} ms`;
  document.getElementById('provider-pill').textContent = data.llm?.live ? data.llm.provider : 'Regional NLU Engine';
  document.getElementById('overall-explanation').textContent = data.overallExplanation || '';

  const lineList = document.getElementById('line-breakdown');
  const lines = data.lineByLineExplanation || [];
  lineList.innerHTML = lines
    .map(
      (ln) => `
      <div class="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1">
        <div class="mono text-[11px] text-teal-800 font-semibold">Line ${ln.lineNo}: ${escapeHtml(ln.code)}</div>
        <div class="text-slate-700 leading-relaxed">${escapeHtml(ln.meaning)}</div>
      </div>`
    )
    .join('');

  const tipBox = document.getElementById('beginner-tip-box');
  if (data.beginnerTip) {
    tipBox.textContent = data.beginnerTip;
    tipBox.classList.remove('hidden');
  } else {
    tipBox.classList.add('hidden');
  }

  const chBox = document.getElementById('mini-challenge-box');
  if (data.practiceChallenge?.question) {
    document.getElementById('mini-challenge-q').textContent = data.practiceChallenge.question;
    document.getElementById('mini-challenge-hint').textContent = data.practiceChallenge.hint ? `Hint: ${data.practiceChallenge.hint}` : '';
    chBox.classList.remove('hidden');
  } else {
    chBox.classList.add('hidden');
  }

  if (data.execution) {
    renderSandboxResult(data.execution);
  }
}

async function runTranslate() {
  const prompt = document.getElementById('prompt-input').value.trim();
  if (!prompt) return;

  const btn = document.getElementById('generate-btn');
  btn.disabled = true;
  btn.textContent = 'Translating & Running...';

  try {
    const cfg = getStoredConfig();
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-grok-api-key': cfg.key,
        'x-grok-provider': cfg.provider
      },
      body: JSON.stringify({ prompt, language: activeLang })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    renderTranslation(data);
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Convert & Run Safely';
  }
}

async function runEditorCode() {
  const code = document.getElementById('code-editor').value;
  const btn = document.getElementById('run-code-btn');
  btn.disabled = true;
  btn.textContent = 'Checking AST...';

  try {
    const res = await fetch('/api/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    const result = await res.json();
    renderSandboxResult(result);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Run Python Safely';
  }
}

function loadDemo(key) {
  if (key === 'blocked_attack') {
    document.getElementById('prompt-input').value = 'Try running restricted OS file access';
    document.getElementById('code-title').textContent = '• Security Guardrail Test (Unsafe Code Blocked)';
    document.getElementById('code-editor').value = 'import os\ndata = open("/etc/passwd").read()\nprint(data)';
    runEditorCode();
    return;
  }
  const d = DEMOS[key];
  if (!d) return;
  setLanguage(d.lang);
  document.getElementById('prompt-input').value = d.prompt;
  runTranslate();
}

async function loadChallenges() {
  try {
    const res = await fetch(`/api/challenges?language=${activeLang}`);
    const data = await res.json();
    const grid = document.getElementById('challenges-grid');
    grid.innerHTML = (data.challenges || [])
      .map(
        (c) => `
        <div class="paper-card rounded-xl p-5 flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="mono text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">${c.id} · ${c.level}</span>
              <span class="mono text-[11px] text-slate-400">Expected: ${escapeHtml(c.expectedOutput)}</span>
            </div>
            <h3 class="font-bold text-slate-900 text-sm">${escapeHtml(c.title)}</h3>
            <p class="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2.5">Prompt: "${escapeHtml(c.prompt)}"</p>
          </div>
          <button onclick="openChallenge(${escapeAttr(c.prompt)})"
            class="w-full py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition">
            Load into Coding Studio →
          </button>
        </div>`
      )
      .join('');
  } catch (err) {
    console.error(err);
  }
}

window.openChallenge = function (promptText) {
  switchTab('studio');
  document.getElementById('prompt-input').value = promptText;
  runTranslate();
};

function setupVoiceInput() {
  const voiceBtn = document.getElementById('voice-btn');
  const statusEl = document.getElementById('voice-status');
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  voiceBtn.addEventListener('click', () => {
    if (!SpeechRec) {
      statusEl.textContent = 'Web Speech API unavailable in this browser. Type in Telugu/Hindi/English above!';
      statusEl.classList.remove('hidden');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = activeLang === 'telugu' ? 'te-IN' : activeLang === 'hindi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    voiceBtn.classList.add('mic-listening');
    statusEl.textContent = `Listening (${rec.lang})... Speak your Python instruction now.`;
    statusEl.classList.remove('hidden');

    rec.onresult = (evt) => {
      const transcript = evt.results[0][0].transcript;
      document.getElementById('prompt-input').value = transcript;
      statusEl.textContent = `Captured: "${transcript}"`;
      voiceBtn.classList.remove('mic-listening');
      runTranslate();
    };
    rec.onerror = () => {
      statusEl.textContent = 'Microphone permission denied or no speech detected.';
      voiceBtn.classList.remove('mic-listening');
    };
    rec.onend = () => voiceBtn.classList.remove('mic-listening');
    rec.start();
  });
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return JSON.stringify(String(str || ''));
}

// Event bindings
document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
document.querySelectorAll('.lang-pill').forEach((b) => b.addEventListener('click', () => setLanguage(b.dataset.lang)));
document.getElementById('generate-btn').addEventListener('click', runTranslate);
document.getElementById('run-code-btn').addEventListener('click', runEditorCode);
document.getElementById('copy-code-btn').addEventListener('click', () => {
  navigator.clipboard.writeText(document.getElementById('code-editor').value);
});
document.getElementById('beginner-toggle').addEventListener('change', (e) => {
  document.getElementById('line-breakdown').classList.toggle('hidden', !e.target.checked);
});

// Modal bindings
document.getElementById('open-key-btn').addEventListener('click', () => {
  const cfg = getStoredConfig();
  document.getElementById('api-key-input').value = cfg.key;
  document.getElementById('provider-select').value = cfg.provider;
  document.getElementById('key-modal').classList.remove('hidden');
});
document.getElementById('close-key-btn').addEventListener('click', () => document.getElementById('key-modal').classList.add('hidden'));
document.getElementById('save-key-btn').addEventListener('click', () => {
  localStorage.setItem('bhashacode_api_key', document.getElementById('api-key-input').value.trim());
  localStorage.setItem('bhashacode_provider', document.getElementById('provider-select').value);
  updateEngineBadge();
  document.getElementById('key-modal').classList.add('hidden');
});
document.getElementById('clear-key-btn').addEventListener('click', () => {
  localStorage.removeItem('bhashacode_api_key');
  document.getElementById('api-key-input').value = '';
  updateEngineBadge();
  document.getElementById('key-modal').classList.add('hidden');
});

// Initial load: load the flagship Telugu demo cleanly
updateEngineBadge();
setupVoiceInput();
loadDemo('telugu_loop');
