import { useId, type ComponentProps, type ReactNode } from "react";

type FieldProps = {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  /** Recibe el id para enlazar label ↔ control. */
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
};

/** Envoltura de campo: etiqueta, ayuda y error. Para controles a la medida. */
export function Field({ label, hint, error, className = "", children }: FieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="field-label">
          {label}
        </label>
      ) : null}
      {children({ id, describedBy: hint || error ? msgId : undefined, invalid: !!error })}
      {error ? (
        <p id={msgId} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<ComponentProps<"input">, "className"> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  inputClassName?: string;
};

/** Campo de texto con etiqueta. `<TextField label="Nombre" value={v} onChange={e => …} />` */
export function TextField({ label, hint, error, className, inputClassName = "", ...rest }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={`input ${inputClassName}`}
          {...rest}
        />
      )}
    </Field>
  );
}

type AreaProps = Omit<ComponentProps<"textarea">, "className"> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
};

export function TextArea({ label, hint, error, className, ...rest }: AreaProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <textarea id={id} aria-describedby={describedBy} aria-invalid={invalid || undefined} className="input" {...rest} />
      )}
    </Field>
  );
}
