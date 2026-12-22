import type { InputHTMLAttributes, ReactNode } from 'react';
import { IconSearch } from './Icons';

export interface FieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  helperText?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  required = false,
  helperText,
  error,
  children,
  className = ''
}: FieldProps) {
  return (
    <div className={`ui-field ${error ? 'ui-field--error' : ''} ${className}`.trim()}>
      <label htmlFor={htmlFor} className="ui-field-label">
        <span>{label}</span>
        {required && (
          <span className="ui-field-req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p className="ui-field-error" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="ui-field-helper">{helperText}</p>
      ) : null}
    </div>
  );
}

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  wrapperClassName?: string;
}

export function SearchInput({ wrapperClassName = '', className = '', ...props }: SearchInputProps) {
  return (
    <div className={`ui-search-wrap ${wrapperClassName}`.trim()}>
      <IconSearch size={15} className="ui-search-icon" />
      <input type="search" className={`ui-input ui-search-input ${className}`.trim()} {...props} />
    </div>
  );
}
