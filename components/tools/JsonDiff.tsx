"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trackTool } from "@/lib/analytics";
import { diffJson } from "@/lib/json-diff";
import CopyButton from "./CopyButton";
import { GitCompare } from "lucide-react";

interface JsonDiffProps {
  t: Record<string, unknown>;
}

export default function JsonDiff({ t }: JsonDiffProps) {
  const common = t.common as Record<string, string>;
  const toolT = (t.tools as Record<string, Record<string, string>>)["json-diff"];

  const [json1, setJson1] = useState("");
  const [json2, setJson2] = useState("");
  const [diff, setDiff] = useState<string>("");
  const [error, setError] = useState("");

  const context = { tool: "json-diff", mode: "compare" } as const;

  function invalidate() {
    setDiff("");
    setError("");
  }

  function handleCompare() {
    invalidate();
    trackTool("Tool Start", context);
    let side: "invalid_left" | "invalid_right" | "failed" = "invalid_left";
    try {
      const left: unknown = JSON.parse(json1);
      side = "invalid_right";
      const right: unknown = JSON.parse(json2);
      side = "failed";
      const differences = diffJson(left, right);
      setDiff(differences.length ? differences.join("\n") : toolT.noDifferences);
      trackTool("Tool Complete", context, differences.length ? "different" : "same");
    } catch {
      const field = side === "invalid_left" ? toolT.json1 : toolT.json2;
      setError(side === "failed" ? toolT.compareFailed : field + " · " + toolT.invalidJson);
      trackTool("Tool Error", context, side);
    }
  }

  return (
    <div className="space-y-4">
      <Button onClick={handleCompare} size="sm">
        <GitCompare className="h-4 w-4 mr-1.5" />
        {toolT.compare}
      </Button>

      {error && (
        <div role="alert" className="border border-destructive/50 bg-destructive/10 rounded-lg p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">{toolT.json1}</label>
          <Textarea
            value={json1}
            aria-label={toolT.json1}
            onChange={(e) => { invalidate(); setJson1(e.target.value); }}
            placeholder={toolT.jsonPlaceholder}
            className="font-mono text-sm min-h-[200px] sm:min-h-[300px]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">{toolT.json2}</label>
          <Textarea
            value={json2}
            aria-label={toolT.json2}
            onChange={(e) => { invalidate(); setJson2(e.target.value); }}
            placeholder={toolT.jsonPlaceholder}
            className="font-mono text-sm min-h-[200px] sm:min-h-[300px]"
          />
        </div>
      </div>

      {diff && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{toolT.differences}</span>
            <CopyButton text={diff} context={context} copyLabel={common.copy} copiedLabel={common.copied} />
          </div>
          <pre role="status" className="break-all p-3 bg-muted rounded-lg text-xs font-mono whitespace-pre-wrap min-h-[100px]">
            {diff}
          </pre>
        </div>
      )}
    </div>
  );
}
