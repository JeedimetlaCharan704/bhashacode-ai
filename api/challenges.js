const { sendJson, normalizeLangKey } = require('./_lib');

const CHALLENGES = [
  {
    id: 'CH-01',
    level: 'Beginner',
    prompt: {
      telugu: '1 nundi 10 varaku numbers print cheyyi',
      hindi: '1 se 10 tak numbers print karo',
      english: 'Print numbers from 1 to 10'
    },
    title: {
      telugu: 'లూప్ ప్రాథమికాలు: 1 నుంచి 10 వరకు అంకెలు',
      hindi: 'लूप की शुरुआत: 1 से 10 तक गिनती',
      english: 'Loop Basics: Print 1 to 10'
    },
    starterCode: 'for i in range(1, 11):\n    print(i, end=" ")',
    expectedOutput: '1 2 3 4 5 6 7 8 9 10'
  },
  {
    id: 'CH-02',
    level: 'Beginner',
    prompt: {
      telugu: '1 nundi 20 varaku even numbers mariyu vati sum print cheyyi',
      hindi: '1 se 20 tak even numbers aur unka sum print karo',
      english: 'Print even numbers from 1 to 20 and their sum'
    },
    title: {
      telugu: 'సరి సంఖ్యలు (Even Numbers) & మొత్తం',
      hindi: 'सम संख्याएं (Even Numbers) और योग',
      english: 'Even Numbers & Sum Accumulator'
    },
    starterCode: 'total = 0\nfor i in range(1, 21):\n    if i % 2 == 0:\n        print(i, end=" ")\n        total += i\nprint()\nprint("Sum:", total)',
    expectedOutput: 'Sum: 110'
  },
  {
    id: 'CH-03',
    level: 'Intermediate',
    prompt: {
      telugu: 'oka list lo unna pedda number (largest) ni find cheyyi',
      hindi: 'ek list me sabse bada number (largest) dhoondo',
      english: 'Find the largest number in a list'
    },
    title: {
      telugu: 'లిస్ట్ లో అతిపెద్ద సంఖ్యను కనుగొనడం',
      hindi: 'लिस्ट में सबसे बड़ी संख्या खोजना',
      english: 'Linear Scan: Largest Value in List'
    },
    starterCode: 'nums = [14, 67, 23, 89, 45]\nbest = nums[0]\nfor x in nums:\n    if x > best:\n        best = x\nprint("Largest:", best)',
    expectedOutput: 'Largest: 89'
  },
  {
    id: 'CH-04',
    level: 'Intermediate',
    prompt: {
      telugu: '2 nundi 30 varaku prime numbers print cheyyi',
      hindi: '2 se 30 tak prime numbers print karo',
      english: 'Print all prime numbers up to 30'
    },
    title: {
      telugu: 'ప్రధాన సంఖ్యల (Prime Numbers) శోధన',
      hindi: 'अभाज्य संख्याएं (Prime Numbers) खोजना',
      english: 'Prime Number Sieve Check'
    },
    starterCode: 'primes = []\nfor n in range(2, 31):\n    ok = True\n    for d in range(2, int(n ** 0.5) + 1):\n        if n % d == 0:\n            ok = False\n            break\n    if ok:\n        primes.append(n)\nprint("Primes:", primes)',
    expectedOutput: '[2, 3, 5, 7, 11, 13, 17, 19, 23, 29]'
  }
];

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
  const url = new URL(req.url, 'http://localhost');
  const lang = normalizeLangKey(url.searchParams.get('language') || 'telugu');

  const items = CHALLENGES.map((c) => ({
    id: c.id,
    level: c.level,
    title: c.title[lang],
    prompt: c.prompt[lang],
    starterCode: c.starterCode,
    expectedOutput: c.expectedOutput
  }));

  return sendJson(res, 200, { language: lang, challenges: items });
};
