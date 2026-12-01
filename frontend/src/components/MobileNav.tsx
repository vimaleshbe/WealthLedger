import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  Landmark,
  LayoutDashboard,
  Wallet,
} from "lucide-react";
import { cn } from "../lib/utils";

const items = [
  { to: "/", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/assets", label: "Assets", icon: Wallet },
  { to: "/cash", label: "Cash", icon: Banknote },
  { to: "/fd", label: "FD", icon: Building2 },
  { to: "/retirement", label: "Retire", icon: Landmark },
  { to: "/transactions", label: "Activity", icon: ArrowLeftRight },
];

export default function MobileNav() {
  const { pathname } = useLocation();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-background/95 backdrop-blur-xl lg:hidden"
      aria-label="Primary"
    >
      <div className="mx-auto grid max-w-lg grid-cols-6 px-1 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ to, label, icon: Icon, end }) => {
          const active = end ? pathname === to : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-[10px] font-medium transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 transition-transform",
                  active && "scale-110",
                )}
              />
              <span className="w-full truncate text-center">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
