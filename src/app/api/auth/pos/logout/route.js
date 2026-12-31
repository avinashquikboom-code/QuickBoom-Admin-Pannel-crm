function isHttps(request) {
  const forwarded = request.headers.get('x-forwarded-proto');
  return forwarded
    ? forwarded.split(',')[0].trim() === 'https'
    : new URL(request.url).protocol === 'https:';
}

function clearCookie(name, secure) {
  const parts = [`${name}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export async function POST(request) {
  const secure = isHttps(request);
  const response = Response.json({ ok: true });
  response.headers.append('Set-Cookie', clearCookie('qb_pos_session', secure));
  response.headers.append('Set-Cookie', clearCookie('qb_pos_refresh', secure));
  response.headers.append('Set-Cookie', clearCookie('qb_pos_remember', secure));
  return response;
}
