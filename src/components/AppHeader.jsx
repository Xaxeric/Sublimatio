import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Application header: entity title, description and an optional primary action.
 * Also supports toggling the dashboard sidebar panel.
 *
 * @param {string} title     Entity-facing heading (e.g. "Buffer").
 * @param {string} subtitle  Short explanation of the view.
 * @param {string} [actionLabel] Label of the primary action button.
 * @param {Function} [onAction] Callback fired when the primary action is clicked.
 * @param {Function} [onToggleSidebar] Callback fired to toggle the sidebar panel.
 * @param {boolean} sidebarOpen Current state of the sidebar panel.
 */
export default function AppHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  onToggleSidebar,
  sidebarOpen = true,
}) {
  const toggleLabel = sidebarOpen
    ? "Collapse sidebar panel"
    : "Expand sidebar panel";

  return (
    <div className="flex flex-col justify-between gap-6 border-b border-border pb-6 md:flex-row md:items-end">
      <div className="flex min-w-0 items-start gap-3">
        {onToggleSidebar && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={onToggleSidebar}
                  aria-label="Toggle sidebar panel"
                  className="mt-0.5 shrink-0"
                >
                  <svg
                    className="size-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d={
                        sidebarOpen
                          ? "M4 6h16M4 12h10M4 18h16"
                          : "M4 6h16M4 12h16M4 18h16"
                      }
                    />
                  </svg>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{toggleLabel}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        </div>
      </div>

      {onAction && actionLabel && (
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" onClick={onAction}>
            <Plus className="size-4" />
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
