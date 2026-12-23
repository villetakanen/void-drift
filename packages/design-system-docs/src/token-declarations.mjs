// Read declaration text without resolving aliases or normalising its formatting.
export function tokenDeclarations(css) {
  const declarations = new Map();
  // Mask comments outside strings so a documented name is not a declaration.
  let source = "";
  let quote = "";
  for (let i = 0; i < css.length; i++) {
    const character = css[i];
    if (quote) {
      source += character;
      if (character === "\\" && i + 1 < css.length) {
        i++;
        source += css[i];
      } else if (character === quote) quote = "";
    } else if (character === '"' || character === "'") {
      quote = character;
      source += character;
    } else if (character === "/" && css[i + 1] === "*") {
      source += "  ";
      i += 2;
      while (i < css.length && !(css[i] === "*" && css[i + 1] === "/")) {
        source += css[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < css.length) {
        source += "  ";
        i++;
      }
    } else source += character;
  }
  let boundary = true;
  quote = "";
  for (let i = 0; i < source.length; i++) {
    const character = source[i];
    if (quote) {
      if (character === "\\") i++;
      else if (character === quote) quote = "";
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      boundary = false;
      continue;
    }
    if (character === ";" || character === "{" || character === "}") {
      boundary = true;
      continue;
    }
    if (!boundary || /\s/.test(character)) continue;
    boundary = false;
    const match = source.slice(i).match(/^(--[\w-]+)\s*:\s*/);
    if (!match) continue;
    const start = i + match[0].length;
    let valueQuote = "";
    let end = start;
    for (; end < source.length; end++) {
      const character = source[end];
      if (valueQuote) {
        if (character === "\\") end++;
        else if (character === valueQuote) valueQuote = "";
      } else if (character === '"' || character === "'") valueQuote = character;
      else if (character === ";") break;
    }
    if (end === source.length)
      throw new Error(`Unterminated declaration ${match[1]}`);
    declarations.set(match[1], source.slice(start, end).trim());
    i = end;
    boundary = true;
  }
  return declarations;
}

export function rowsFromDeclarations(css, guide, rows) {
  const declarations = tokenDeclarations(css);
  return rows.map(({ token, description }) => {
    const value = declarations.get(token);
    if (value === undefined)
      throw new Error(`${guide}: missing token declaration ${token}`);
    return { token, value, description };
  });
}
