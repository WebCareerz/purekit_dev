import { useEffect, useRef } from "react";
import { trackTool, type ToolContext } from "@/lib/analytics";

// One attempt per continuous edit and source. Values stay local. Only report
// invalid input after a pause, so typing does not send an error per keystroke.
export function useLiveTool(
  { tool, mode, source }: ToolContext,
  value: string,
  status: "invalid" | "ready" | "unknown" | "pending",
) {
  const attempt = useRef({ source, started: false, complete: false, invalid: false });
  useEffect(() => {
    if (!value.trim() || source !== attempt.current.source) {
      attempt.current = { source, started: false, complete: false, invalid: false };
    }
    if (!value.trim()) return;
    const state = attempt.current;
    const context = { tool, mode, source };
    if (!state.started) {
      trackTool("Tool Start", context);
      state.started = true;
    }
    if (status === "pending") return;
    if (status !== "invalid") {
      if (!state.complete) trackTool("Tool Complete", context, status === "unknown" ? "unknown" : undefined);
      state.complete = true;
      return;
    }
    const timer = setTimeout(() => {
      if (!state.invalid) trackTool("Tool Error", context, "invalid");
      state.invalid = true;
    }, 1000);
    return () => clearTimeout(timer);
  }, [tool, mode, source, value, status]);
}
