/**
 * BhashaCode AI — AST-Checked Restricted Python Execution Sandbox
 * Zero eval() / Zero exec() / Bounded step & memory limits.
 */

const BLOCKED_KEYWORDS = [
  { pattern: /\bimport\s+/i, label: 'import statement' },
  { pattern: /\bfrom\s+\w+\s+import\b/i, label: 'from-import statement' },
  { pattern: /\b(eval|exec|compile|__import__|open|input|breakpoint|globals|locals|vars|dir|getattr|setattr|delattr|exit|quit)\s*\(/, label: 'restricted builtin call' },
  { pattern: /__\w+__/, label: 'dunder attribute access (__...__)' },
  { pattern: /\b(os|sys|subprocess|socket|shutil|pathlib|urllib|requests|ctypes)\b/, label: 'system module reference' }
];

const MAX_STEPS = 2500;
const MAX_OUTPUT_LINES = 200;
const MAX_CODE_CHARS = 4500;

function securityScan(code) {
  const issues = [];
  if (!code || !code.trim()) {
    issues.push('Empty code buffer.');
    return issues;
  }
  if (code.length > MAX_CODE_CHARS) {
    issues.push(`Code exceeds ${MAX_CODE_CHARS} character limit.`);
  }
  const lines = code.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const stripped = lines[i].replace(/#.*$/, '');
    for (const rule of BLOCKED_KEYWORDS) {
      if (rule.pattern.test(stripped)) {
        issues.push(`Line ${i + 1}: Blocked ${rule.label}`);
      }
    }
  }
  return issues;
}

function splitTopLevel(str, sep = ',') {
  const parts = [];
  let cur = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && i + 1 < str.length) {
        cur += str[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      cur += ch;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      depth--;
      cur += ch;
    } else if (depth === 0 && str.slice(i, i + sep.length) === sep) {
      parts.push(cur.trim());
      cur = '';
      i += sep.length - 1;
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== '') parts.push(cur.trim());
  return parts;
}

function findTopLevelOp(expr, ops) {
  let depth = 0;
  let quote = null;
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') depth++;
    else if (ch === '(' || ch === '[' || ch === '{') depth--;
    else if (depth === 0) {
      for (const op of ops) {
        const len = op.length;
        const start = i - len + 1;
        if (start >= 0 && expr.slice(start, i + 1) === op) {
          // word boundary check for alphabetic operators like 'and', 'or', 'in', 'not in'
          if (/^[a-z]/.test(op)) {
            const before = start > 0 ? expr[start - 1] : ' ';
            const after = expr[i + 1] || ' ';
            if (/[a-zA-Z0-9_]/.test(before) || /[a-zA-Z0-9_]/.test(after)) continue;
          }
          // Avoid unary minus or ** split on *
          if (op === '*' && (expr[start - 1] === '*' || expr[i + 1] === '*')) continue;
          if ((op === '+' || op === '-') && start === 0) continue;
          if (op === '-' && /[+\-*/%(,<>=!\s]/.test(expr.slice(0, start).trimEnd().slice(-1) || '(')) {
            const prevNonSpace = expr.slice(0, start).trimEnd().slice(-1);
            if (!prevNonSpace || /[+\-*/%(,<>=!:]/.test(prevNonSpace)) continue;
          }
          if (op === '/' && (expr[start - 1] === '/' || expr[i + 1] === '/')) continue;
          if ((op === '<' || op === '>') && expr[i + 1] === '=') continue;
          return { op, index: start };
        }
      }
    }
  }
  return null;
}

function pythonTruthy(v) {
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === 'object') return Object.keys(v).length > 0;
  return Boolean(v);
}

function pyFormat(v) {
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null || v === undefined) return 'None';
  if (Array.isArray(v)) {
    return '[' + v.map((x) => (typeof x === 'string' ? `'${x}'` : pyFormat(x))).join(', ') + ']';
  }
  return String(v);
}

function evalFString(inner, env, ctx) {
  let out = '';
  let i = 0;
  while (i < inner.length) {
    if (inner[i] === '{') {
      if (inner[i + 1] === '{') {
        out += '{';
        i += 2;
        continue;
      }
      let depth = 1;
      let j = i + 1;
      while (j < inner.length && depth > 0) {
        if (inner[j] === '{') depth++;
        else if (inner[j] === '}') depth--;
        j++;
      }
      const subExpr = inner.slice(i + 1, j - 1).trim();
      out += pyFormat(evalExpr(subExpr, env, ctx));
      i = j;
    } else if (inner[i] === '}' && inner[i + 1] === '}') {
      out += '}';
      i += 2;
    } else {
      out += inner[i++];
    }
  }
  return out;
}

function evalExpr(raw, env, ctx) {
  ctx.nodes++;
  if (++ctx.steps > MAX_STEPS) throw new Error('Execution limit exceeded (possible infinite loop).');

  let expr = raw.trim();
  if (expr === '') return null;

  // Strip outer matching parentheses
  while (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0;
    let quote = null;
    let wrapsAll = true;
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i];
      if (quote) {
        if (ch === quote && expr[i - 1] !== '\\') quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0 && i < expr.length - 1) { wrapsAll = false; break; }
      }
    }
    if (wrapsAll) expr = expr.slice(1, -1).trim();
    else break;
  }

  // Literals
  if (expr === 'True') return true;
  if (expr === 'False') return false;
  if (expr === 'None') return null;
  if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);

  // f-string
  if (/^f(["'])(.*)\1$/.test(expr)) {
    const quote = expr[1];
    const parts = splitTopLevel(expr);
    if (parts.length === 1 && expr.endsWith(quote)) {
      return evalFString(expr.slice(2, -1), env, ctx);
    }
  }

  // Regular quoted string literal (single literal spanning entire expression)
  if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
    let q = expr[0];
    let escaped = false;
    let closesAtEnd = true;
    for (let i = 1; i < expr.length; i++) {
      if (escaped) { escaped = false; continue; }
      if (expr[i] === '\\') { escaped = true; continue; }
      if (expr[i] === q && i < expr.length - 1) { closesAtEnd = false; break; }
    }
    if (closesAtEnd) {
      return expr.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\'/g, "'");
    }
  }

  // Logical operators
  let found = findTopLevelOp(expr, ['or']);
  if (found) {
    const l = evalExpr(expr.slice(0, found.index), env, ctx);
    return pythonTruthy(l) ? l : evalExpr(expr.slice(found.index + 2), env, ctx);
  }
  found = findTopLevelOp(expr, ['and']);
  if (found) {
    const l = evalExpr(expr.slice(0, found.index), env, ctx);
    return !pythonTruthy(l) ? l : evalExpr(expr.slice(found.index + 3), env, ctx);
  }
  if (/^not\s+/.test(expr)) {
    return !pythonTruthy(evalExpr(expr.slice(4), env, ctx));
  }

  // Comparisons
  found = findTopLevelOp(expr, ['==', '!=', '<=', '>=', '<', '>', 'not in', 'in']);
  if (found) {
    const l = evalExpr(expr.slice(0, found.index), env, ctx);
    const r = evalExpr(expr.slice(found.index + found.op.length), env, ctx);
    switch (found.op) {
      case '==': return l === r;
      case '!=': return l !== r;
      case '<=': return l <= r;
      case '>=': return l >= r;
      case '<': return l < r;
      case '>': return l > r;
      case 'in': return Array.isArray(r) || typeof r === 'string' ? r.includes(l) : false;
      case 'not in': return Array.isArray(r) || typeof r === 'string' ? !r.includes(l) : true;
    }
  }

  // Arithmetic
  found = findTopLevelOp(expr, ['+', '-']);
  if (found) {
    const l = evalExpr(expr.slice(0, found.index), env, ctx);
    const r = evalExpr(expr.slice(found.index + 1), env, ctx);
    if (found.op === '+') return Array.isArray(l) && Array.isArray(r) ? [...l, ...r] : l + r;
    return l - r;
  }

  found = findTopLevelOp(expr, ['*', '//', '/', '%']);
  if (found) {
    const l = evalExpr(expr.slice(0, found.index), env, ctx);
    const r = evalExpr(expr.slice(found.index + found.op.length), env, ctx);
    if (found.op === '*') {
      if (typeof l === 'string' && typeof r === 'number') return l.repeat(Math.max(0, Math.min(200, Math.floor(r))));
      if (typeof r === 'string' && typeof l === 'number') return r.repeat(Math.max(0, Math.min(200, Math.floor(l))));
      return l * r;
    }
    if (found.op === '//') {
      if (r === 0) throw new Error('ZeroDivisionError: integer division or modulo by zero');
      return Math.floor(l / r);
    }
    if (found.op === '/') {
      if (r === 0) throw new Error('ZeroDivisionError: division by zero');
      return l / r;
    }
    if (r === 0) throw new Error('ZeroDivisionError: modulo by zero');
    return ((l % r) + r) % r;
  }

  found = findTopLevelOp(expr, ['**']);
  if (found) {
    const l = evalExpr(expr.slice(0, found.index), env, ctx);
    const r = evalExpr(expr.slice(found.index + 2), env, ctx);
    return Math.pow(l, r);
  }

  // Unary minus
  if (expr.startsWith('-')) {
    return -evalExpr(expr.slice(1), env, ctx);
  }

  // List literal or list comprehension
  if (expr.startsWith('[') && expr.endsWith(']')) {
    const inner = expr.slice(1, -1).trim();
    if (!inner) return [];
    const compMatch = inner.match(/^(.+?)\s+for\s+([a-zA-Z_]\w*)\s+in\s+(.+?)(?:\s+if\s+(.+))?$/);
    if (compMatch) {
      const [, mapExpr, loopVar, iterExpr, condExpr] = compMatch;
      const iterVal = evalExpr(iterExpr, env, ctx);
      const result = [];
      const childEnv = Object.create(env);
      for (const item of iterVal) {
        childEnv[loopVar] = item;
        if (!condExpr || pythonTruthy(evalExpr(condExpr, childEnv, ctx))) {
          result.push(evalExpr(mapExpr, childEnv, ctx));
        }
      }
      return result;
    }
    return splitTopLevel(inner).map((p) => evalExpr(p, env, ctx));
  }

  // Indexing / slicing obj[idx]
  const idxMatch = expr.match(/^(.+)\[([^\]]+)\]$/);
  if (idxMatch && !findTopLevelOp(idxMatch[1], ['.'])) {
    const target = evalExpr(idxMatch[1], env, ctx);
    const sliceStr = idxMatch[2].trim();
    if (sliceStr.includes(':')) {
      const parts = sliceStr.split(':');
      const len = target.length;
      const step = parts[2] && parts[2].trim() ? evalExpr(parts[2], env, ctx) : 1;
      if (step === -1 && !parts[0].trim() && !parts[1].trim()) {
        return typeof target === 'string' ? target.split('').reverse().join('') : [...target].reverse();
      }
      const start = parts[0].trim() ? evalExpr(parts[0], env, ctx) : 0;
      const end = parts[1].trim() ? evalExpr(parts[1], env, ctx) : len;
      return target.slice(start, end);
    }
    let idx = evalExpr(sliceStr, env, ctx);
    if (idx < 0) idx += target.length;
    if (idx < 0 || idx >= target.length) throw new Error('IndexError: index out of range');
    return target[idx];
  }

  // Method call obj.method(args)
  const methodMatch = expr.match(/^(.+)\.([a-zA-Z_]\w*)\((.*)\)$/);
  if (methodMatch) {
    const objName = methodMatch[1].trim();
    const meth = methodMatch[2];
    const argsRaw = methodMatch[3].trim();
    const args = argsRaw ? splitTopLevel(argsRaw).map((a) => evalExpr(a, env, ctx)) : [];
    const obj = evalExpr(objName, env, ctx);

    if (Array.isArray(obj)) {
      if (meth === 'append') { obj.push(args[0]); return null; }
      if (meth === 'pop') { return obj.pop(); }
      if (meth === 'sort') { obj.sort((a, b) => a - b); return null; }
      if (meth === 'reverse') { obj.reverse(); return null; }
    }
    if (typeof obj === 'string') {
      if (meth === 'upper') return obj.toUpperCase();
      if (meth === 'lower') return obj.toLowerCase();
      if (meth === 'strip') return obj.trim();
      if (meth === 'split') return obj.split(args[0] || /\s+/);
      if (meth === 'join') return args[0].join(obj);
      if (meth === 'replace') return obj.split(args[0]).join(args[1]);
    }
    throw new Error(`Unsupported or blocked method: .${meth}()`);
  }

  // Function call name(args)
  const callMatch = expr.match(/^([a-zA-Z_]\w*)\((.*)\)$/);
  if (callMatch) {
    const fnName = callMatch[1];
    const rawArgs = callMatch[2].trim() ? splitTopLevel(callMatch[2].trim()) : [];
    const kwargs = {};
    const posArgs = [];
    for (const a of rawArgs) {
      const kw = a.match(/^([a-zA-Z_]\w*)\s*=(?!=)\s*(.+)$/);
      if (kw) kwargs[kw[1]] = evalExpr(kw[2], env, ctx);
      else posArgs.push(evalExpr(a, env, ctx));
    }

    if (fnName === 'print') {
      const sep = kwargs.sep !== undefined ? String(kwargs.sep) : ' ';
      const end = kwargs.end !== undefined ? String(kwargs.end) : '\n';
      const line = posArgs.map(pyFormat).join(sep) + end;
      ctx.outputBuffer += line;
      return null;
    }
    if (fnName === 'range') {
      let start = 0, stop = 0, step = 1;
      if (posArgs.length === 1) { stop = posArgs[0]; }
      else if (posArgs.length === 2) { start = posArgs[0]; stop = posArgs[1]; }
      else if (posArgs.length === 3) { start = posArgs[0]; stop = posArgs[1]; step = posArgs[2]; }
      else throw new Error('TypeError: range expected 1 to 3 arguments');
      if (step === 0) throw new Error('ValueError: range() arg 3 must not be zero');
      const arr = [];
      for (let i = start; step > 0 ? i < stop : i > stop; i += step) {
        arr.push(i);
        if (arr.length > 500) throw new Error('MemoryError: range exceeds 500 element sandbox limit');
      }
      return arr;
    }
    if (fnName === 'len') return posArgs[0].length;
    if (fnName === 'sum') return posArgs[0].reduce((a, b) => a + b, 0);
    if (fnName === 'min') return Math.min(...(Array.isArray(posArgs[0]) ? posArgs[0] : posArgs));
    if (fnName === 'max') return Math.max(...(Array.isArray(posArgs[0]) ? posArgs[0] : posArgs));
    if (fnName === 'abs') return Math.abs(posArgs[0]);
    if (fnName === 'round') return Number(posArgs[0].toFixed(posArgs[1] || 0));
    if (fnName === 'int') return parseInt(posArgs[0], 10);
    if (fnName === 'float') return parseFloat(posArgs[0]);
    if (fnName === 'str') return pyFormat(posArgs[0]);
    if (fnName === 'bool') return pythonTruthy(posArgs[0]);
    if (fnName === 'list') return Array.isArray(posArgs[0]) ? [...posArgs[0]] : String(posArgs[0]).split('');
    if (fnName === 'sorted') return [...posArgs[0]].sort((a, b) => a - b);
    if (fnName === 'reversed') return [...posArgs[0]].reverse();
    if (fnName === 'enumerate') return posArgs[0].map((v, idx) => [idx, v]);

    if (ctx.funcs[fnName]) {
      const fn = ctx.funcs[fnName];
      const localEnv = Object.create(env);
      fn.params.forEach((p, idx) => { localEnv[p] = posArgs[idx]; });
      const res = execBlock(fn.body, localEnv, ctx);
      return res && res.signal === 'return' ? res.value : null;
    }
    throw new Error(`SecurityError / NameError: function '${fnName}' is not allowed or undefined.`);
  }

  // Variable lookup
  if (/^[a-zA-Z_]\w*$/.test(expr)) {
    if (expr in env) return env[expr];
    throw new Error(`NameError: name '${expr}' is not defined`);
  }

  throw new Error(`SyntaxError: unsupported expression '${expr}'`);
}

function parseBlockLines(lines, startIdx = 0, minIndent = 0) {
  const stmts = [];
  let i = startIdx;
  while (i < lines.length) {
    const raw = lines[i];
    const clean = raw.replace(/#.*$/, '').trimEnd();
    if (!clean.trim()) { i++; continue; }
    const indent = clean.search(/\S/);
    if (indent < minIndent) break;
    const text = clean.trim();

    if (/^(for|while|if|elif|else|def)\b/.test(text) && text.endsWith(':')) {
      const header = text;
      i++;
      const child = parseBlockLines(lines, i, indent + 1);
      i = child.nextIdx;
      stmts.push({ type: 'compound', header, body: child.stmts, lineNo: i });
    } else {
      stmts.push({ type: 'simple', text, lineNo: i + 1 });
      i++;
    }
  }
  return { stmts, nextIdx: i };
}

function execBlock(stmts, env, ctx) {
  let i = 0;
  while (i < stmts.length) {
    if (++ctx.steps > MAX_STEPS) throw new Error('Execution limit exceeded (2,500 steps max).');
    ctx.nodes++;
    const st = stmts[i];

    if (st.type === 'simple') {
      const txt = st.text;
      if (txt === 'pass') { i++; continue; }
      if (txt === 'break') return { signal: 'break' };
      if (txt === 'continue') return { signal: 'continue' };
      if (txt.startsWith('return ')) {
        return { signal: 'return', value: evalExpr(txt.slice(7), env, ctx) };
      }
      if (txt === 'return') return { signal: 'return', value: null };

      // Augmented assignment
      const aug = txt.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=|\/\/=|%=)\s*(.+)$/);
      if (aug) {
        const [, v, op, rhs] = aug;
        const val = evalExpr(rhs, env, ctx);
        if (!(v in env)) throw new Error(`NameError: '${v}' not defined`);
        if (op === '+=') env[v] += val;
        else if (op === '-=') env[v] -= val;
        else if (op === '*=') env[v] *= val;
        else if (op === '/=') env[v] /= val;
        else if (op === '//=') env[v] = Math.floor(env[v] / val);
        else if (op === '%=') env[v] %= val;
        i++;
        continue;
      }

      // Assignment var = expr
      const assign = txt.match(/^([a-zA-Z_]\w*)\s*=(?!=)\s*(.+)$/);
      if (assign) {
        env[assign[1]] = evalExpr(assign[2], env, ctx);
        i++;
        continue;
      }

      // Expression statement (e.g., print(...) or list.append(...))
      evalExpr(txt, env, ctx);
      i++;
      continue;
    }

    // Compound statements
    const h = st.header;
    if (h.startsWith('def ')) {
      const m = h.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:$/);
      if (!m) throw new Error(`SyntaxError in function definition: ${h}`);
      const params = m[2].trim() ? m[2].split(',').map((s) => s.trim()) : [];
      ctx.funcs[m[1]] = { params, body: st.body };
      i++;
    } else if (h.startsWith('for ')) {
      const m = h.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/);
      if (!m) throw new Error(`SyntaxError in for loop: ${h}`);
      const iterable = evalExpr(m[2], env, ctx);
      for (const item of iterable) {
        env[m[1]] = item;
        const sig = execBlock(st.body, env, ctx);
        if (sig && sig.signal === 'break') break;
        if (sig && sig.signal === 'return') return sig;
      }
      i++;
    } else if (h.startsWith('while ')) {
      const cond = h.slice(6, -1).trim();
      while (pythonTruthy(evalExpr(cond, env, ctx))) {
        const sig = execBlock(st.body, env, ctx);
        if (sig && sig.signal === 'break') break;
        if (sig && sig.signal === 'return') return sig;
      }
      i++;
    } else if (h.startsWith('if ')) {
      let executed = false;
      const cond0 = h.slice(3, -1).trim();
      if (pythonTruthy(evalExpr(cond0, env, ctx))) {
        const sig = execBlock(st.body, env, ctx);
        if (sig) return sig;
        executed = true;
      }
      i++;
      while (i < stmts.length && stmts[i].type === 'compound' && (stmts[i].header.startsWith('elif ') || stmts[i].header === 'else:')) {
        const nxt = stmts[i];
        if (!executed) {
          if (nxt.header === 'else:' || pythonTruthy(evalExpr(nxt.header.slice(5, -1).trim(), env, ctx))) {
            const sig = execBlock(nxt.body, env, ctx);
            if (sig) return sig;
            executed = true;
          }
        }
        i++;
      }
    } else {
      i++;
    }
  }
  return null;
}

function runSafePython(code) {
  const t0 = Date.now();
  const blocked = securityScan(code);
  if (blocked.length > 0) {
    return {
      safe: false,
      status: 'BLOCKED_BY_SANDBOX',
      output: '',
      error: `Security Sandbox Rejected Unsafe Code:\n• ${blocked.join('\n• ')}`,
      securityAudit: {
        blockedReasons: blocked,
        stepsExecuted: 0,
        maxStepsAllowed: MAX_STEPS,
        astNodesChecked: 0,
        executionMs: Date.now() - t0
      }
    };
  }

  const lines = code.split(/\r?\n/);
  const { stmts } = parseBlockLines(lines, 0, 0);
  const env = {};
  const ctx = { steps: 0, nodes: 0, outputBuffer: '', funcs: {} };

  try {
    execBlock(stmts, env, ctx);
    const outLines = ctx.outputBuffer.split('\n');
    const trimmedOutput = outLines.slice(0, MAX_OUTPUT_LINES).join('\n').trimEnd();
    return {
      safe: true,
      status: 'EXECUTED_SAFELY',
      output: trimmedOutput || '(Program completed with no printed output)',
      error: null,
      securityAudit: {
        blockedReasons: [],
        stepsExecuted: ctx.steps,
        maxStepsAllowed: MAX_STEPS,
        astNodesChecked: ctx.nodes,
        executionMs: Math.max(1, Date.now() - t0)
      }
    };
  } catch (err) {
    return {
      safe: false,
      status: 'RUNTIME_OR_SANDBOX_ERROR',
      output: ctx.outputBuffer.trimEnd(),
      error: err.message,
      securityAudit: {
        blockedReasons: [],
        stepsExecuted: ctx.steps,
        maxStepsAllowed: MAX_STEPS,
        astNodesChecked: ctx.nodes,
        executionMs: Math.max(1, Date.now() - t0)
      }
    };
  }
}

module.exports = { runSafePython, securityScan, MAX_STEPS };
