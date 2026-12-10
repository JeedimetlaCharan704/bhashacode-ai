const {
  parseJsonBody,
  sendJson,
  callGrokLLM,
  deterministicTranslate,
  normalizeLangKey,
  detectInputLanguage
} = require('./_lib');
const { runSafePython } = require('./_python_sandbox');
const { computeTokenMetering } = require('./web3');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed. Use POST.' });

  try {
    const t0 = Date.now();
    const body = await parseJsonBody(req);
    const prompt = String(body.prompt || '').trim();
    const targetLang = normalizeLangKey(body.language || 'telugu');

    if (!prompt) {
      return sendJson(res, 400, { error: 'Please type or speak a programming instruction in Telugu, Hindi, or English.' });
    }

    const overrideKey = req.headers['x-grok-api-key'] || '';
    const overrideProvider = req.headers['x-grok-provider'] || '';

    const langDisplay = targetLang === 'telugu' ? 'Telugu (తెలుగు Unicode)' : targetLang === 'hindi' ? 'Hindi (हिन्दी Unicode)' : 'Simple English';

    const systemPrompt = [
      'You are BhashaCode AI, an empathetic multilingual Python tutor helping Telugu, Hindi, and English students learn programming.',
      'Convert the user instruction into beginner-friendly, safe, self-contained Python code using ONLY basic constructs (variables, loops, if/else, lists, strings, functions, range, print, sum, min, max, len). NEVER use import, os, sys, open, eval, or exec.',
      `Write all explanations strictly in ${langDisplay}.`,
      'Return ONLY valid JSON with exact keys: title (string), pythonCode (string), overallExplanation (string), lineByLineExplanation (array of {lineNo: number, code: string, meaning: string}), beginnerTip (string), practiceChallenge ({question: string, hint: string}).'
    ].join(' ');

    const llmRes = await callGrokLLM({
      overrideKey,
      overrideProvider,
      systemPrompt,
      userPrompt: `Student instruction: "${prompt}"\nExplain strictly in: ${langDisplay}`
    });

    let result = null;
    if (llmRes.live && llmRes.text) {
      try {
        const cleaned = llmRes.text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        if (parsed.pythonCode && parsed.overallExplanation) {
          result = {
            title: parsed.title || 'AI-Generated Python Solution',
            detectedInputLanguage: detectInputLanguage(prompt, targetLang),
            explanationLanguage: targetLang,
            pythonCode: String(parsed.pythonCode).trim(),
            overallExplanation: String(parsed.overallExplanation).trim(),
            lineByLineExplanation: Array.isArray(parsed.lineByLineExplanation) ? parsed.lineByLineExplanation : [],
            beginnerTip: parsed.beginnerTip || '',
            practiceChallenge: parsed.practiceChallenge || null,
            llm: {
              live: true,
              provider: llmRes.provider,
              model: llmRes.model
            }
          };
        }
      } catch (_) {
        result = null;
      }
    }

    if (!result) {
      result = deterministicTranslate(prompt, targetLang);
    }

    const execution = runSafePython(result.pythonCode);
    const tokenMetering = computeTokenMetering(prompt, result.pythonCode);
    return sendJson(res, 200, {
      ...result,
      execution,
      tokenMetering,
      latencyMs: Math.max(1, Date.now() - t0)
    });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Translation failed' });
  }
};
