import React from "react";

function renderInlineBold(text: string) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) =>
    seg.startsWith("**") && seg.endsWith("**") ? (
      <strong key={idx} className="font-semibold text-ink-graphite">
        {seg.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{seg}</React.Fragment>
    )
  );
}

export function renderFormattedMessage(text: string): React.ReactNode {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let currentList: { ordered: boolean; items: string[]; isWarningSection: boolean } | null = null;
  let inWarningSection = false;

  const flushList = (keyPrefix: string) => {
    if (!currentList) return;
    const list = currentList;
    currentList = null;

    blocks.push(
      <ul
        key={`${keyPrefix}-list`}
        className={`flex flex-col gap-1.5 my-1 pl-1 ${
          list.isWarningSection
            ? "p-3 rounded-lg bg-alert-soft/[0.06] border border-alert-soft/20"
            : ""
        }`}
      >
        {list.items.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-relaxed">
            <span
              aria-hidden="true"
              className={`mt-2 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                list.isWarningSection ? "bg-alert-soft" : "bg-thyme-deep"
              }`}
            />
            <span className="text-ink-graphite">{renderInlineBold(item)}</span>
          </li>
        ))}
      </ul>
    );
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`line-${idx}`);
      return;
    }

    // Standalone bold heading line (e.g. **Likely Possibilities** or **When to Seek Care:**)
    const headingMatch = line.match(/^(?:#{1,3}\s+)?\*\*([^*]+)\*\*:?$/);
    if (headingMatch) {
      flushList(`heading-${idx}`);
      const headingText = headingMatch[1].replace(/:$/, "").trim();
      inWarningSection = /red flag|seek|urgent|warning|prompt/i.test(headingText);

      blocks.push(
        <div key={`h-${idx}`} className="pt-2 first:pt-0">
          <span
            className={`font-mono text-[11px] uppercase tracking-wider font-semibold ${
              inWarningSection ? "text-alert-soft" : "text-thyme-deep"
            }`}
          >
            {headingText}
          </span>
        </div>
      );
      return;
    }

    // Markdown bullet or numbered item
    const bulletMatch = line.match(/^(?:[-*]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      const itemText = bulletMatch[1].trim();
      if (!currentList) {
        currentList = {
          ordered: /^\d+\./.test(line),
          items: [],
          isWarningSection: inWarningSection,
        };
      }
      currentList.items.push(itemText);
      return;
    }

    flushList(`para-${idx}`);

    // Inline heading-style line ending with colon (e.g. "Red flags to watch for:")
    if (/red flag|when to seek|warning signs/i.test(line) && line.endsWith(":")) {
      inWarningSection = true;
      blocks.push(
        <div key={`lh-${idx}`} className="pt-2">
          <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-alert-soft">
            {line.replace(/:$/, "")}
          </span>
        </div>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-sm sm:text-[15px] text-ink-graphite leading-relaxed">
        {renderInlineBold(line)}
      </p>
    );
  });

  flushList("end");

  return <div className="flex flex-col gap-2">{blocks}</div>;
}
