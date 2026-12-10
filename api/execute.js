const { parseJsonBody, sendJson } = require('./_lib');
const { runSafePython } = require('./_python_sandbox');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed. Use POST.' });

  try {
    const body = await parseJsonBody(req);
    const code = String(body.code || '');
    const result = runSafePython(code);
    return sendJson(res, result.safe ? 200 : 200, result);
  } catch (err) {
    return sendJson(res, 400, { safe: false, status: 'BAD_REQUEST', error: err.message });
  }
};
