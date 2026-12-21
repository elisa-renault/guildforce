/**
 * Centralized logger for Guildforce
 * - In development: outputs to console
 * - In production: captures silently to logCapture for bug reports
 */

import createDebug from 'debug';

import './logCapture';

const isDev = import.meta.env.DEV;

const devInfo = createDebug('guildforce:info');
const devDebug = createDebug('guildforce:debug');
devInfo.enabled = isDev;
devDebug.enabled = isDev;

const originalConsoleWarn = console.warn.bind(console);
const originalConsoleError = console.error.bind(console);

/**
 * Logger utility - use instead of console.log/error/warn
 */
export const log = {
  /**
   * Debug messages - only shown in development
   */
  debug: (...args: unknown[]) => {
    if (isDev) {
      devDebug('[DEBUG]', ...args);
    }
  },

  /**
   * Informational messages - only shown in development
   */
  info: (...args: unknown[]) => {
    if (isDev) {
      devInfo('[INFO]', ...args);
    }
  },

  /**
   * Warning messages - shown in dev, captured in prod
   */
  warn: (...args: unknown[]) => {
    if (isDev) {
      originalConsoleWarn('[WARN]', ...args);
    } else {
      console.warn('[WARN]', ...args);
    }
  },

  /**
   * Error messages - shown in dev, captured in prod
   */
  error: (...args: unknown[]) => {
    if (isDev) {
      originalConsoleError('[ERROR]', ...args);
    } else {
      console.error('[ERROR]', ...args);
    }
  },
};

export default log;
