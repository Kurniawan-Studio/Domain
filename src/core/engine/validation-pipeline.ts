export class ValidationError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

export interface ValidationContext {
  /** Where the value came from, used for error reporting only. */
  readonly source: string;
}

export type Validator<T> = (value: T, context: ValidationContext) => void;

interface RegisteredValidator<T> {
  readonly name: string;
  readonly run: Validator<T>;
}

/**
 * Ordered chain-of-responsibility validators.
 *
 * Every mutation passes through the pipeline before it is allowed to touch
 * state or storage. Validators run in registration order and stop at the first
 * failure, so the reported error is always the most specific one.
 */
export class ValidationPipeline<T> {
  private readonly validators: RegisteredValidator<T>[] = [];

  add(name: string, run: Validator<T>): this {
    this.validators.push({ name, run });
    return this;
  }

  get size(): number {
    return this.validators.length;
  }

  names(): string[] {
    return this.validators.map((validator) => validator.name);
  }

  run(value: T, context: ValidationContext): void {
    for (const validator of this.validators) {
      try {
        validator.run(value, context);
      } catch (error) {
        if (error instanceof ValidationError) {
          throw error;
        }
        throw new ValidationError(
          validator.name,
          error instanceof Error ? error.message : 'Invalid value.',
        );
      }
    }
  }
}

/** Rejects empty, over-long, or control-character-laden display names. */
export function assertDisplayName(value: string, maxLength: number): void {
  const trimmed = value.trim();

  if (!trimmed) {
    throw new ValidationError('name', 'Name cannot be empty.');
  }

  if (trimmed.length > maxLength) {
    throw new ValidationError('name', `Name must be ${maxLength} characters or fewer.`);
  }

  // eslint-disable-next-line no-control-regex -- deliberately rejecting C0/C1 controls.
  if (/[\u0000-\u001f\u007f-\u009f]/.test(trimmed)) {
    throw new ValidationError('name', 'Name contains unsupported characters.');
  }
}
