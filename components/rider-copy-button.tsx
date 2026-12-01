"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

export function RiderCopyButton({ value, label, fieldLabel, success }: {
  value: string; label: string; fieldLabel: string; success: string;
}) {
  const [feedback, setFeedback] = useState<"copied" | "manual" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("copied");
    } catch {
      setFeedback("manual");
    }
  }

  return <div className="rw-copy">
    <button type="button" onClick={copy}>
      <Copy size={16} aria-hidden="true" /> {label}
    </button>
    <p className="rw-feedback" role="status">
      {feedback === "copied" ? success : feedback === "manual" ? "아래 내용을 선택해 복사하세요." : ""}
    </p>
    {feedback === "manual" && <label>{fieldLabel}
      <input readOnly value={value} onFocus={event => event.target.select()} />
    </label>}
  </div>;
}
