import type { FastifyReply, FastifyRequest } from "fastify";
import { HttpError } from "../utils/http-errors.js";

/**
 * preValidation hook: unwraps a body sent as `{ encoded: "<base64url JSON>" }`.
 * Clients use it for free text copied from logs, which the WAF in front of the
 * API may mistake for an attack (e.g. "%2e%2e/"). Plain JSON bodies pass through
 * unchanged, and the decoded body still goes through the route's schema.
 */
export async function decodeBody(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const encoded = (request.body as { encoded?: unknown } | null | undefined)?.encoded;
  if (typeof encoded !== "string") return;

  try {
    request.body = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    HttpError.badRequest(reply, "Invalid encoded body");
  }
}
