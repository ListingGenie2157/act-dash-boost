import { cva } from "class-variance-authority"

// "The climb": pill buttons. Orange fill with navy text is the main action;
// a navy outline is the alternative; ghost is for low-weight actions.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-bold ring-offset-background transition-[background-color,box-shadow,transform,color] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.97] motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        default: "bg-trail text-navy shadow-[0_8px_20px_-8px_rgba(255,107,26,.6)] hover:bg-[#FF7D36]",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "bg-card text-navy shadow-[inset_0_0_0_1.5px_hsl(var(--contour))] hover:shadow-[inset_0_0_0_2px_hsl(var(--navy))]",
        secondary: "bg-sky-2 text-navy hover:bg-sky-3",
        success: "bg-success text-success-foreground hover:bg-success/90",
        warning: "bg-warning text-warning-foreground hover:bg-warning/90",
        ghost: "text-navy hover:bg-sky-2",
        link: "rounded-md text-primary underline decoration-contour underline-offset-4 hover:decoration-current",
        hero: "bg-trail text-navy shadow-[0_8px_20px_-8px_rgba(255,107,26,.6)] hover:bg-[#FF7D36]",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 px-4",
        lg: "h-12 px-7 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
