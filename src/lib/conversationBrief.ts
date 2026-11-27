export interface BriefMessageInput {
  sender: "user" | "assistant";
  content: string;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^[-•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractSeverityFromMessages(
  messages: BriefMessageInput[]
): string | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.sender !== "user") continue;
    const scaleMatch = msg.content.match(
      /\b(?:very mild|mild|moderate|strong|severe)?\s*\(?\s*([1-5]\s*\/\s*5)\s*\)?/i
    );
    if (scaleMatch) {
      return scaleMatch[0].replace(/\s+/g, " ").trim();
    }
    const wordMatch = msg.content.match(/\b(very mild|mild|moderate|strong|severe)\b/i);
    if (wordMatch) {
      const label = wordMatch[1];
      return label.charAt(0).toUpperCase() + label.slice(1).toLowerCase();
    }
  }
  return undefined;
}

export function buildConversationBriefSummary(params: {
  title: string;
  messages: BriefMessageInput[];
  indicators?: string[];
  onsetText?: string;
  triggersText?: string;
}): { summary: string; severity?: string } {
  const userMessages = params.messages.filter((m) => m.sender === "user");
  const assistantMessages = params.messages.filter((m) => m.sender === "assistant");

  const severity = extractSeverityFromMessages(userMessages);

  // Prefer Assessment Summary section if Luma already provided one
  const assessmentMsg = [...assistantMessages]
    .reverse()
    .find((m) => /\*\*(Assessment Summary|Likely Possibilities)\*\*/i.test(m.content));

  if (assessmentMsg) {
    const summarySectionMatch = assessmentMsg.content.match(
      /\*\*Assessment Summary\*\*\s*([\s\S]*?)(?:\n\s*\*\*|$)/i
    );
    const cleaned = stripMarkdown(
      summarySectionMatch?.[1] ?? assessmentMsg.content.slice(0, 260)
    );
    if (cleaned) {
      const firstTwoSentences = cleaned
        .split(/(?<=[.!?])\s+/)
        .slice(0, 2)
        .join(" ")
        .trim();
      if (firstTwoSentences) {
        return { summary: firstTwoSentences, severity };
      }
    }
  }

  // Otherwise build from substantive user symptom notes (skip short confirmation clicks)
  const substantiveUserNotes = userMessages
    .map((m) => m.content.trim())
    .filter(
      (c) =>
        c.length > 8 &&
        !/^(no, this covers everything|none|yes|ok|okay|mild|moderate|severe)$/i.test(
          c
        )
    );

  const primaryNote = substantiveUserNotes[0] ?? userMessages[0]?.content ?? params.title;
  const contextParts = [
    params.indicators && params.indicators.length > 0
      ? `Symptoms: ${params.indicators.join(", ")}`
      : "",
    params.onsetText ? `Onset: ${params.onsetText}` : "",
    params.triggersText ? `Triggers: ${params.triggersText}` : "",
  ].filter(Boolean);

  const combined =
    contextParts.length > 0 && primaryNote.length < 140
      ? `${primaryNote} (${contextParts.join(" · ")})`
      : primaryNote;

  return {
    summary: combined.slice(0, 280),
    severity,
  };
}
