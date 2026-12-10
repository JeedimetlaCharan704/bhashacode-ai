const https = require('https');

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      return resolve(req.body);
    }
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-grok-api-key,x-grok-provider');
  res.end(JSON.stringify(payload));
}

function httpsPostJson(urlString, headers, bodyObj, timeoutMs = 14000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const body = JSON.stringify(bodyObj);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...headers
        }
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            const json = JSON.parse(raw);
            resolve({ status: res.statusCode, data: json });
          } catch (_) {
            resolve({ status: res.statusCode, data: { raw } });
          }
        });
      }
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error('LLM request timeout')));
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function callGrokLLM({ overrideKey = '', overrideProvider = '', systemPrompt, userPrompt }) {
  const apiKey = (
    overrideKey ||
    process.env.GROK_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.XAI_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return { live: false, reason: 'NO_API_KEY' };
  }

  let provider = (overrideProvider || '').toLowerCase();
  if (!provider) {
    provider = apiKey.startsWith('xai-') ? 'xai' : 'groq';
  }

  const endpoint =
    provider === 'xai'
      ? 'https://api.x.ai/v1/chat/completions'
      : process.env.GROK_BASE_URL
        ? `${process.env.GROK_BASE_URL.replace(/\/$/, '')}/chat/completions`
        : 'https://api.groq.com/openai/v1/chat/completions';

  const model =
    provider === 'xai'
      ? 'grok-2-latest'
      : process.env.GROK_MODEL || 'openai/gpt-oss-120b';

  try {
    const resp = await httpsPostJson(
      endpoint,
      { Authorization: `Bearer ${apiKey}` },
      {
        model,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      }
    );

    if (resp.status >= 200 && resp.status < 300 && resp.data?.choices?.[0]?.message?.content) {
      return {
        live: true,
        provider: provider === 'xai' ? 'xAI Grok API' : 'Groq LPU (Grok Pipeline)',
        model,
        text: resp.data.choices[0].message.content
      };
    }

    // Automatic model fallback if primary Groq model differs
    if (provider === 'groq') {
      const resp2 = await httpsPostJson(
        'https://api.groq.com/openai/v1/chat/completions',
        { Authorization: `Bearer ${apiKey}` },
        {
          model: 'llama-3.3-70b-versatile',
          temperature: 0.2,
          max_tokens: 900,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        }
      );
      if (resp2.status >= 200 && resp2.status < 300 && resp2.data?.choices?.[0]?.message?.content) {
        return {
          live: true,
          provider: 'Groq LPU (llama-3.3-70b)',
          model: 'llama-3.3-70b-versatile',
          text: resp2.data.choices[0].message.content
        };
      }
    }

    return { live: false, reason: `HTTP_${resp.status}` };
  } catch (err) {
    return { live: false, reason: err.message };
  }
}

const TEMPLATES = {
  numbers_1_to_n: (n = 10) => ({
    title: `Print Numbers 1 to ${n}`,
    pythonCode: `for i in range(1, ${n + 1}):\n    print(i, end=" ")`,
    lines: {
      telugu: [
        { lineNo: 1, code: `for i in range(1, ${n + 1}):`, meaning: `1 నుంచి ${n} వరకు ప్రతి సంఖ్యను తీసుకునే లూప్ (range లో చివరి సంఖ్య ${n + 1} కలవదు).` },
        { lineNo: 2, code: `    print(i, end=" ")`, meaning: `ప్రతి సంఖ్య i ని పక్కపక్కనే ప్రింట్ చేస్తుంది.` }
      ],
      hindi: [
        { lineNo: 1, code: `for i in range(1, ${n + 1}):`, meaning: `1 से ${n} तक हर संख्या को लेने के लिए for लूप चलाता है (range में ${n + 1} शामिल नहीं होता)।` },
        { lineNo: 2, code: `    print(i, end=" ")`, meaning: `प्रत्येक संख्या i को एक ही लाइन में प्रिंट करता है।` }
      ],
      english: [
        { lineNo: 1, code: `for i in range(1, ${n + 1}):`, meaning: `Loops variable i from 1 up to ${n} (upper bound ${n + 1} is excluded).` },
        { lineNo: 2, code: `    print(i, end=" ")`, meaning: `Prints each number on the same line separated by a space.` }
      ]
    },
    overall: {
      telugu: `ఈ కోడ్ 1 నుంచి ${n} వరకు ప్రతి సంఖ్యను ఒక్కొక్కటిగా ప్రింట్ చేస్తుంది.`,
      hindi: `यह कोड 1 से ${n} तक हर संख्या को एक-एक करके प्रिंट करता है।`,
      english: `This Python loop iterates from 1 to ${n} and prints every number cleanly.`
    },
    tip: {
      telugu: `చిట్కా: range(start, stop) లో ఎల్లప్పుడూ stop కంటే 1 తక్కువ వరకు మాత్రమే లూప్ తిరుగుతుంది.`,
      hindi: `टिप: range(start, stop) हमेशा stop से 1 पहले रुकता है, इसलिए ${n} तक जाने के लिए ${n + 1} लिखा जाता है।`,
      english: `Tip: range(1, ${n + 1}) stops right before ${n + 1}, printing 1 through ${n}.`
    },
    challenge: {
      question: {
        telugu: `ఇప్పుడు ${n} నుంచి 1 వరకు తిరోగమనంలో (reverse) ప్రింట్ చేయడానికి కోడ్ మార్చండి!`,
        hindi: `अब ${n} से 1 तक उल्टी गिनती (reverse) प्रिंट करने के लिए कोड बदलें!`,
        english: `Now modify the loop to print numbers in reverse from ${n} down to 1!`
      },
      hint: `Use range(${n}, 0, -1)`
    }
  }),

  even_sum: (n = 20) => ({
    title: `Even Numbers & Sum (1 to ${n})`,
    pythonCode: `total = 0\nfor i in range(1, ${n + 1}):\n    if i % 2 == 0:\n        print(i, end=" ")\n        total += i\nprint()\nprint("Sum of even numbers:", total)`,
    lines: {
      telugu: [
        { lineNo: 1, code: `total = 0`, meaning: `మొత్తం (sum) ని దాచడానికి total వేరియబుల్‌ను 0 తో మొదలుపెడుతుంది.` },
        { lineNo: 2, code: `for i in range(1, ${n + 1}):`, meaning: `1 నుంచి ${n} వరకు ప్రతి సంఖ్యను తనిఖీ చేస్తుంది.` },
        { lineNo: 3, code: `    if i % 2 == 0:`, meaning: `సంఖ్యను 2 తో భాగిస్తే శేషం 0 వస్తే అది సరి సంఖ్య (Even) అని గుర్తిస్తుంది.` },
        { lineNo: 4, code: `        print(i, end=" ")`, meaning: `ఆ సరి సంఖ్యను ప్రింట్ చేస్తుంది.` },
        { lineNo: 5, code: `        total += i`, meaning: `ఆ సంఖ్యను total కు కలుపుతుంది.` }
      ],
      hindi: [
        { lineNo: 1, code: `total = 0`, meaning: `कुल योग (sum) रखने के लिए total वेरिएबल को 0 से शुरू करता है।` },
        { lineNo: 2, code: `for i in range(1, ${n + 1}):`, meaning: `1 से ${n} तक सभी संख्याओं की जांच करता है।` },
        { lineNo: 3, code: `    if i % 2 == 0:`, meaning: `यदि संख्या 2 से विभाजित होती है (शेषफल 0), तो वह सम (Even) संख्या है।` },
        { lineNo: 4, code: `        print(i, end=" ")`, meaning: `उस सम संख्या को प्रिंट करता है।` },
        { lineNo: 5, code: `        total += i`, meaning: `संख्या को total में जोड़ता है।` }
      ],
      english: [
        { lineNo: 1, code: `total = 0`, meaning: `Initializes an accumulator variable to store the even sum.` },
        { lineNo: 2, code: `for i in range(1, ${n + 1}):`, meaning: `Iterates through integers 1 to ${n}.` },
        { lineNo: 3, code: `    if i % 2 == 0:`, meaning: `Uses modulo (%) to check if i is divisible by 2.` },
        { lineNo: 4, code: `        print(i, end=" ")`, meaning: `Prints each even number.` },
        { lineNo: 5, code: `        total += i`, meaning: `Adds each even number into total.` }
      ]
    },
    overall: {
      telugu: `ఈ ప్రోగ్రామ్ 1 నుంచి ${n} వరకు ఉన్న సరి సంఖ్యలను (Even Numbers) ప్రింట్ చేసి, వాటి మొత్తాన్ని లెక్కిస్తుంది.`,
      hindi: `यह प्रोग्राम 1 से ${n} तक सभी सम (Even) संख्याओं को प्रिंट करता है और उनका कुल योग निकालता है।`,
      english: `Finds all even numbers from 1 to ${n} using modulo (%) and accumulates their sum.`
    },
    tip: {
      telugu: `చిట్కా: బేసి సంఖ్యల (Odd) కోసం condition ను if i % 2 != 0: అని మార్చవచ్చు.`,
      hindi: `टिप: विषम (Odd) संख्याओं के लिए शर्त को if i % 2 != 0: में बदलें।`,
      english: `Tip: Change i % 2 == 0 to i % 2 != 0 to collect odd numbers instead.`
    },
    challenge: {
      question: {
        telugu: `1 నుంచి ${n} వరకు బేసి సంఖ్యల (Odd Numbers) మొత్తాన్ని కనుగొనండి!`,
        hindi: `1 से ${n} तक विषम (Odd) संख्याओं का योग निकालने के लिए कोड बदलें!`,
        english: `Try changing the condition to sum all odd numbers from 1 to ${n}!`
      },
      hint: `Change == 0 to != 0`
    }
  }),

  largest_in_list: () => ({
    title: `Find Largest Number in a List`,
    pythonCode: `numbers = [14, 67, 23, 89, 45]\nlargest = numbers[0]\nfor num in numbers:\n    if num > largest:\n        largest = num\nprint("List:", numbers)\nprint("Largest number:", largest)`,
    lines: {
      telugu: [
        { lineNo: 1, code: `numbers = [14, 67, 23, 89, 45]`, meaning: `సంఖ్యల జాబితా (list) ను తయారు చేస్తుంది.` },
        { lineNo: 2, code: `largest = numbers[0]`, meaning: `మొదటి సంఖ్యనే తాత్కాలికంగా పెద్దదిగా అనుకుంటుంది.` },
        { lineNo: 3, code: `for num in numbers:`, meaning: `జాబితాలోని ప్రతి సంఖ్యను ఒక్కొక్కటిగా పరిశీలిస్తుంది.` },
        { lineNo: 4, code: `    if num > largest:`, meaning: `ప్రస్తుత సంఖ్య largest కంటే పెద్దదా అని పోలుస్తుంది.` },
        { lineNo: 5, code: `        largest = num`, meaning: `పెద్దది అయితే ఆ కొత్త విలువను largest లో భద్రపరుస్తుంది.` }
      ],
      hindi: [
        { lineNo: 1, code: `numbers = [14, 67, 23, 89, 45]`, meaning: `संख्याओं की एक लिस्ट बनाता है।` },
        { lineNo: 2, code: `largest = numbers[0]`, meaning: `पहली संख्या को शुरुआत में सबसे बड़ा मान लेता है।` },
        { lineNo: 3, code: `for num in numbers:`, meaning: `लिस्ट की हर संख्या पर एक-एक करके जाता है।` },
        { lineNo: 4, code: `    if num > largest:`, meaning: `जांचता है कि क्या वर्तमान संख्या largest से बड़ी है।` },
        { lineNo: 5, code: `        largest = num`, meaning: `यदि बड़ी है, तो largest को नई संख्या से बदल देता है।` }
      ],
      english: [
        { lineNo: 1, code: `numbers = [14, 67, 23, 89, 45]`, meaning: `Defines a Python list of integers.` },
        { lineNo: 2, code: `largest = numbers[0]`, meaning: `Assumes the first element is the largest so far.` },
        { lineNo: 3, code: `for num in numbers:`, meaning: `Iterates over every item in the list.` },
        { lineNo: 4, code: `    if num > largest:`, meaning: `Compares current element against largest.` },
        { lineNo: 5, code: `        largest = num`, meaning: `Updates largest when a greater value is found.` }
      ]
    },
    overall: {
      telugu: `ఈ కోడ్ ఒక లిస్ట్ లోని సంఖ్యలన్నింటినీ పోల్చి, అందులో అతిపెద్ద సంఖ్యను (89) కనుగొంటుంది.`,
      hindi: `यह कोड लिस्ट की सभी संख्याओं की तुलना करके सबसे बड़ी संख्या (89) ढूंढता है।`,
      english: `Scans a list in a single O(n) pass to locate the maximum value without built-in shortcuts.`
    },
    tip: {
      telugu: `చిట్కా: Python లో max(numbers) వాడినా నేరుగా అతిపెద్ద సంఖ్య వస్తుంది, కానీ లూప్ ద్వారా లాజిక్ సులభంగా అర్థమవుతుంది.`,
      hindi: `टिप: Python में max(numbers) भी इस्तेमाल किया जा सकता है, लेकिन लूप से मूल लॉजिक समझ आता है।`,
      english: `Tip: Understanding this loop helps build algorithmic thinking before using max(numbers).`
    },
    challenge: {
      question: {
        telugu: `ఇదే లిస్ట్ లో అతి చిన్న సంఖ్య (smallest) కనుగొనేలా కోడ్ మార్చండి!`,
        hindi: `इसी लिस्ट में सबसे छोटी (smallest) संख्या खोजने के लिए कोड बदलें!`,
        english: `Modify the comparison operator to find the smallest number in the list!`
      },
      hint: `Change num > largest to num < smallest`
    }
  }),

  prime_numbers: (n = 30) => ({
    title: `Prime Numbers Up to ${n}`,
    pythonCode: `primes = []\nfor num in range(2, ${n + 1}):\n    is_prime = True\n    for d in range(2, int(num ** 0.5) + 1):\n        if num % d == 0:\n            is_prime = False\n            break\n    if is_prime:\n        primes.append(num)\nprint("Prime numbers:", primes)`,
    lines: {
      telugu: [
        { lineNo: 1, code: `primes = []`, meaning: `ప్రధాన సంఖ్యలను సేకరించడానికి ఖాళీ లిస్ట్ పెడుతుంది.` },
        { lineNo: 2, code: `for num in range(2, ${n + 1}):`, meaning: `2 నుంచి ${n} వరకు ప్రతి సంఖ్యను తీసుకుంటుంది.` },
        { lineNo: 4, code: `    for d in range(2, int(num ** 0.5) + 1):`, meaning: `వర్గమూలం వరకు ఉన్న అంకెలతో భాగించబడుతుందో లేదో చూస్తుంది.` },
        { lineNo: 5, code: `        if num % d == 0:`, meaning: `భాగించబడితే అది ప్రధాన సంఖ్య కాదు కాబట్టి ఆపుతుంది (break).` }
      ],
      hindi: [
        { lineNo: 1, code: `primes = []`, meaning: `अभाज्य (Prime) संख्याओं को रखने के लिए खाली लिस्ट बनाता है।` },
        { lineNo: 2, code: `for num in range(2, ${n + 1}):`, meaning: `2 से ${n} तक प्रत्येक संख्या की जांच करता है।` },
        { lineNo: 4, code: `    for d in range(2, int(num ** 0.5) + 1):`, meaning: `वर्गमूल तक भाजक से भाग देकर देखता है।` },
        { lineNo: 5, code: `        if num % d == 0:`, meaning: `भाग जाने पर यह Prime नहीं है, इसलिए लूप break कर देता है।` }
      ],
      english: [
        { lineNo: 1, code: `primes = []`, meaning: `Creates an empty list to collect discovered primes.` },
        { lineNo: 2, code: `for num in range(2, ${n + 1}):`, meaning: `Tests each integer starting from 2 up to ${n}.` },
        { lineNo: 4, code: `    for d in range(2, int(num ** 0.5) + 1):`, meaning: `Checks potential divisors up to sqrt(num).` },
        { lineNo: 5, code: `        if num % d == 0:`, meaning: `Exits inner loop early if a divisor is found.` }
      ]
    },
    overall: {
      telugu: `ఈ కోడ్ 2 నుంచి ${n} వరకు ఉన్న ప్రధాన సంఖ్యలను (Prime Numbers) తనిఖీ చేసి ప్రింట్ చేస్తుంది.`,
      hindi: `यह कोड 2 से ${n} तक सभी अभाज्य (Prime) संख्याओं को ढूंढकर प्रिंट करता है।`,
      english: `Identifies all prime numbers from 2 to ${n} using square-root divisor bounding.`
    },
    tip: {
      telugu: `చిట్కా: 1 ప్రధాన సంఖ్య కాదు, అందుకే లూప్ 2 నుంచి మొదలవుతుంది.`,
      hindi: `टिप: 1 अभाज्य संख्या नहीं होती, इसलिए जांच 2 से शुरू की जाती है।`,
      english: `Tip: Checking divisors only up to int(num ** 0.5) keeps complexity small.`
    },
    challenge: {
      question: {
        telugu: `మొత్తం ఎన్ని ప్రధాన సంఖ్యలు దొరికాయో len(primes) వాడి ప్రింట్ చేయండి!`,
        hindi: `कुल कितनी अभाज्य संख्याएं मिलीं, यह len(primes) से प्रिंट करें!`,
        english: `Print the total count of primes discovered using len(primes)!`
      },
      hint: `Add print("Count:", len(primes))`
    }
  }),

  multiplication_table: (n = 5) => ({
    title: `Multiplication Table of ${n}`,
    pythonCode: `num = ${n}\nfor i in range(1, 11):\n    print(f"{num} x {i} = {num * i}")`,
    lines: {
      telugu: [
        { lineNo: 1, code: `num = ${n}`, meaning: `ఏ సంఖ్య యొక్క ఎక్కం (table) కావాలో ${n} ని సెట్ చేస్తుంది.` },
        { lineNo: 2, code: `for i in range(1, 11):`, meaning: `1 నుంచి 10 వరకు గుణకారం చేయడానికి లూప్ నడుపుతుంది.` },
        { lineNo: 3, code: `    print(f"{num} x {i} = {num * i}")`, meaning: `f-string ఉపయోగించి చక్కగా ఎక్కాన్ని ప్రింట్ చేస్తుంది.` }
      ],
      hindi: [
        { lineNo: 1, code: `num = ${n}`, meaning: `जिस संख्या का पहाड़ा बनाना है (${n}), उसे स्टोर करता है।` },
        { lineNo: 2, code: `for i in range(1, 11):`, meaning: `1 से 10 तक गुणा करने के लिए लूप चलाता है।` },
        { lineNo: 3, code: `    print(f"{num} x {i} = {num * i}")`, meaning: `f-string की मदद से साफ-सुथरा पहाड़ा प्रिंट करता है।` }
      ],
      english: [
        { lineNo: 1, code: `num = ${n}`, meaning: `Sets the target multiplier ${n}.` },
        { lineNo: 2, code: `for i in range(1, 11):`, meaning: `Iterates i from 1 to 10.` },
        { lineNo: 3, code: `    print(f"{num} x {i} = {num * i}")`, meaning: `Uses an f-string to format and print each table row.` }
      ]
    },
    overall: {
      telugu: `ఈ కోడ్ ${n}వ ఎక్కాన్ని (Multiplication Table) 1 నుంచి 10 వరకు ప్రింట్ చేస్తుంది.`,
      hindi: `यह कोड ${n} का पहाड़ा 1 से 10 तक प्रिंट करता है।`,
      english: `Generates a clean formatted multiplication table for ${n} from 1 to 10.`
    },
    tip: {
      telugu: `చిట్కా: f"..." స్ట్రింగ్ లో { } మధ్య మనం నేరుగా గణిత ఫలితాలను చూపించవచ్చు.`,
      hindi: `टिप: f"..." स्ट्रिंग में { } के अंदर सीधे वेरिएबल या गुणा लिखा जा सकता है।`,
      english: `Tip: f-strings evaluate expressions inside curly braces {} dynamically.`
    },
    challenge: {
      question: {
        telugu: `ఇప్పుడు ${n + 2}వ ఎక్కాన్ని 12 వరకు ప్రింట్ అయ్యేలా మార్చండి!`,
        hindi: `अब ${n + 2} का पहाड़ा 12 तक प्रिंट करने के लिए कोड बदलें!`,
        english: `Update num to ${n + 2} and extend the table up to 12!`
      },
      hint: `Change range(1, 11) to range(1, 13)`
    }
  }),

  factorial: (n = 5) => ({
    title: `Factorial of ${n}`,
    pythonCode: `n = ${n}\nfact = 1\nfor i in range(1, n + 1):\n    fact *= i\nprint(f"Factorial of {n} is {fact}")`,
    lines: {
      telugu: [
        { lineNo: 1, code: `n = ${n}`, meaning: `ఫ్యాక్టోరియల్ కనుగొనవలసిన సంఖ్య ${n} ని తీసుకుంటుంది.` },
        { lineNo: 2, code: `fact = 1`, meaning: `గుణకారం కోసం fact విలువను 1 తో ఆరంభిస్తుంది.` },
        { lineNo: 3, code: `for i in range(1, n + 1):`, meaning: `1 నుంచి ${n} వరకు ప్రతి సంఖ్యతో గుణిస్తుంది.` },
        { lineNo: 4, code: `    fact *= i`, meaning: `ప్రతి దశలో fact = fact * i అని లెక్కిస్తుంది.` }
      ],
      hindi: [
        { lineNo: 1, code: `n = ${n}`, meaning: `वह संख्या (${n}) सेट करता है जिसका फैक्टोरियल निकालना है।` },
        { lineNo: 2, code: `fact = 1`, meaning: `गुणा के लिए शुरुआती मान 1 रखता है।` },
        { lineNo: 3, code: `for i in range(1, n + 1):`, meaning: `1 से ${n} तक लूप चलाता है।` },
        { lineNo: 4, code: `    fact *= i`, meaning: `हर चरण में fact को i से गुणा करता है।` }
      ],
      english: [
        { lineNo: 1, code: `n = ${n}`, meaning: `Sets input integer n = ${n}.` },
        { lineNo: 2, code: `fact = 1`, meaning: `Starts product accumulator at 1.` },
        { lineNo: 3, code: `for i in range(1, n + 1):`, meaning: `Loops through 1..n.` },
        { lineNo: 4, code: `    fact *= i`, meaning: `Multiplies fact by i on every step.` }
      ]
    },
    overall: {
      telugu: `ఈ కోడ్ ${n}! (${n} ఫ్యాక్టోరియల్) విలువను 1 నుండి ${n} వరకు గుణించి చూపుతుంది.`,
      hindi: `यह कोड 1 से ${n} तक सभी संख्याओं को गुणा करके ${n}! (फैक्टोरियल) निकालता है।`,
      english: `Computes n! iteratively using a bounded product accumulator.`
    },
    tip: {
      telugu: `చిట్కా: fact = 0 పెడితే ఏ సంఖ్యను గుణించినా 0 నే వస్తుంది, అందుకే 1 పెట్టాలి.`,
      hindi: `टिप: यदि fact = 0 रखेंगे तो पूरा उत्तर 0 हो जाएगा, इसलिए शुरुआत 1 से करते हैं।`,
      english: `Tip: Product accumulators must always start at 1 (multiplicative identity).`
    },
    challenge: {
      question: {
        telugu: `n = 7 పెట్టి 7! విలువ ఎంత వస్తుందో పరీక్షించండి.`,
        hindi: `n = 7 रखकर जांचें कि 7! का उत्तर क्या आता है।`,
        english: `Set n = 7 and verify 7! = 5040 in the live sandbox.`
      },
      hint: `Change n = ${n} to n = 7`
    }
  }),

  star_pattern: (n = 5) => ({
    title: `Right-Angle Star Triangle (${n} Rows)`,
    pythonCode: `rows = ${n}\nfor i in range(1, rows + 1):\n    print("* " * i)`,
    lines: {
      telugu: [
        { lineNo: 1, code: `rows = ${n}`, meaning: `మొత్తం ఎన్ని వరుసలు (${n}) కావాలలో నిర్ణయిస్తుంది.` },
        { lineNo: 2, code: `for i in range(1, rows + 1):`, meaning: `1వ వరుస నుంచి ${n}వ వరుస వరకు తిరుగుతుంది.` },
        { lineNo: 3, code: `    print("* " * i)`, meaning: `ప్రతి వరుసలో i సార్లు నక్షత్రం (*) ను ప్రింట్ చేస్తుంది.` }
      ],
      hindi: [
        { lineNo: 1, code: `rows = ${n}`, meaning: `कुल कितनी पंक्तियां (${n}) प्रिंट करनी हैं, यह तय करता है।` },
        { lineNo: 2, code: `for i in range(1, rows + 1):`, meaning: `पंक्ति 1 से ${n} तक लूप चलाता है।` },
        { lineNo: 3, code: `    print("* " * i)`, meaning: `हर पंक्ति में i बार स्टार (*) प्रिंट करता है।` }
      ],
      english: [
        { lineNo: 1, code: `rows = ${n}`, meaning: `Sets triangle height to ${n}.` },
        { lineNo: 2, code: `for i in range(1, rows + 1):`, meaning: `Iterates row index i from 1 to ${n}.` },
        { lineNo: 3, code: `    print("* " * i)`, meaning: `Repeats the string "* " i times per row.` }
      ]
    },
    overall: {
      telugu: `ఈ కోడ్ పైథాన్ స్ట్రింగ్ మల్టిప్లికేషన్ తో ${n} వరుసల నక్షత్రాల త్రిభుజాన్ని గీస్తుంది.`,
      hindi: `यह कोड Python स्ट्रिंग गुणा का उपयोग करके ${n} पंक्तियों का स्टार त्रिकोण बनाता है।`,
      english: `Draws a ${n}-row star triangle cleanly using Python string repetition.`
    },
    tip: {
      telugu: `చిట్కా: Python లో "hi" * 3 అంటే "hihihi" అని వస్తుంది—దీనితో నమూనాలు (patterns) చాలా సులభం.`,
      hindi: `टिप: Python में "* " * i सीधे पैटर्न बनाता है, नेस्टेड लूप की जरूरत नहीं पड़ती।`,
      english: `Tip: String multiplication avoids boilerplate nested loops for simple patterns.`
    },
    challenge: {
      question: {
        telugu: `నక్షత్రాలు పై నుంచి క్రిందికి తగ్గుతూ (inverted triangle) వచ్చేలా కోడ్ మార్చండి!`,
        hindi: `ऊपर से नीचे घटता हुआ उल्टा स्टार त्रिकोण बनाएं!`,
        english: `Reverse the range to print an inverted star triangle!`
      },
      hint: `Use range(rows, 0, -1)`
    }
  })
};

function detectInputLanguage(prompt, preferredLang) {
  if (/[\u0C00-\u0C7F]/.test(prompt)) return 'Telugu (Unicode)';
  if (/[\u0900-\u097F]/.test(prompt)) return 'Hindi (Unicode)';
  const p = prompt.toLowerCase();
  if (/(nundi|varaku|cheyyi|cheppu|koodu|sankhya|pedda|chinna|okka|lo|ekkam)/.test(p)) {
    return 'Telugu (Tenglish)';
  }
  if (/(se|tak|karo|batao|likho|jodo|pahada|bada|chota|dikhao|sankhya)/.test(p)) {
    return 'Hindi (Hinglish)';
  }
  return preferredLang === 'telugu' ? 'Telugu / English' : preferredLang === 'hindi' ? 'Hindi / English' : 'English';
}

function normalizeLangKey(lang) {
  const l = String(lang || 'telugu').toLowerCase();
  if (l.includes('hi')) return 'hindi';
  if (l.includes('en')) return 'english';
  return 'telugu';
}

function deterministicTranslate(prompt, explanationLanguage = 'telugu') {
  const langKey = normalizeLangKey(explanationLanguage);
  const p = String(prompt || '').toLowerCase();
  const nums = (p.match(/\d+/g) || []).map(Number);

  let tpl;
  if (/(even|sari|sam\b)/.test(p)) {
    const limit = nums.length ? Math.min(100, Math.max(4, nums[nums.length - 1])) : 20;
    tpl = TEMPLATES.even_sum(limit);
  } else if (/(prime|pradhana|abhajya)/.test(p)) {
    const limit = nums.length ? Math.min(100, Math.max(10, nums[nums.length - 1])) : 30;
    tpl = TEMPLATES.prime_numbers(limit);
  } else if (/(largest|biggest|max|pedda|bada|list)/.test(p)) {
    tpl = TEMPLATES.largest_in_list();
  } else if (/(table|ekkam|pahada|multiplic)/.test(p)) {
    const target = nums.length ? Math.min(25, Math.max(2, nums[0])) : 5;
    tpl = TEMPLATES.multiplication_table(target);
  } else if (/(factorial|fact\b)/.test(p)) {
    const target = nums.length ? Math.min(12, Math.max(1, nums[0])) : 5;
    tpl = TEMPLATES.factorial(target);
  } else if (/(star|triangle|pattern|nakshatra)/.test(p)) {
    const rows = nums.length ? Math.min(12, Math.max(3, nums[0])) : 5;
    tpl = TEMPLATES.star_pattern(rows);
  } else {
    const limit = nums.length ? Math.min(50, Math.max(3, nums[nums.length - 1])) : 10;
    tpl = TEMPLATES.numbers_1_to_n(limit);
  }

  return {
    title: tpl.title,
    detectedInputLanguage: detectInputLanguage(prompt, langKey),
    explanationLanguage: langKey,
    pythonCode: tpl.pythonCode,
    overallExplanation: tpl.overall[langKey],
    lineByLineExplanation: tpl.lines[langKey],
    beginnerTip: tpl.tip[langKey],
    practiceChallenge: {
      question: tpl.challenge.question[langKey],
      hint: tpl.challenge.hint
    },
    llm: {
      live: false,
      provider: 'BhashaCode Regional NLU Fallback',
      model: 'bhashacode-nlu-v1'
    }
  };
}

module.exports = {
  parseJsonBody,
  sendJson,
  callGrokLLM,
  deterministicTranslate,
  normalizeLangKey,
  detectInputLanguage
};
