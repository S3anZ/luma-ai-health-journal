"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export interface TranscriptItem {
  id: string;
  sender: "user" | "assistant";
  content: string;
  timestamp: string;
}

export function ScrollableTranscript({
  transcript,
}: {
  transcript: TranscriptItem[];
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkOverflow = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    setHasMoreBelow(remaining > 12);
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(checkOverflow);
    window.addEventListener("resize", checkOverflow);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", checkOverflow);
    };
  }, [transcript.length, checkOverflow]);

  const handleScrollStep = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ top: 140, behavior: "smooth" });
  };

  return (
    <div className="bg-surface-paper border border-hairline-sage/70 p-3.5 rounded-lg flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wide text-slate-quiet">
          Conversation Transcript ({transcript.length} messages)
        </span>
        {hasMoreBelow && (
          <span className="font-mono text-[10px] text-thyme-deep">
            Scroll to read all
          </span>
        )}
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={checkOverflow}
          className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1"
        >
          {transcript.map((turn) => (
            <div
              key={turn.id}
              className={`text-sm p-2.5 rounded-lg ${
                turn.sender === "user"
                  ? "bg-surface-low text-ink-graphite"
                  : "bg-canvas-porcelain border border-hairline-sage/60 text-slate-quiet"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                <span className="font-semibold text-ink-graphite">
                  {turn.sender === "user" ? "Patient Log" : "Luma Companion"}
                </span>
                <span>{turn.timestamp}</span>
              </div>
              <p className="leading-relaxed whitespace-pre-line">{turn.content}</p>
            </div>
          ))}
        </div>

        {hasMoreBelow && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-surface-paper via-surface-paper/90 to-transparent flex items-end justify-center pb-1">
            <button
              type="button"
              onClick={handleScrollStep}
              className="pointer-events-auto px-2.5 py-0.5 rounded-full bg-surface-container border border-hairline-sage text-[11px] font-medium text-ink-graphite hover:bg-surface-container-high inline-flex items-center gap-1 shadow-xs"
            >
              <span>More below</span>
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
