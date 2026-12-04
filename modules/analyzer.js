
 // Simple comparison of rule-based and pattern-aware password scoring.
 // This is for the course simulator, not for production password validation.

const LABELS = ["Very Weak", "Weak", "Fair", "Good", "Strong"];

const COMMON_WORDS = [
  "password", "qwerty", "letmein", "welcome", "admin", "iloveyou"
];

const SEQUENCES = [
  "0123456789", "9876543210",
  "abcdefghijklmnopqrstuvwxyz", "zyxwvutsrqponmlkjihgfedcba",
  "qwertyuiop", "asdfghjkl", "zxcvbnm"
];

// Basic checker: length and character types.
function basicScore(password) {
  if (password.length === 0) return 0;

  const characterTypes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^a-zA-Z0-9]/.test(password)
  ].filter(Boolean).length;

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (characterTypes >= 2) score++;
  if (characterTypes >= 3) score++;

  return score;
}

// Recognize substitutions such as @ for a and 0 for o.
function normalizeSubstitutions(password) {
  return password.toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/0/g, "o")
    .replace(/3/g, "e")
    .replace(/[$5]/g, "s")
    .replace(/[!1]/g, "i");
}

// Look for predictable sequences like abc, 123, and qwe.
function containsSequence(password) {
  const lower = password.toLowerCase();

  return SEQUENCES.some((sequence) => {
    for (let i = 0; i <= sequence.length - 3; i++) {
      if (lower.includes(sequence.slice(i, i + 3))) {
        return true;
      }
    }
    return false;
  });
}

// Main function used by the frontend.
export function analyzePassword(password) {
  if (typeof password !== "string") {
    throw new TypeError("Password must be a string");
  }

  const basic = basicScore(password);
  let smart = basic;

  const warnings = [];
  const suggestions = [];

  // Check password length.
  if (password.length === 0) {
    warnings.push("Password is empty");
    suggestions.push("Enter a password to check");
  } else if (password.length < 8) {
    warnings.push("Password is too short");
    suggestions.push("Use a longer password or passphrase");
    smart = Math.min(smart, 1);
  } else if (password.length < 12) {
    warnings.push("Password is shorter than 12 characters");
    suggestions.push("Try a longer password or passphrase");
  }

  // Check common passwords and substitutions.
  const normalized = normalizeSubstitutions(password);

  const isCommon =
    COMMON_WORDS.some((word) => normalized.includes(word)) ||
    /(123456|000000|111111)/.test(password);

  if (isCommon) {
    warnings.push("Contains a common password or word pattern");
    suggestions.push("Avoid common words and their symbol substitutions");
    smart = Math.min(smart, 1);
  }

  // Check repeated characters.
  if (/(.)\1{2,}/i.test(password)) {
    warnings.push("Contains repeated characters");
    suggestions.push("Avoid repeating the same character several times");
    smart = Math.max(0, smart - 1);
  }

  // Check sequences and keyboard patterns.
  if (containsSequence(password)) {
    warnings.push("Contains a predictable sequence or keyboard pattern");
    suggestions.push("Avoid sequences like 123, abc, or qwerty");
    smart = Math.min(smart, 2);
  }

  return {
    basic: {
      score: basic,
      label: LABELS[basic]
    },
    smart: {
      score: smart,
      label: LABELS[smart]
    },
    warnings,
    suggestions
  };
}
