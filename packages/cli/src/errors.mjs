// Error types carrying the process exit code the CLI should use:
// 0 ok, 1 runtime/refusal error, 2 usage error.

export class CliError extends Error {
  constructor(message, { exitCode = 1, errorCode = null, payload = null } = {}) {
    super(message);
    this.name = 'CliError';
    this.exitCode = exitCode;
    this.errorCode = errorCode;
    // Extra machine-readable fields merged into the --json error object.
    this.payload = payload;
  }
}

export class UsageError extends CliError {
  constructor(message) {
    super(message, { exitCode: 2 });
    this.name = 'UsageError';
  }
}
