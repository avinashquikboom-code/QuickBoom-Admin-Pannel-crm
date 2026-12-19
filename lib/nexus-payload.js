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
