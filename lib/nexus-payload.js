/**
 * Returns the result object of a QB Nexus API call.
 *
 * The shared `api` client already returns the server envelope
 * (`{ success, message, data }`), so the result is `response.data`.
 * A raw axios response (envelope one level deeper) is handled too.
 */
export function nexusPayload(response) {
  const body = response?.data;
  if (body && typeof body === 'object' && body.data && typeof body.data === 'object' && !Array.isArray(body.data)) {
    return body.data;
  }
  return body && typeof body === 'object' && !Array.isArray(body) ? body : {};
}

/** Readable error text from a failed API call. */
export function nexusError(error, fallback = 'Request failed.') {
  const msg = error?.response?.data?.message ?? error?.data?.message ?? error?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return String(msg || fallback);
}

/**
 * Readable text for an ElevenLabs voice session error.
 * The SDK calls onError(message: string, context?) where context can hold
 * errorType, code, debugMessage and details from the server.
 */
export function describeVoiceError(message, context, fallback = 'ElevenLabs voice connection failed.') {
  const base = typeof message === 'string' ? message : message?.message || '';
  const ctx = context && typeof context === 'object' ? context : {};
  const extra = [ctx.debugMessage, ctx.errorType && `type: ${ctx.errorType}`, ctx.code != null && `code: ${ctx.code}`]
    .filter(Boolean)
    .map(String);
  if (ctx.details && typeof ctx.details === 'object') {
    try { extra.push(JSON.stringify(ctx.details).slice(0, 300)); } catch {}
  } else if (ctx.details) {
    extra.push(String(ctx.details));
  }
  const text = [base, ...extra].filter(Boolean).join(' · ');
  return text || fallback;
}

/** Readable text for why a voice session ended, from the SDK's onDisconnect details. */
export function describeVoiceDisconnect(details) {
  if (!details || typeof details !== 'object' || details.reason === 'user') return '';
  const parts = [details.message, details.closeReason, details.closeCode != null && `close code ${details.closeCode}`]
    .filter(Boolean)
    .map(String);
  return parts.length ? `Voice session ended: ${parts.join(' · ')}` : '';
}
