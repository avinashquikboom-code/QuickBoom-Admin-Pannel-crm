export type ApiErrorCategory =
  | 'NETWORK_DISCONNECTED'
  | 'TIMEOUT'
  | 'SERVER_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'CLIENT_ERROR';

export interface ClassifiedApiError {
  category: ApiErrorCategory;
  status: number;
  message: string;
  isTransient: boolean;
  backendException: string | null;
}

const extractBackendMessage = (err: any): string | null => {
  const data = err?.response?.data;
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map(String).join(', ');
  }
  if (typeof data.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  if (Array.isArray(data.message) && data.message.length > 0) {
    return data.message.map(String).join(', ');
  }
  if (typeof data.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  return null;
};

export function classifyApiError(error: unknown): ClassifiedApiError {
  const err = (error || {}) as any;
  const status = Number(err?.response?.status || 0);
  const code = String(err?.code || '').toUpperCase();
  const rawMsg = typeof err?.message === 'string' ? err.message : '';
  const backendMsg = extractBackendMessage(err);

  const isTimeout =
    code === 'ECONNABORTED' ||
    code === 'ETIMEDOUT' ||
    status === 408 ||
    /timeout/i.test(rawMsg);

  if (isTimeout) {
    return {
      category: 'TIMEOUT',
      status: status || 408,
      message: 'The request timed out. Please retry.',
      isTransient: true,
      backendException: backendMsg || rawMsg || null,
    };
  }

  if (!status) {
    return {
      category: 'NETWORK_DISCONNECTED',
      status: 0,
      message: 'Unable to connect to the server. Check your internet connection.',
      isTransient: true,
      backendException: rawMsg || code || 'NETWORK_ERROR',
    };
  }

  if (status === 500) {
    return {
      category: 'SERVER_ERROR',
      status: 500,
      message: 'The server encountered an internal error.',
      isTransient: true,
      backendException: backendMsg || rawMsg || null,
    };
  }

  if (status === 502 || status === 503 || status === 504) {
    return {
      category: 'SERVICE_UNAVAILABLE',
      status,
      message: 'The service is temporarily unavailable.',
      isTransient: true,
      backendException: backendMsg || rawMsg || null,
    };
  }

  if (status === 429) {
    return {
      category: 'RATE_LIMITED',
      status: 429,
      message: backendMsg || 'Too many requests. Please wait a moment and try again.',
      isTransient: true,
      backendException: backendMsg || rawMsg || null,
    };
  }

  if (status === 401) {
    return {
      category: 'UNAUTHORIZED',
      status: 401,
      message: backendMsg || 'Your session has expired. Please sign in again.',
      isTransient: false,
      backendException: backendMsg || rawMsg || null,
    };
  }

  if (status === 403) {
    return {
      category: 'FORBIDDEN',
      status: 403,
      message: backendMsg || 'You are not authorized to perform this action.',
      isTransient: false,
      backendException: backendMsg || rawMsg || null,
    };
  }

  return {
    category: 'CLIENT_ERROR',
    status,
    message: backendMsg || rawMsg || 'Something went wrong',
    isTransient: false,
    backendException: backendMsg || rawMsg || null,
  };
}
