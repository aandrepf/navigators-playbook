import { cn } from '../../../lib/utils'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Marks the field as invalid and applies error styles. */
  error?: boolean
}

export function Textarea({ error, className, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      data-state={props.disabled ? 'disabled' : error ? 'error' : undefined}
      aria-invalid={error || undefined}
      className={cn('ui-textarea', className)}
      {...props}
    />
  )
}
