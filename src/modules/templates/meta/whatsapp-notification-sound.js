'use client';

let sharedAudioCtx = null;
const playedKeys = new Set();

export function getLoggedInUserId() {
  if (typeof window === 'undefined') return 'default';
  try {
    const raw = window.localStorage.getItem('quikboom-next-auth-storage');
    const parsed = raw ? JSON.parse(raw) : null;
    const id = parsed?.state?.user?.id;
    return id ? String(id) : 'default';
  } catch {
    return 'default';
  }
}

export function getAuthToken() {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem('quikboom-next-auth-storage');
    const parsed = raw ? JSON.parse(raw) : null;
    return (
      parsed?.state?.token ||
      window.localStorage.getItem('qb_admin_token') ||
      window.localStorage.getItem('accessToken') ||
      ''
    );
  } catch {
    return '';
  }
}

export function loadSoundPreference(userId) {
  if (typeof window === 'undefined') return true;
  try {
    const key = `qb_wa_inbox_sound_${userId || getLoggedInUserId()}`;
    const val = window.localStorage.getItem(key);
    if (val === null) return true; // Default: sound enabled
    return val === 'true';
  } catch {
    return true;
  }
}

export function saveSoundPreference(enabled, userId) {
  if (typeof window === 'undefined') return;
  try {
    const key = `qb_wa_inbox_sound_${userId || getLoggedInUserId()}`;
    window.localStorage.setItem(key, String(Boolean(enabled)));
  } catch {
    // ignore storage errors
  }
}

export function loadDesktopNotifyPreference(userId) {
  if (typeof window === 'undefined') return false;
  try {
    const key = `qb_wa_inbox_desktop_${userId || getLoggedInUserId()}`;
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export function saveDesktopNotifyPreference(enabled, userId) {
  if (typeof window === 'undefined') return;
  try {
    const key = `qb_wa_inbox_desktop_${userId || getLoggedInUserId()}`;
    window.localStorage.setItem(key, String(Boolean(enabled)));
  } catch {
    // ignore
  }
}

export function unlockAudioContext() {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function hasPlayedMessageSound(dedupeKey) {
  if (!dedupeKey) return false;
  return playedKeys.has(dedupeKey);
}

export function markMessageSoundPlayed(dedupeKey) {
  if (!dedupeKey) return;
  playedKeys.add(dedupeKey);
  if (playedKeys.size > 500) {
    const first = playedKeys.values().next().value;
    if (first) playedKeys.delete(first);
  }
}

/**
 * Plays a short, crisp two-tone incoming WhatsApp notification chime.
 * Respects mute state, deduplication, and browser autoplay restrictions.
 */
export function playIncomingWhatsAppSound({ enabled = true, dedupeKey } = {}) {
  if (!enabled) return false;
  if (dedupeKey && playedKeys.has(dedupeKey)) return false;

  const ctx = unlockAudioContext();
  if (!ctx || ctx.state === 'suspended') {
    return false;
  }

  if (dedupeKey) {
    markMessageSoundPlayed(dedupeKey);
  }

  try {
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(880, 0, 0.09);
    playTone(1174.66, 0.085, 0.14);
    return true;
  } catch {
    return false;
  }
}
