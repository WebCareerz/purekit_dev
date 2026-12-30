function decodePart(part: string) {
  const binary = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid JWT part");
  return value as Record<string, unknown>;
}

// Display only. A decoded payload does not establish signature validity.
export function decodeJwt(input: string) {
  const token = input.trim().replace(/^(?:authorization\s*:\s*)?bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length !== 3 || /\s/.test(token)) return null;
  try {
    const header = decodePart(parts[0]);
    const payloadObj = decodePart(parts[1]);
    return {
      header: JSON.stringify(header, null, 2),
      payload: JSON.stringify(payloadObj, null, 2),
      signature: parts[2],
      payloadObj,
    };
  } catch {
    return null;
  }
}
