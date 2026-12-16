/**
 * Minimal structured logger.
 *
 * The app deliberately has no third-party crash reporter, so this is the single
 * place that decides how diagnostics are surfaced. In development every level is
 * printed; in production only warnings and errors reach the console (which
 * Android forwards to logcat). Keeping the surface small makes it trivial to
 * swap in Sentry/OpenTelemetry later without touching call sites.
 */

export interface LogContext {
  [key: string]: unknown;
}

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const PREFIX = '[inkshelf]';

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

function write(level: LogLevel, message: string, context?: LogContext): void {
  if (level === 'debug' && isProduction()) return;
  if (level === 'info' && isProduction()) return;

  const line = `${PREFIX} ${level.toUpperCase()} ${message}`;
  if (level === 'error') {
    console.error(line, context ?? '');
  } else if (level === 'warn') {
    console.warn(line, context ?? '');
  } else {
    console.log(line, context ?? '');
  }
}

export const logger = {
  debug: (message: string, context?: LogContext) => write('debug', message, context),
  info: (message: string, context?: LogContext) => write('info', message, context),
  warn: (message: string, context?: LogContext) => write('warn', message, context),
  error: (message: string, context?: LogContext) => write('error', message, context),
};
