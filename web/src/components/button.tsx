import Link from "next/link";
import { Icon, type IconName } from "./icon";

// Buttons from the design system (1 · Foundations): a pill with the label and an icon in a circle.
// Hover changes the colour (ink to brand, brand to deep brand, white to ink) so the pill clearly reacts.
const VARIANTS = {
  primary: { pill: "bg-ink text-white hover:bg-brand", circle: "bg-white text-ink" },
  brand: { pill: "bg-brand text-white hover:bg-brand-deep", circle: "bg-ink text-white" },
  secondary: {
    pill: "bg-surface text-ink ring-1 ring-line hover:bg-ink hover:text-white hover:ring-ink",
    circle: "bg-ink text-white group-hover:bg-white group-hover:text-ink",
  },
  // The white pill that stays white on hover, with a darker ring (the demo button in the landing hero).
  "secondary-white": {
    pill: "bg-surface text-ink ring-1 ring-line hover:ring-2 hover:ring-ink",
    circle: "bg-ink text-white",
  },
  // The white pill that turns blue on hover (the class cards on /index).
  "secondary-brand": {
    pill: "bg-surface text-ink ring-1 ring-line hover:bg-brand hover:text-white hover:ring-brand",
    circle: "bg-ink text-white group-hover:bg-white group-hover:text-ink",
  },
} as const;

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: keyof typeof VARIANTS;
  icon?: IconName;
};

export function Button({ href, children, variant = "primary", icon = "arrow-up-right" }: Props) {
  const v = VARIANTS[variant];
  // Links to other sites (the demo video) open in a new tab.
  const external = /^https?:\/\//.test(href);
  return (
    <Link
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={`group inline-flex h-12 items-center gap-3 rounded-full py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium transition-[background-color,color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${v.pill}`}
    >
      {children}
      <span className={`grid size-9 place-items-center rounded-full transition-colors duration-150 ${v.circle}`}>
        <Icon name={icon} className="size-[17px]" />
      </span>
    </Link>
  );
}
