import { NavLink, Link, useNavigate } from "react-router-dom";
import { ChevronsLeft, LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const navItems = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
      />
    ),
    iconClass: "text-foreground",
  },
  {
    to: "/connect",
    label: "Connect Mobile",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
      />
    ),
    iconClass: "text-muted-foreground",
  },
  {
    to: "/devices",
    label: "Devices",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
      />
    ),
    iconClass: "text-muted-foreground",
  },
];

/**
 * Fixed or collapsible navigation sidebar with toggle panel controls.
 */
export default function Sidebar({
  isOpen = true,
  onToggle,
  onClose,
  onLogout,
}) {
  const navigate = useNavigate();

  const handleLogout = () => {
    onLogout?.();
    navigate("/", { replace: true });
  };

  return (
    <>
      {/* Mobile backdrop overlay to close sidebar when clicked */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 transition-opacity md:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={
          "fixed top-0 left-0 z-40 flex h-screen w-60 flex-col justify-between border-r border-border bg-card pt-6 pb-4 transition-transform duration-300 ease-in-out " +
          (isOpen ? "translate-x-0" : "-translate-x-full")
        }
      >
        <div className="flex flex-col overflow-y-auto no-scrollbar">
          {/* Header branding & panel collapse toggle */}
          <div className="flex items-start justify-between px-4 pt-1 pb-4">
            <div>
              <Link
                to="/dashboard"
                className="flex items-center gap-2 p-0 text-foreground"
              >
                <span className="h-3 w-3 rounded-sm bg-foreground" />
                <span className="text-base font-semibold tracking-tight">
                  SUBLIMATIO
                </span>
              </Link>
              <span className="mt-1 block text-xs text-muted-foreground">
                Ephemeral Mesh v1.0
              </span>
            </div>

            {/* Toggle dashboard sidebar panel button */}
            {onToggle && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onToggle}
                title="Collapse sidebar panel"
                className="border border-border"
              >
                <ChevronsLeft className="size-4" />
              </Button>
            )}
          </div>
          <Separator />

          {/* Navigation Links */}
          <nav className="mt-4 space-y-1">
            <span className="block px-4 pb-1 text-xs font-medium text-muted-foreground">
              Menu Navigation
            </span>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  "flex items-center gap-3 px-4 py-2 text-sm transition-colors " +
                  (isActive
                    ? "border-r-2 border-foreground bg-accent font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                {({ isActive }) => (
                  <>
                    <svg
                      className={
                        "size-4 " +
                        (isActive ? "text-foreground" : item.iconClass)
                      }
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      {item.icon}
                    </svg>
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Footer actions: Logout */}
        <div className="px-4 pt-3">
          <Separator className="mb-3" />
          <Button
            variant="ghost"
            asChild
            className="w-full justify-start gap-3 px-2 text-destructive hover:text-destructive/70"
          >
            <Link to="/" onClick={handleLogout}>
              <LogOut className="size-4" />
              Logout Node
            </Link>
          </Button>
        </div>
      </aside>
    </>
  );
}
