// Downloads always use the stream output. Only the optional preview is text.
export async function transformGzip(source: Blob, mode: "compress" | "decompress") {
  const transform = mode === "compress" ? new CompressionStream("gzip") : new DecompressionStream("gzip");
  const stream = source.stream().pipeThrough(transform);
  const type = mode === "compress" ? "application/gzip" : "application/octet-stream";
  return new Response(stream, { headers: { "Content-Type": type } }).blob();
}

export function base64Blob(input: string) {
  const binary = atob(input.trim());
  return new Blob([Uint8Array.from(binary, (ch) => ch.charCodeAt(0))]);
}

export async function gzipPreview(blob: Blob, mode: "compress" | "decompress") {
  // Never put a partial Base64 string in the output field.
  if (blob.size > 1024 * 1024) return { kind: "large" } as const;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (mode === "compress") {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return { kind: "text", text: btoa(binary) } as const;
  }
  if (!bytes.length) return { kind: "empty" } as const;
  try {
    if (!bytes.includes(0)) {
      return { kind: "text", text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) } as const;
    }
  } catch {
    // Non-UTF-8 data is still a valid download.
  }
  return { kind: "binary" } as const;
}
