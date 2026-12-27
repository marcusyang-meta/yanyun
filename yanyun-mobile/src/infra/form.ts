// Form state engine skeleton (mobile rewrite Phase 0).
//
// The mechanism is native -- values, dirty/touched tracking, submit
// state -- while everything user-visible is server-composed: field
// set, initial values, options, placeholders, validation copy, and
// the submit AsyncController all arrive from the tree. Format rules
// (required/length/range/pattern) are declared by the server as
// rule objects and executed here; business rules (slug taken,
// same-week duplicate) stay server-side and return through the
// controller's confirm/failure path -- the client never copies a
// business judgment.
//
// Tree refetches must not clobber in-progress input: while a form is
// open its ComponentQuery is frozen (setComponentQueryFrozen), and
// applyServerFields merges new options/copy without overwriting
// values the user has touched.
import { AsyncController } from './AsyncController';
import { setComponentQueryFrozen } from './ComponentQuery';

export type FormValue = string | number | boolean | null;

export interface FormFieldRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  // Server-composed copy per rule kind; missing copy means the rule
  // still blocks submit but shows no message (never invent copy).
  messages?: Partial<Record<'required' | 'minLength' | 'maxLength' | 'min' | 'max' | 'pattern', string>>;
}

export interface FormField {
  key: string;
  initialValue: FormValue;
  rule?: FormFieldRule;
}

export interface FormDefinition<Args, Result> {
  fields: readonly FormField[];
  // Submit controller; genAction receives the collected values.
  submit: AsyncController<Args, Result>;
  collectArgs: (values: Record<string, FormValue>) => Args;
  // ComponentQuery key to freeze while the form is open.
  freezeComponentKey?: string;
}

export class FormEngine<Args, Result> {
  private readonly definition: FormDefinition<Args, Result>;
  private fields: FormField[];
  private values: Record<string, FormValue> = {};
  private touched = new Set<string>();
  private errors: Record<string, string | null> = {};
  private submitting = false;

  constructor(definition: FormDefinition<Args, Result>) {
    this.definition = definition;
    this.fields = [...definition.fields];
    for (const field of this.fields) this.values[field.key] = field.initialValue;
    if (definition.freezeComponentKey) {
      setComponentQueryFrozen(definition.freezeComponentKey, true);
    }
  }

  // Release the refetch freeze when the form closes.
  dispose(): void {
    if (this.definition.freezeComponentKey) {
      setComponentQueryFrozen(this.definition.freezeComponentKey, false);
    }
  }

  value(key: string): FormValue {
    return this.values[key] ?? null;
  }

  allValues(): Record<string, FormValue> {
    return { ...this.values };
  }

  setValue(key: string, value: FormValue): void {
    this.values[key] = value;
    this.touched.add(key);
    this.errors[key] = this.validateField(key);
  }

  isDirty(key?: string): boolean {
    if (key) return this.touched.has(key);
    return this.touched.size > 0;
  }

  error(key: string): string | null {
    return this.errors[key] ?? null;
  }

  isSubmitting(): boolean {
    return this.submitting;
  }

  // Merge a refreshed server field set: rules/copy update, touched
  // values survive, untouched values take the new initial value.
  applyServerFields(fields: readonly FormField[]): void {
    this.fields = [...fields];
    for (const field of fields) {
      if (!this.touched.has(field.key)) this.values[field.key] = field.initialValue;
    }
  }

  private validateField(key: string): string | null {
    const field = this.fields.find((f) => f.key === key);
    const rule = field?.rule;
    if (!rule) return null;
    const value = this.values[key];
    const messages = rule.messages ?? {};
    const empty = value === null || value === '' || value === undefined;
    if (rule.required && empty) return messages.required ?? '';
    if (empty) return null;
    if (typeof value === 'string') {
      if (rule.minLength != null && value.length < rule.minLength) return messages.minLength ?? '';
      if (rule.maxLength != null && value.length > rule.maxLength) return messages.maxLength ?? '';
      if (rule.pattern && !new RegExp(rule.pattern).test(value)) return messages.pattern ?? '';
    }
    if (typeof value === 'number') {
      if (rule.min != null && value < rule.min) return messages.min ?? '';
      if (rule.max != null && value > rule.max) return messages.max ?? '';
    }
    return null;
  }

  validate(): boolean {
    let valid = true;
    for (const field of this.fields) {
      const error = this.validateField(field.key);
      this.errors[field.key] = error;
      if (error !== null) valid = false;
    }
    return valid;
  }

  // Validate, then run the submit controller with collected args.
  // Resolves undefined when validation blocks or the confirm is
  // cancelled; controller failures propagate after onFailure.
  async submit(): Promise<Result | undefined> {
    if (!this.validate()) return undefined;
    this.submitting = true;
    try {
      return await this.definition.submit
        .setArgs(this.definition.collectArgs(this.allValues()))
        .genAction();
    } finally {
      this.submitting = false;
    }
  }
}
