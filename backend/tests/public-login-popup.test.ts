import { describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const REPO_ROOT = path.resolve(__dirname, '../..');

interface ClassListMock {
  classes: Set<string>;
  add: (cls: string) => void;
  remove: (cls: string) => void;
  toggle: (cls: string, force?: boolean) => void;
  contains: (cls: string) => boolean;
}

function createClassList(initial: string[] = []): ClassListMock {
  const classes = new Set(initial);
  return {
    classes,
    add(cls: string) {
      classes.add(cls);
    },
    remove(cls: string) {
      classes.delete(cls);
    },
    toggle(cls: string, force?: boolean) {
      if (typeof force === 'boolean') {
        if (force) classes.add(cls);
        else classes.delete(cls);
      } else if (classes.has(cls)) {
        classes.delete(cls);
      } else {
        classes.add(cls);
      }
    },
    contains(cls: string) {
      return classes.has(cls);
    }
  };
}

function createPopupVmContext(options: {
  devoteeSessionJson?: string | null;
  windowAuthFlag?: boolean | { authenticated: boolean };
  otherModalOpen?: boolean;
  phoneValue?: string;
} = {}) {
  const storage = new Map<string, string>();
  if (options.devoteeSessionJson) {
    storage.set('divine_bharat_devotee_session', options.devoteeSessionJson);
  }

  const loginModal = {
    id: 'login-modal',
    classList: createClassList(['login-modal-overlay']),
    attrs: { 'aria-hidden': 'true' } as Record<string, string>,
    setAttribute(k: string, v: string) {
      this.attrs[k] = v;
    },
    getAttribute(k: string) {
      return this.attrs[k] ?? null;
    }
  };

  const statusEl = {
    id: 'devotee-login-status',
    className: 'devotee-login-status',
    textContent: '',
    hidden: true
  };

  const countryCodeEl = { id: 'devotee-login-country-code', value: '+91' };
  const phoneEl = { id: 'devotee-login-phone', value: options.phoneValue ?? '9840012345' };

  const elements: Record<string, unknown> = {
    'login-modal': loginModal,
    'devotee-login-status': statusEl,
    'devotee-login-country-code': countryCodeEl,
    'devotee-login-phone': phoneEl
  };

  const appSource = fs.readFileSync(path.join(REPO_ROOT, 'app.js'), 'utf8');
  const startIdx = appSource.indexOf('const DEVOTEE_LOGIN_POPUP_DELAY_MS = 15000;');
  const endIdx = appSource.indexOf('// 6. Virtual Diya & Daily Sankalpam');
  const phoneStart = appSource.indexOf('function normalizeInternationalPhone(');
  const phoneEnd = appSource.indexOf('function generateClientIdempotencyKey(');

  if (startIdx === -1 || endIdx === -1 || phoneStart === -1 || phoneEnd === -1) {
    throw new Error('Could not locate devotee login popup logic in app.js');
  }

  const code = `
    ${appSource.slice(phoneStart, phoneEnd)}
    ${appSource.slice(startIdx, endIdx)}
    ({
      DEVOTEE_LOGIN_POPUP_DELAY_MS,
      isPublicDevoteeAuthenticated,
      scheduleDevoteeLoginPopup,
      openLoginModal,
      closeLoginModal,
      handleDevoteeLoginFormSubmit
    })
  `;

  const sandbox = {
    setTimeout,
    clearTimeout,
    Date,
    Number,
    JSON,
    window: {
      DIVINE_BHARAT_DEVOTEE_AUTH: options.windowAuthFlag
    },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k)
    },
    document: {
      getElementById: (id: string) => elements[id] ?? null,
      querySelectorAll: (selector: string) => {
        if (selector === '.modal-overlay.open') {
          return options.otherModalOpen ? [{}] : [];
        }
        return [];
      }
    }
  };

  const exports = vm.runInNewContext(code, sandbox) as {
    DEVOTEE_LOGIN_POPUP_DELAY_MS: number;
    isPublicDevoteeAuthenticated: () => boolean;
    scheduleDevoteeLoginPopup: () => void;
    openLoginModal: (tab?: string) => void;
    closeLoginModal: () => void;
    handleDevoteeLoginFormSubmit: (e: { preventDefault: () => void }) => void;
  };

  return { exports, loginModal, statusEl, storage };
}

describe('Divine Bharat Release 1 — Public Devotee 15-Second Login Popup', () => {
  it('triggers automatically after exactly 15 seconds on every fresh unauthenticated visit and stays closed once dismissed', () => {
    vi.useFakeTimers();
    try {
      // Visit 1
      const visit1 = createPopupVmContext();
      expect(visit1.exports.DEVOTEE_LOGIN_POPUP_DELAY_MS).toBe(15000);
      expect(visit1.exports.isPublicDevoteeAuthenticated()).toBe(false);

      visit1.exports.scheduleDevoteeLoginPopup();

      // Still closed right before 15 seconds
      vi.advanceTimersByTime(14999);
      expect(visit1.loginModal.classList.contains('open')).toBe(false);

      // Opens at 15 seconds
      vi.advanceTimersByTime(1);
      expect(visit1.loginModal.classList.contains('open')).toBe(true);
      expect(visit1.loginModal.getAttribute('aria-hidden')).toBe('false');

      // Closing dismisses for the rest of the current page session (does not reopen)
      visit1.exports.closeLoginModal();
      expect(visit1.loginModal.classList.contains('open')).toBe(false);
      expect(visit1.loginModal.getAttribute('aria-hidden')).toBe('true');

      visit1.exports.scheduleDevoteeLoginPopup();
      vi.advanceTimersByTime(30000);
      expect(visit1.loginModal.classList.contains('open')).toBe(false);

      // Visit 2 (fresh page load): triggers again after 15 seconds
      const visit2 = createPopupVmContext();
      visit2.exports.scheduleDevoteeLoginPopup();
      vi.advanceTimersByTime(15000);
      expect(visit2.loginModal.classList.contains('open')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does NOT appear for already authenticated devotee visitors (localStorage or window session)', () => {
    vi.useFakeTimers();
    try {
      const futureIso = new Date(Date.now() + 3600_000).toISOString();
      const authByStorage = createPopupVmContext({
        devoteeSessionJson: JSON.stringify({ authenticated: true, expiresAt: futureIso })
      });
      expect(authByStorage.exports.isPublicDevoteeAuthenticated()).toBe(true);
      authByStorage.exports.scheduleDevoteeLoginPopup();
      vi.advanceTimersByTime(30000);
      expect(authByStorage.loginModal.classList.contains('open')).toBe(false);

      const authByWindow = createPopupVmContext({ windowAuthFlag: true });
      expect(authByWindow.exports.isPublicDevoteeAuthenticated()).toBe(true);
      authByWindow.exports.scheduleDevoteeLoginPopup();
      vi.advanceTimersByTime(30000);
      expect(authByWindow.loginModal.classList.contains('open')).toBe(false);

      // Expired devotee session is treated as unauthenticated and DOES show after 15s
      const pastIso = new Date(Date.now() - 60_000).toISOString();
      const expiredSession = createPopupVmContext({
        devoteeSessionJson: JSON.stringify({ authenticated: true, expiresAt: pastIso })
      });
      expect(expiredSession.exports.isPublicDevoteeAuthenticated()).toBe(false);
      expiredSession.exports.scheduleDevoteeLoginPopup();
      vi.advanceTimersByTime(15000);
      expect(expiredSession.loginModal.classList.contains('open')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('provides an honest temporary OTP pending message without faking login or authentication', () => {
    const ctx = createPopupVmContext({ phoneValue: '9840012345' });
    ctx.exports.handleDevoteeLoginFormSubmit({ preventDefault: () => {} });

    expect(ctx.statusEl.hidden).toBe(false);
    expect(ctx.statusEl.className).toContain('is-info');
    expect(ctx.statusEl.textContent).toMatch(/SMS provider integration is pending/i);
    expect(ctx.statusEl.textContent).toMatch(/have not been signed in/i);
    // Must NEVER mark user as authenticated
    expect(ctx.exports.isPublicDevoteeAuthenticated()).toBe(false);
    expect(ctx.storage.get('divine_bharat_devotee_session')).toBeUndefined();
  });
});
