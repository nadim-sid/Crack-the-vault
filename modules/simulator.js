/**
 * Crack the Vault - Attack Simulator
 *
 * Contract (CONTRACTS.md, section 2):
 *   simulateAttack(password, strategy, maxGuesses)
 *
 *   password   - test password (string)
 *   strategy   - "dictionary" | "pattern" | "bruteforce"
 *   maxGuesses - maximum attempts allowed (positive integer)
 *
 *   Returns:
 *   {
 *     strategy:    "dictionary",
 *     found:       true,     // was the password guessed?
 *     attempts:    150,      // actual number of guesses made
 *     capped:      false,    // did the attempt limit stop the search?
 *     explanation: "Password found in dictionary"
 *   }
 *
 * The simulator never makes more than maxGuesses attempts.
 * Everything runs locally against test strings only.
 */

// Larger built-in list of very common passwords (most common first).
// Based on the patterns in widely published breach lists like rockyou.
const COMMON_PASSWORDS = [
  "123456", "password", "123456789", "12345678", "12345", "qwerty",
  "abc123", "football", "monkey", "letmein", "111111", "1234567",
  "dragon", "baseball", "sunshine", "iloveyou", "trustno1", "princess",
  "admin", "welcome", "login", "master", "hello", "freedom", "whatever",
  "shadow", "superman", "michael", "summer", "winter", "secret",
  "starwars", "pokemon", "computer", "cheese", "flower", "soccer",
  "000000", "121212", "654321", "666666", "696969", "123123",
  "1234", "12345678910", "qwertyuiop", "asdfghjkl", "zxcvbnm", "1q2w3e4r",
  "qazwsx", "qwerty123", "password1", "password123", "passw0rd", "p@ssword",
  "letmein1", "admin123", "root", "toor", "guest", "test", "user",
  "changeme", "default", "access", "ninja", "mustang", "harley",
  "ranger", "hunter", "buster", "thomas", "robert", "jordan", "jennifer",
  "michelle", "daniel", "hannah", "maggie", "ashley", "amanda", "jessica",
  "charlie", "andrew", "matthew", "joshua", "tigger", "chelsea", "biteme",
  "soccer1", "hockey", "batman", "spiderman", "superman1", "pokemon1",
  "chocolate", "cookie", "orange", "banana", "apple", "purple", "yellow",
  "silver", "golden", "diamond", "angel", "angels", "flowers", "butterfly",
  "liverpool", "arsenal", "chelsea1", "barcelona", "manutd", "rangers",
  "london", "newyork", "america", "canada", "jesus", "christ", "heaven",
  "lovely", "loveme", "iloveu", "forever", "beautiful", "sweety", "honey",
  "babygirl", "sunshine1", "princess1", "cutie", "sweetie", "darling",
  "qwerty1", "1qaz2wsx", "zaq12wsx", "q1w2e3r4", "abcd1234", "abcdef",
  "aaaaaa", "zzzzzz", "asdf", "asdfgh", "qweasd", "poiuy", "lkjhg",
  "january", "february", "summer2023", "winter2023", "spring", "autumn",
  "monday", "friday", "weekend", "holiday", "vacation", "school", "college",
  "money", "dollar", "freedom1", "america1", "patriot", "liberty", "eagle",
  "trustme", "nothing", "qwerty12", "123qwe", "iloveyou1", "welcome1",
];

const LEET_MAP = { a: "@", e: "3", i: "1", o: "0", s: "$", t: "7" };
// Ordered most-common first. Includes number+symbol combos people actually use,
// like "123!" in Password123! and "2024!" in Summer2024!.
const COMMON_SUFFIXES = [
  "!", "1", "123", "!!", "?", "@", "#", "$", "1234", "12", "!@#",
  "123!", "1!", "12!", "1234!", "321", "007", "69", "2024", "2024!",
  "2023", "2023!", "2025", "2025!", "123!@#",
];
const BRUTEFORCE_CHARSET = "abcdefghijklmnopqrstuvwxyz0123456789";
const BRUTEFORCE_MAX_LENGTH = 4;

// ---------------------------------------------------------------------------
// Guess generators (each yields candidate guesses one at a time)
// ---------------------------------------------------------------------------

function* dictionaryGuesses(wordlist = COMMON_PASSWORDS) {
  yield* wordlist;
}

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function leet(word) {
  return [...word].map((c) => LEET_MAP[c.toLowerCase()] || c).join("");
}

/** Common human tweaks of one word, most likely first, no duplicates. */
function* variationsOf(word) {
  const seen = new Set();
  const bases = [];
  for (const v of [word, capitalize(word), word.toUpperCase()]) {
    bases.push(v, leet(v));
  }

  function* fresh(candidates) {
    for (const c of candidates) {
      if (!seen.has(c)) {
        seen.add(c);
        yield c;
      }
    }
  }

  // 1. Base word, capitalized, uppercase, and leetspeak versions
  yield* fresh(bases);
  // 2. Symbol / number suffixes: password!, Password123, Password123!
  for (const b of bases) yield* fresh(COMMON_SUFFIXES.map((s) => b + s));
  // 3. Numbers 0-99: password1, password07
  for (const b of bases) {
    for (let n = 0; n < 100; n++) {
      yield* fresh([b + n, b + String(n).padStart(2, "0")]);
    }
  }
  // 4. Years, optionally with "!": summer2024, Summer2024!
  for (const b of bases) {
    for (let y = 1970; y <= 2030; y++) yield* fresh([b + y, b + y + "!"]);
  }
}

// Yield the variations of every word "round by round" instead of finishing one
// word before starting the next. This way the likely tweaks (Word123!, Word2024!)
// of every common word are tried before the unlikely ones of any word, so a
// password like Password123! is found in far fewer guesses.
function* patternGuesses(wordlist = COMMON_PASSWORDS) {
  const streams = wordlist.map((w) => variationsOf(w));
  let anyLeft = true;
  while (anyLeft) {
    anyLeft = false;
    for (const stream of streams) {
      const next = stream.next();
      if (!next.done) {
        anyLeft = true;
        yield next.value;
      }
    }
  }
}

/** Every combination of the charset, shortest first. */
function* bruteforceGuesses(
  charset = BRUTEFORCE_CHARSET,
  maxLength = BRUTEFORCE_MAX_LENGTH
) {
  for (let length = 1; length <= maxLength; length++) {
    const idx = new Array(length).fill(0);
    while (true) {
      yield idx.map((i) => charset[i]).join("");
      // Increment like an odometer
      let pos = length - 1;
      while (pos >= 0 && ++idx[pos] === charset.length) {
        idx[pos] = 0;
        pos--;
      }
      if (pos < 0) break;
    }
  }
}

const STRATEGIES = {
  dictionary: {
    guesses: dictionaryGuesses,
    foundMsg: "Password found in dictionary",
    exhaustedMsg: "Password not in the common password list",
  },
  pattern: {
    guesses: patternGuesses,
    foundMsg: "Password found as a variation of a common word",
    exhaustedMsg: "Password does not match any common pattern",
  },
  bruteforce: {
    guesses: bruteforceGuesses,
    foundMsg: "Password found by trying every combination",
    exhaustedMsg: `Password not found in all lowercase/digit combinations up to ${BRUTEFORCE_MAX_LENGTH} characters`,
  },
};

// ---------------------------------------------------------------------------
// Entropy analysis
// ---------------------------------------------------------------------------

// Estimate password strength in "bits of entropy". The idea: how many
// possible passwords share this one's shape? That depends on the pool of
// characters it draws from and how long it is.
//   bits = length * log2(poolSize)
// More bits means more guesses an attacker needs, on average.
function estimateEntropy(password) {
  if (typeof password !== "string" || password.length === 0) {
    return { bits: 0, poolSize: 0, label: "empty", guessesToCrack: 0 };
  }

  // Work out which character sets the password draws from.
  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26; // lowercase
  if (/[A-Z]/.test(password)) poolSize += 26; // uppercase
  if (/[0-9]/.test(password)) poolSize += 10; // digits
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32; // symbols (approx.)

  const bits = password.length * Math.log2(poolSize);

  // A rough label, matching how strength meters usually band entropy.
  let label;
  if (bits < 28) label = "very weak";
  else if (bits < 36) label = "weak";
  else if (bits < 60) label = "reasonable";
  else if (bits < 128) label = "strong";
  else label = "very strong";

  return {
    bits: Math.round(bits * 10) / 10,
    poolSize,
    label,
    // Average guesses to crack by brute force = half the search space.
    guessesToCrack: Math.pow(2, bits - 1),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function simulateAttack(password, strategy, maxGuesses) {
  if (typeof password !== "string") {
    throw new TypeError("password must be a string");
  }
  const config = STRATEGIES[strategy];
  if (!config) {
    throw new Error(
      `Unknown strategy "${strategy}". Use dictionary, pattern, or bruteforce.`
    );
  }
  if (!Number.isInteger(maxGuesses) || maxGuesses < 1) {
    throw new Error("maxGuesses must be a positive integer");
  }

  let attempts = 0;
  for (const guess of config.guesses()) {
    if (attempts >= maxGuesses) {
      return {
        strategy,
        found: false,
        attempts,
        capped: true,
        explanation: `Stopped after reaching the limit of ${maxGuesses} guesses`,
      };
    }
    attempts++;
    if (guess === password) {
      return {
        strategy,
        found: true,
        attempts,
        capped: false,
        explanation: config.foundMsg,
      };
    }
  }

  // Ran out of guesses to try before hitting the limit
  return {
    strategy,
    found: false,
    attempts,
    capped: false,
    explanation: config.exhaustedMsg,
  };
}

// Works with Node (require) and as a plain <script> in the browser.
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    simulateAttack,
    estimateEntropy,
    COMMON_PASSWORDS,
    variationsOf,
  };
} else if (typeof window !== "undefined") {
  window.simulateAttack = simulateAttack;
  window.estimateEntropy = estimateEntropy;
}

// Demo: node modules/simulator.js
if (typeof require !== "undefined" && require.main === module) {
  for (const pw of ["password", "Summer2024!", "ab1", "zq9x!Lm#2026"]) {
    console.log(`\nTarget: ${pw}`);
    for (const s of ["dictionary", "pattern", "bruteforce"]) {
      const r = simulateAttack(pw, s, 100000);
      console.log(
        `  ${s.padEnd(11)} found=${String(r.found).padEnd(5)} ` +
          `attempts=${String(r.attempts).padStart(6)} capped=${r.capped}`
      );
    }
  }
}
