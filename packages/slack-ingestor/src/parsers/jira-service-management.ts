import type { ChannelDefaults, Message, ParsedAlarmEvent, ParserFn } from "./types.js";
import { resolveRegion } from "../region-map.js";
import { firedAtFromSlackTimestamp } from "./slack-timestamp.js";

const TRANSITIONED_TO_ALARM_RE = /\btransitioned\s+to\s+ALARM\b/i;
const STATE_CHANGE_TO_ALARM_RE = /\bState Change:\s*(?:OK|INSUFFICIENT_DATA)\s*->\s*ALARM\b/i;

/** Header of the current JSM card: `Alert #132335 · :red_circle: Open · P3` (JSM puts an invisible character after `#`). */
const CARD_HEADER_RE = /^Alert #\W*\d+\s+·\s+.+\s+·\s+P[1-5]$/u;

/** Description on the same line as its label, as the current JSM card shows it once expanded. */
const INLINE_DESCRIPTION_RE = /^[>\s]*(?::[\w+-]+:\s*)?Description:[ \t]+(\S[\s\S]*)$/m;

/**
 * Parser for Jira Service Management ChatOps alert cards.
 *
 * JSM messages are rendered as Slack Block Kit cards, usually inside
 * `attachments[0].blocks`, but we also support top-level blocks and legacy
 * attachment title/text fallbacks. The alarm title mirrors Opsgenie:
 *   `Alert #112717: ALARM: "alarm-name" in EU (Milan)`
 *
 * Since 2026-12-22 the card has a header block with number, status and
 * priority, and hides the description behind a "Show description" button.
 */
export const parseJiraServiceManagement: ParserFn = (
  message: Message,
  defaults: ChannelDefaults,
): ParsedAlarmEvent | null => {
  if (!isJiraServiceManagementSource(message)) {
    return null;
  }

  const texts = collectMessageTexts(message);
  const title = findAlarmTitle(texts);
  if (!title) {
    return null;
  }

  // JSM can update the original Slack card to Closed; the CloudWatch transition
  // we ingest is still identified by the ALARM title, like the Opsgenie parser.
  const titleParts = title.match(
    /\bALARM:\s*"([^"]+)"\s+in\s+(.+?)(?:\s+(?:Status|Responders|Priority|Description)\b|$)/,
  );
  const alarmName = titleParts?.[1]?.trim();
  const regionLabel = titleParts?.[2]?.trim();

  if (!alarmName) {
    console.warn("[jsm] Could not extract alarm name from title:", title);
    return null;
  }

  const awsRegion: string | null = regionLabel
    ? resolveRegion(regionLabel, defaults.defaultAwsRegion)
    : defaults.defaultAwsRegion ?? null;

  if (!awsRegion) {
    console.warn("[jsm] Could not resolve AWS region from title:", title);
    return null;
  }

  const rawDescription = extractDescription(texts);
  const { description, reason } = splitDescriptionAndReason(rawDescription);
  // A card with a collapsed description cannot show the transition: its header
  // tells it apart from the notices about an alert, which must be skipped.
  const isCollapsedCard = rawDescription === null && hasCardHeader(message);
  if (!isCollapsedCard && !isAlarmTransition(rawDescription, reason)) {
    return null;
  }

  const firedAt = firedAtFromSlackTimestamp(message, "jsm");

  return {
    name: alarmName,
    firedAt,
    awsRegion,
    awsAccountId: defaults.defaultAwsAccountId,
    description,
    reason,
  };
};

type SlackText = {
  text?: unknown;
};

type SlackBlock = {
  type?: unknown;
  text?: SlackText;
  fields?: SlackText[];
  elements?: unknown[];
};

type SlackAttachment = {
  title?: string;
  text?: string;
  fallback?: string;
  pretext?: string;
  author_name?: string;
  footer?: string;
  service_name?: string;
  blocks?: unknown[];
};

function isJiraServiceManagementSource(message: Message): boolean {
  const sourceTexts = collectSourceTexts(message)
    .map((text) => text.toLowerCase());

  if (sourceTexts.some((text) => text.includes("opsgenie"))) {
    return false;
  }

  return sourceTexts.some((text) => (
    text.includes("jira service management") ||
    text.includes("jsm chatops")
  ));
}

function hasCardHeader(message: Message): boolean {
  const blocks: unknown[] = message.blocks ?? [];
  return blocks.some((block) => {
    if (!isRecord(block) || block["type"] !== "header") return false;
    const text = (block as SlackBlock).text?.text;
    return typeof text === "string" && CARD_HEADER_RE.test(text.trim());
  });
}

function collectSourceTexts(message: Message): string[] {
  const texts: string[] = [];
  const rawMessage = message as Record<string, unknown>;

  pushText(texts, rawMessage["username"]);

  const botProfile = rawMessage["bot_profile"];
  if (isRecord(botProfile)) {
    pushText(texts, botProfile["name"]);
    pushText(texts, botProfile["app_name"]);
    pushText(texts, botProfile["real_name"]);
  }

  const attachments = message.attachments as SlackAttachment[] | undefined;
  for (const attachment of attachments ?? []) {
    pushText(texts, attachment.author_name);
    pushText(texts, attachment.footer);
    pushText(texts, attachment.service_name);
    pushText(texts, attachment.text);
    pushText(texts, attachment.fallback);
    collectBlocksText(attachment.blocks, texts);
  }

  collectBlocksText(message.blocks as unknown[] | undefined, texts);

  return texts;
}

function collectMessageTexts(message: Message): string[] {
  const texts: string[] = [];

  // The text of a card with a header is a one-line summary of its blocks.
  if (!hasCardHeader(message)) {
    pushText(texts, message.text);
  }

  const attachments = message.attachments as SlackAttachment[] | undefined;
  for (const attachment of attachments ?? []) {
    pushText(texts, attachment.title);
    pushText(texts, attachment.pretext);
    pushText(texts, attachment.text);
    pushText(texts, attachment.fallback);
    collectBlocksText(attachment.blocks, texts);
  }

  collectBlocksText(message.blocks as unknown[] | undefined, texts);

  return texts;
}

function collectBlocksText(blocks: unknown[] | undefined, texts: string[]): void {
  if (!blocks) return;

  for (const block of blocks) {
    if (!isRecord(block)) continue;

    const slackBlock = block as SlackBlock;
    pushText(texts, slackBlock.text?.text);

    for (const field of slackBlock.fields ?? []) {
      pushText(texts, field.text);
    }

    collectElementsText(slackBlock.elements, texts);
  }
}

function collectElementsText(elements: unknown[] | undefined, texts: string[]): void {
  if (!elements) return;

  for (const element of elements) {
    if (!isRecord(element)) continue;

    const text = element["text"];
    if (typeof text === "string") {
      pushText(texts, text);
    } else if (isRecord(text)) {
      pushText(texts, text["text"]);
    }

    const nestedElements = element["elements"];
    if (Array.isArray(nestedElements)) {
      collectElementsText(nestedElements, texts);
    }
  }
}

function findAlarmTitle(texts: string[]): string | null {
  for (const text of texts) {
    const normalized = normalizeSlackText(text);
    for (const line of normalized.split(/\n+/)) {
      const candidate = line.trim();
      if (/\bALARM:\s*"/.test(candidate)) {
        return candidate;
      }
    }
  }

  return null;
}

function extractDescription(texts: string[]): string | null {
  for (let index = 0; index < texts.length; index++) {
    const text = texts[index]!;
    const normalized = normalizeSlackText(text);
    const labeled = extractLabeledDescription(normalized);
    if (labeled) return labeled;

    const inline = normalized.match(INLINE_DESCRIPTION_RE)?.[1];
    if (inline) return stripFooter(inline.replace(/^>\s?/gm, ""));

    if (normalizeLabel(normalized) === "description") {
      const followingValue = extractFollowingDescriptionValue(texts, index + 1);
      if (followingValue) return followingValue;
    }
  }

  for (const text of texts) {
    const normalized = normalizeSlackText(text);
    if (normalized.includes("Threshold Crossed:") && !/\bALARM:\s*"/.test(normalized)) {
      return stripFooter(normalized);
    }
  }

  for (const text of texts) {
    const normalized = normalizeSlackText(text);
    if (/^CloudWatch alarm\b/i.test(normalized)) {
      return stripFooter(normalized);
    }
  }

  return null;
}

function extractFollowingDescriptionValue(texts: string[], startIndex: number): string | null {
  const valueLines: string[] = [];

  for (let i = startIndex; i < texts.length; i++) {
    const normalized = normalizeSlackText(texts[i]!);
    const lines = normalized
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      if (isDescriptionTerminator(line)) {
        return stripFooter(valueLines.join("\n")).trim() || null;
      }
      valueLines.push(line);
    }
  }

  return stripFooter(valueLines.join("\n")).trim() || null;
}

function extractLabeledDescription(text: string): string | null {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const descriptionIndex = lines.findIndex((line) => normalizeLabel(line) === "description");
  if (descriptionIndex === -1) {
    return null;
  }

  const valueLines: string[] = [];
  for (let i = descriptionIndex + 1; i < lines.length; i++) {
    const line = lines[i]!;
    if (isDescriptionTerminator(line)) {
      break;
    }
    valueLines.push(line);
  }

  const value = stripFooter(valueLines.join("\n")).trim();
  return value || null;
}

function isDescriptionTerminator(line: string): boolean {
  const label = normalizeLabel(line);
  return (
    label === "status" ||
    label === "responders" ||
    label === "priority" ||
    line.startsWith("Added by ") ||
    /\bALARM:\s*"/.test(line)
  );
}

function splitDescriptionAndReason(rawDescription: string | null): {
  description: string | null;
  reason: string | null;
} {
  if (!rawDescription) {
    return { description: null, reason: null };
  }

  const text = rawDescription.replace(/\s+/g, " ").trim();
  const thresholdIndex = text.indexOf("Threshold Crossed:");

  if (thresholdIndex === -1) {
    const transitionMatch = text.match(TRANSITIONED_TO_ALARM_RE);
    if (transitionMatch?.index !== undefined) {
      const description = text.substring(0, transitionMatch.index).trim() || null;
      const reason = text.substring(transitionMatch.index).trim() || null;
      return { description, reason };
    }

    const stateChangeMatch = text.match(STATE_CHANGE_TO_ALARM_RE);
    if (stateChangeMatch?.index !== undefined) {
      const description = text.substring(0, stateChangeMatch.index).trim() || null;
      const reason = text.substring(stateChangeMatch.index).trim() || null;
      return { description, reason };
    }

    return { description: text || null, reason: null };
  }

  const description = text.substring(0, thresholdIndex).trim() || null;
  const reason = text.substring(thresholdIndex).trim() || null;

  return { description, reason };
}

function isAlarmTransition(rawDescription: string | null, reason: string | null): boolean {
  const transitionText = reason ?? rawDescription;
  if (!transitionText) {
    return false;
  }

  return (
    transitionText.includes("Threshold Crossed:") ||
    TRANSITIONED_TO_ALARM_RE.test(transitionText) ||
    STATE_CHANGE_TO_ALARM_RE.test(transitionText)
  );
}

function normalizeLabel(line: string): string {
  return line
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/:$/, "")
    .trim()
    .toLowerCase();
}

function stripFooter(text: string): string {
  return text.replace(/\nAdded by Jira Service Management ChatOps[\s\S]*$/i, "").trim();
}

function normalizeSlackText(text: string): string {
  return text
    .replace(/<[^|>\s]+\|([^>]+)>/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/&quot;/g, "\"")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

function pushText(texts: string[], value: unknown): void {
  if (typeof value !== "string") return;

  const trimmed = value.trim();
  if (trimmed) texts.push(trimmed);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
