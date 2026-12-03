import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

// One button: 48px tall, 8px radius, 600 weight, 200ms transitions, visible keyboard focus.
// Red is reserved for the primary action; everything else is black / white / grey.
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[15px] font-semibold ring-offset-background transition-[background-color,color,border-color,box-shadow,transform,filter] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:translate-y-0',
  {
    variants: {
      variant: {
        default: 'bg-[var(--red)] text-white hover:brightness-90',
        destructive: 'bg-destructive text-destructive-foreground hover:brightness-90',
        outline:
          'border border-[var(--black)] bg-background text-[var(--black)] hover:bg-[var(--black)] hover:text-white',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-[var(--grey-200)]',
        ghost: 'text-[var(--black)] hover:bg-accent',
        link: 'text-[var(--black)] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-12 px-6',
        sm: 'h-10 px-4',
        lg: 'h-12 px-8',
        icon: 'h-12 w-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
