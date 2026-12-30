"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

import { base64Blob, gzipPreview, transformGzip } from "@/lib/gzip";
import { trackTool } from "@/lib/analytics";
import CopyButton from "./CopyButton";

interface GzipCompressDecompressProps {
  t: Record<string, unknown>;
}

export default function GzipCompressDecompress({ t }: GzipCompressDecompressProps) {
  const common = t.common as Record<string, string>;
  const toolT = (t.tools as Record<string, Record<string, string>>)[
    "gzip-compress-decompress"
  ];

  const [mode, setMode] = useState<"compress" | "decompress">("compress");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{
    blob: Blob;
    preview: Awaited<ReturnType<typeof gzipPreview>>;
    ratio: number | null;
  } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const context = { tool: "gzip-compress-decompress", mode, source: uploadedFile ? "file" : "text" } as const;
  const output = result?.preview.kind === "text" ? result.preview.text : "";

  function invalidate() {
    setResult(null);
    setError("");
  }

  async function run() {
    if (busy) return;
    invalidate();
    trackTool("Tool Start", context);
    if (!uploadedFile && !(mode === "compress" ? input : input.trim())) {
      setError(toolT.emptyInput);
      trackTool("Tool Error", context, "empty");
      return;
    }
    setBusy(true);
    try {
      const source = uploadedFile ?? (mode === "compress" ? new Blob([input]) : base64Blob(input));
      const blob = await transformGzip(source, mode);
      const preview = await gzipPreview(blob, mode);
      const ratio = mode === "compress" && source.size ? (1 - blob.size / source.size) * 100 : null;
      setResult({ blob, preview, ratio });
      trackTool("Tool Complete", context, preview.kind);
    } catch {
      setError(mode === "compress" ? toolT.compressError : toolT.decompressError);
      trackTool("Tool Error", context, "failed");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!result) return;
    try {
      const a = document.createElement("a");
      a.download = mode === "compress"
        ? (uploadedFile ? uploadedFile.name + ".gz" : "compressed.gz")
        : uploadedFile?.name.replace(/\.gz$/i, "") || (result.preview.kind === "text" ? "decompressed.txt" : "decompressed.bin");
      const url = URL.createObjectURL(result.blob);
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      trackTool("Tool Download", context);
    } catch {
      setError(toolT.downloadError);
      trackTool("Tool Error", context, "download_failed");
    }
  }

  function handleClear() {
    invalidate();
    setInput("");
    setUploadedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="flex gap-2 p-1 bg-muted rounded-lg w-fit">
        <Button
          disabled={busy}
          aria-pressed={mode === "compress"}
          onClick={() => {
            if (mode === "compress") return;
            setMode("compress");
            handleClear();
          }}
          size="sm"
          variant={mode === "compress" ? "default" : "ghost"}
        >
          {toolT.compress}
        </Button>
        <Button
          disabled={busy}
          aria-pressed={mode === "decompress"}
          onClick={() => {
            if (mode === "decompress") return;
            setMode("decompress");
            handleClear();
          }}
          size="sm"
          variant={mode === "decompress" ? "default" : "ghost"}
        >
          {toolT.decompress}
        </Button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 border border-border rounded-lg px-3 py-2 bg-muted/30">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={run} disabled={busy} size="sm">
            {busy ? toolT.working : mode === "compress" ? toolT.compressBtn : toolT.decompressBtn}
          </Button>
          {result && (
            <Button onClick={download} size="sm" variant="secondary">
              {mode === "compress" ? toolT.downloadGz : common.download}
            </Button>
          )}
        </div>

        <div className="h-5 w-px bg-border hidden sm:block" />

        <div className="flex max-w-full items-center gap-2">
          <Input
            ref={fileInputRef}
            type="file"
            disabled={busy}
            aria-label={toolT.chooseFile}
            onChange={(e) => {
              invalidate();
              setUploadedFile(e.target.files?.[0] ?? null);
              setInput("");
            }}
            accept={mode === "decompress" ? ".gz,.gzip" : undefined}
            className="w-[190px] min-w-0 text-sm"
          />
          <Button disabled={busy} onClick={handleClear} size="sm" variant="outline">
            {common.clear}
          </Button>
        </div>
      </div>

      {/* File info */}
      {uploadedFile && (
        <div className="text-sm text-muted-foreground">
          {toolT.uploadedFile}: <span className="font-medium break-all">{uploadedFile.name}</span>{" "}
          ({(uploadedFile.size / 1024).toFixed(2)} KB)
        </div>
      )}

      {/* Compression ratio */}
      {result && result.ratio !== null && (
        <div className="border border-border rounded-lg p-3 bg-muted/30">
          <div className="text-sm">
            {toolT.compressionRatio}: <span className="font-semibold text-primary">{result.ratio.toFixed(1)}%</span>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div role="alert" className="border border-destructive/50 bg-destructive/10 rounded-lg p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Input/Output */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">
              {mode === "compress" ? toolT.inputData : toolT.compressedInput}
            </label>
            {input && (
              <span className="text-xs text-muted-foreground">
                {input.length} {toolT.characters}
              </span>
            )}
          </div>
          <Textarea
            aria-label={mode === "compress" ? toolT.inputData : toolT.compressedInput}
            value={input}
            onChange={(e) => {
              invalidate();
              setInput(e.target.value);
              setUploadedFile(null);
              if (fileInputRef.current) {
                fileInputRef.current.value = "";
              }
            }}
            placeholder={
              mode === "compress"
                ? toolT.inputPlaceholder
                : toolT.compressedPlaceholder
            }
            className="font-mono text-sm max-h-[560px] min-h-[200px] sm:min-h-[400px]"
            disabled={busy || !!uploadedFile}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">
              {mode === "compress" ? toolT.compressedOutput : toolT.decompressedOutput}
            </label>
            {output && (
              <CopyButton text={output} context={context} copyLabel={common.copy} copiedLabel={common.copied} />
            )}
          </div>
          {result && (
            <p role="status" className="text-sm text-muted-foreground">
              {result.blob.size.toLocaleString()} bytes{" "}
              {result.preview.kind !== "text" && toolT[result.preview.kind + "Preview"]}
            </p>
          )}
          <Textarea
            aria-label={mode === "compress" ? toolT.compressedOutput : toolT.decompressedOutput}
            value={output}
            readOnly
            placeholder={result ? "" : toolT.outputPlaceholder}
            className="font-mono text-sm max-h-[560px] min-h-[200px] sm:min-h-[400px] bg-muted/50"
          />
        </div>
      </div>
    </div>
  );
}
