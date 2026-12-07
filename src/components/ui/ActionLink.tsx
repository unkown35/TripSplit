import type { AnchorHTMLAttributes } from 'react'
import type { LinkProps } from 'react-router'
import { Link } from 'react-router'

type ActionAppearance = { variant?: 'primary' | 'secondary' }

function actionClasses(variant: ActionAppearance['variant'], className?: string) {
  return ['action-link', `action-link--${variant ?? 'primary'}`, className].filter(Boolean).join(' ')
}

export function ActionLink({ variant, className, ...props }: LinkProps & ActionAppearance) {
  return <Link className={actionClasses(variant, className)} {...props} />
}

export function ActionAnchor({
  variant,
  className,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & ActionAppearance) {
  return <a className={actionClasses(variant, className)} {...props} />
}
