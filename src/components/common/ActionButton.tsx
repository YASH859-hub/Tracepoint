import { ArrowRight } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'light' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  icon?: ReactNode;
  children: ReactNode;
}

/**
 * Signature TRACEPOINT button: a small square arrow icon block beside a rectangular label.
 */
export function ActionButton({
  variant = 'primary',
  size = 'md',
  icon,
  children,
  className = '',
  type = 'button',
  ...props
}: ActionButtonProps) {
  const heightCls = size === 'sm' ? 'h-8' : 'h-10';
  const iconBoxCls = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const labelPadCls = size === 'sm' ? 'px-3 text-[11px]' : 'px-4 text-xs';

  const variantClasses =
    variant === 'primary'
      ? {
          wrapper: 'text-[#08080A] disabled:opacity-40',
          iconBox: 'bg-[#FF4A0A] border border-[#FF4A0A] text-[#08080A]',
          label: 'bg-[#E9E9EC] border border-[#E9E9EC] text-[#08080A] group-hover:bg-white',
        }
      : variant === 'light'
      ? {
          wrapper: 'text-[#E9E9EC] disabled:opacity-40',
          iconBox: 'bg-[#FF4A0A] border border-[#FF4A0A] text-[#08080A]',
          label: 'bg-[#08080A] border border-[#08080A] text-[#E9E9EC] group-hover:bg-[#19191E]',
        }
      : variant === 'danger'
      ? {
          wrapper: 'text-[#FF1F3D] disabled:opacity-40',
          iconBox: 'bg-[#FF1F3D] border border-[#FF1F3D] text-[#08080A]',
          label: 'bg-[#111114] border border-[#FF1F3D]/60 text-[#FF1F3D] group-hover:bg-[#FF1F3D]/12',
        }
      : {
          wrapper: 'text-[#E9E9EC] disabled:opacity-40',
          iconBox: 'bg-[#17171C] border border-[#26262B] text-[#FF4A0A] group-hover:border-[#FF4A0A]/60',
          label: 'bg-[#111114] border border-[#26262B] text-[#E9E9EC] group-hover:border-[#383840] group-hover:text-white',
        };

  return (
    <button
      type={type}
      className={`group inline-flex ${heightCls} shrink-0 cursor-pointer items-center gap-[3px] whitespace-nowrap font-mono font-medium uppercase tracking-[0.04em] transition-transform active:translate-y-px disabled:cursor-not-allowed ${variantClasses.wrapper} ${className}`}
      {...props}
    >
      <span
        className={`flex ${iconBoxCls} shrink-0 items-center justify-center transition-colors ${variantClasses.iconBox}`}
        aria-hidden="true"
      >
        <span className="transition-transform duration-150 group-hover:translate-x-0.5">
          {icon ?? <ArrowRight className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
        </span>
      </span>
      <span
        className={`flex ${heightCls} items-center transition-colors ${labelPadCls} ${variantClasses.label}`}
      >
        {children}
      </span>
    </button>
  );
}
