export class LedgerError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }
}

export class ValidationError extends LedgerError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message);
  }
}

export class InvariantViolationError extends LedgerError {
  constructor(message: string) {
    super('INVARIANT_VIOLATION', message);
  }
}

export class ReadOnlyLedgerError extends LedgerError {
  constructor(message = 'This ledger is a read-only snapshot. Only the canonical owner device can modify it.') {
    super('READ_ONLY_LEDGER', message);
  }
}

export class ConflictError extends LedgerError {
  constructor(message: string) {
    super('CONFLICT_ERROR', message);
  }
}

export class NotFoundError extends LedgerError {
  constructor(message: string) {
    super('NOT_FOUND', message);
  }
}

export class AlreadyReversedError extends LedgerError {
  constructor(message: string) {
    super('ALREADY_REVERSED', message);
  }
}
