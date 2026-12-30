"use client";

import { useState, useRef, useEffect } from "react";
import { trackTool, type ToolContext } from "@/lib/analytics";
import { Button } from "@/components/ui/button";

interface CopyButtonProps {
  context: ToolContext;
  kind?: "header" | "payload" | "signature" | "single" | "all" | "snippet";
  text: string;
  copyLabel: string;
  copiedLabel: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
}

export default function CopyButton({
  context,
  kind,
  text,
  copyLabel,
  copiedLabel,
  variant = "outline",
  size = "sm",
  className,
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy() {
    clearTimeout(timer.current);
    if (!text) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.readOnly = true;
      area.style.position = "fixed";
      area.style.opacity = "0";
      try {
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
      } catch {
        // Browsers can also block the legacy clipboard API.
      } finally {
        area.remove();
      }
    }
    if (ok) trackTool("Tool Copy", context, kind);
    else trackTool("Tool Error", context, "copy_failed");
    setStatus(ok ? "copied" : "failed");
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleCopy}
      className={className}
      type="button"
      aria-live="polite"
      disabled={!text}
    >
      {status === "copied" ? (
        <>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 mr-1"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {copiedLabel}
        </>
      ) : (
        <>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 mr-1"
          >
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </svg>
          {status === "failed" ? "Copy failed" : copyLabel}
        </>
      )}
    </Button>
  );
}
