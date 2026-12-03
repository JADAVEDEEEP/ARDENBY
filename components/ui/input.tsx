import * as React from 'react';

import { cn } from '@/lib/utils';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

// 48px tall, 8px radius, 1px grey border (3.5:1 against white, so the field edge is visible),
// red focus ring, red border + ring when aria-invalid.
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-12 w-full rounded-md border border-[var(--grey-400)] bg-background px-4 py-2 text-base text-[var(--black)] ring-offset-background transition-[border-color,box-shadow] duration-200 file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-foreground placeholder:text-[var(--grey-400)] focus-visible:border-[var(--red)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 aria-[invalid=true]:border-[var(--red)] aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-ring disabled:cursor-not-allowed disabled:bg-[var(--grey-50)] disabled:opacity-60',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
