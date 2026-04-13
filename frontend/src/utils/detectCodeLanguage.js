export function detectCodeLanguage(code) {
  const text = String(code || "");

  if (/#include\s+</.test(text) || /\bprintf\s*\(/.test(text)) {
    return "c";
  }

  if (
    /^\s*def\s+\w+\s*\(/m.test(text) ||
    /^\s*import\s+\w+/m.test(text) ||
    /\bprint\s*\(/.test(text)
  ) {
    return "python";
  }

  return "javascript";
}

