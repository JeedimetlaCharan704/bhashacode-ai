# BhashaCode AI — Programming Without Language Barriers

> *ManaCode Regional Coding Studio · Telugu, Hindi & English Voice/Text to Safe Python*

## Overview
**BhashaCode AI** enables students from Telugu, Hindi, and regional-medium backgrounds to write, understand, and safely run Python programs using their own native language (including Romanized Tenglish / Hinglish and Unicode script).

### Key Features
1. **Multilingual Input (Telugu, Hindi, English):** Type *"1 nundi 10 varaku numbers print cheyyi"* or *"1 se 20 tak even numbers aur unka sum print karo"*, or speak via Web Speech API Voice-to-Code (`te-IN`, `hi-IN`, `en-IN`).
2. **Grok / Groq AI Translation + Regional NLU Fallback:** Converts natural language intent into clean beginner-friendly Python code and returns line-by-line explanations in the learner's language.
3. **Restricted Python Execution Sandbox (Zero `exec()` / `eval()`):**
   - Custom AST-checked bounded interpreter (`api/_python_sandbox.js` & `sandbox/safe_python.py`).
   - Whitelists safe beginner constructs (`for`, `while`, `if/elif/else`, `def`, lists, f-strings, `range`, `print`, `sum`, `min`, `max`, `len`, `sorted`).
   - Blocks `import`, `os`, `sys`, `open()`, `eval()`, `exec()`, and `__dunder__` access.
   - Enforces a hard `2,500`-step limit to stop infinite loops.
4. **Beginner Learning Mode & Practice Challenges:** Interactive line-by-line breakdown, tips, hints, and regional challenges.

## Running Locally & Testing
```bash
npm start      # Runs http://localhost:3000
npm test       # Runs comprehensive Node.js API & Sandbox tests
python -m unittest discover -s tests
```
