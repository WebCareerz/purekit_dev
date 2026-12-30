"use client";

import { useState, useMemo } from "react";
import { Textarea } from "@/components/ui/textarea";
import CopyButton from "./CopyButton";

import { decodeJwt } from "@/lib/jwt";
import { useLiveTool } from "./useLiveTool";

const context = { tool: "jwt-decoder", mode: "decode" } as const;

interface JwtDecoderProps {
  t: Record<string, unknown>;
}

function formatTimestamp(ts: number): string {
  return new Date(ts * 1000).toLocaleString();
}

export default function JwtDecoder({ t }: JwtDecoderProps) {
  const common = t.common as Record<string, string>;
  const toolT = (t.tools as Record<string, Record<string, string>>)[
    "jwt-decoder"
  ];

  const [input, setInput] = useState("");
  const [checkedAt, setCheckedAt] = useState(0);
  const decoded = useMemo(() => input.trim() ? decodeJwt(input) : null, [input]);
  useLiveTool(context, input, decoded ? "ready" : "invalid");
  const error = input.trim() && !decoded ? toolT.invalidFormat : "";

  const expires = decoded?.payloadObj.exp;
  const isExpired = typeof expires === "number" ? expires <= checkedAt : null;

  return (
    <div className="space-y-4">
      {/* Input */}
      <div className="space-y-2">
        <label htmlFor="jwt-input" className="text-sm font-medium">{common.input}</label>
        <Textarea
          value={input}
          onChange={(e) => {
            setCheckedAt(Date.now() / 1000);
            setInput(e.target.value);
          }}
          id="jwt-input"
          placeholder={toolT.pasteToken}
          autoComplete="off"
          autoCapitalize="off"
          className="font-mono text-sm min-h-[120px] resize-y"
          spellCheck={false}
        />
      </div>

      {/* Error */}
      {error && (
        <div role="alert" className="text-sm px-3 py-1.5 rounded-md bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Decoded output */}
      {decoded && (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">{toolT.decodeNote}</p>
          {/* Expiration status & time claims */}
          {decoded.payloadObj && (
            <div className="border border-border rounded-lg p-3 bg-muted/30 space-y-2">
              {/* Expiration badge */}
              {isExpired !== null && (
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      isExpired
                        ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-400"
                        : "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-400"
                    }`}
                  >
                    {isExpired ? toolT.expired : toolT.active}
                  </span>
                </div>
              )}

              {/* Time claims */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                {typeof decoded.payloadObj.iat === "number" && (
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {toolT.issued}
                    </span>
                    <div className="font-mono text-foreground">
                      {formatTimestamp(decoded.payloadObj.iat)}
                    </div>
                  </div>
                )}
                {typeof decoded.payloadObj.exp === "number" && (
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {toolT.expires}
                    </span>
                    <div className="font-mono text-foreground">
                      {formatTimestamp(decoded.payloadObj.exp)}
                    </div>
                  </div>
                )}
                {typeof decoded.payloadObj.nbf === "number" && (
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {toolT.notBefore}
                    </span>
                    <div className="font-mono text-foreground">
                      {formatTimestamp(decoded.payloadObj.nbf)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Header */}
          <div className="border border-border rounded-lg divide-y divide-border">
            <div className="p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {toolT.header}
                </span>
                <CopyButton
                  context={context}
                  kind="header"
                  text={decoded.header}
                  copyLabel={common.copy}
                  copiedLabel={common.copied}
                  size="sm"
                  className="h-6 text-xs"
                />
              </div>
              <pre className="font-mono text-sm break-all text-foreground whitespace-pre-wrap">
                {decoded.header}
              </pre>
            </div>

            {/* Payload */}
            <div className="p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {toolT.payload}
                </span>
                <CopyButton
                  context={context}
                  kind="payload"
                  text={decoded.payload}
                  copyLabel={common.copy}
                  copiedLabel={common.copied}
                  size="sm"
                  className="h-6 text-xs"
                />
              </div>
              <pre className="font-mono text-sm break-all text-foreground whitespace-pre-wrap">
                {decoded.payload}
              </pre>
            </div>

            {/* Signature */}
            <div className="p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {toolT.signature}
                </span>
                <CopyButton
                  context={context}
                  kind="signature"
                  text={decoded.signature}
                  copyLabel={common.copy}
                  copiedLabel={common.copied}
                  size="sm"
                  className="h-6 text-xs"
                />
              </div>
              <div className="font-mono text-sm break-all text-foreground">
                {decoded.signature}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
