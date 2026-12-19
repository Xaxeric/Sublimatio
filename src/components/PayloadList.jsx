import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import EmptyState from "./EmptyState.jsx";
import PayloadCard from "./PayloadCard.jsx";

export const PAGE_SIZE = 5;
export const LOAD_MORE_STEP = 10;

/**
 * Renders the payload list with `.map()` and a unique `key` per item,
 * or the empty state when nothing matches.
 *
 * The list renders PAGE_SIZE items first; a Load more button reveals
 * LOAD_MORE_STEP more each click, so a large buffer does not mount every
 * card at once.
 *
 * @param {Array} payloads List of Payload entities (already filtered/sorted).
 * @param {string} entityName Entity label used by the empty state.
 */
export default function PayloadList({
  payloads,
  entityName,
  onSublimate,
  onCopy,
  onDownload,
  onInspect,
  onEdit,
}) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  if (payloads.length === 0) {
    return <EmptyState entityName={entityName} />;
  }

  const visible = payloads.slice(0, visibleCount);
  const remaining = payloads.length - visible.length;

  return (
    <ScrollArea className="max-h-[70vh] pr-2">
      <div className="pb-2">
        <div className="space-y-3">
          {visible.map((payload) => (
            <PayloadCard
              key={payload.id}
              payload={payload}
              onSublimate={onSublimate}
              onCopy={onCopy}
              onDownload={onDownload}
              onInspect={onInspect}
              onEdit={onEdit}
            />
          ))}
        </div>
        {remaining > 0 && (
          <div className="flex items-center justify-center pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVisibleCount((count) => count + LOAD_MORE_STEP)}
            >
              Load more ({remaining} remaining)
            </Button>
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
