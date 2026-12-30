function kind(value: unknown) {
  if (value === null) return "null";
  return Array.isArray(value) ? "array" : typeof value;
}

// Iterative traversal also handles deeply nested inputs without recursive stack growth.
export function diffJson(left: unknown, right: unknown): string[] {
  const lines: string[] = [];
  const pending = [{ left, right, path: "" }];
  while (pending.length) {
    const { left: a, right: b, path } = pending.pop()!;
    if (a === b) continue;
    if (a === undefined || b === undefined) {
      lines.push(`${a === undefined ? "+" : "-"} ${path}: ${JSON.stringify(a === undefined ? b : a)}`);
    } else if (kind(a) !== kind(b)) {
      lines.push(`${path || "$"}: type changed from ${kind(a)} to ${kind(b)}`);
    } else if (a && b && typeof a === "object" && typeof b === "object") {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of [...keys].reverse()) {
        const subpath = Array.isArray(a) ? `${path}[${key}]`
          : /^[a-zA-Z_$][\w$]*$/.test(key) ? (path ? path + "." + key : key)
          : `${path}[${JSON.stringify(key)}]`;
        pending.push({
          left: Object.hasOwn(a, key) ? (a as Record<string, unknown>)[key] : undefined,
          right: Object.hasOwn(b, key) ? (b as Record<string, unknown>)[key] : undefined,
          path: subpath,
        });
      }
    } else {
      lines.push(`${path || "$"}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
    }
  }
  return lines;
}
