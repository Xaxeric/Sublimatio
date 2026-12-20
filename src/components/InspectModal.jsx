import { useState } from "react";
import { Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import Modal from "./Modal.jsx";
import { formatTTL } from "../utils/payload.js";

/**
 * Detail modal for a single Payload entity.
 *
 * @param {object} payload Payload being inspected.
 * @param {Function} onClose
 * @param {Function} onCopy (text, title, message)
 */
export default function InspectModal({ payload, onClose, onCopy }) {
  const [copied, setCopied] = useState(false);

  const isImage = payload.type === "image";
  const content = isImage
    ? payload.content || "(no image data)"
    : payload.content || "(empty)";

  const handleCopy = () => {
    onCopy(content, "Payload Copied", "Payload copied to clipboard");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      onClose={onClose}
      maxWidth="sm:max-w-xl"
      description="Inspect payload attributes and content"
      title={
        <>
          <span className="h-2.5 w-2.5 bg-foreground" />
          <span className="max-w-md truncate text-lg">{payload.name}</span>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="rounded-md border border-border bg-muted p-2.5">
          <span className="block text-xs font-medium text-muted-foreground">
            Type
          </span>
          <span className="font-medium text-foreground">
            {payload.type.toUpperCase()}
          </span>
        </div>
        <div className="rounded-md border border-border bg-muted p-2.5">
          <span className="block text-xs font-medium text-muted-foreground">
            Origin Device
          </span>
          <span className="truncate text-foreground">{payload.device}</span>
        </div>
        <div className="rounded-md border border-border bg-muted p-2.5">
          <span className="block text-xs font-medium text-muted-foreground">
            Expiration TTL
          </span>
          <span className="text-foreground">
            {formatTTL(payload.remainingTTL)} (Total:{" "}
            {formatTTL(payload.totalTTL)})
          </span>
        </div>
      </div>

      {isImage && payload.mime && (
        <div>
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            MIME Type
          </span>
          <p className="rounded-md border border-border bg-muted p-2.5 text-xs text-foreground">
            {payload.mime}
          </p>
        </div>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="block text-xs font-medium text-muted-foreground">
            Payload Content
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleCopy}
            className="gap-1.5"
            title="Copy payload content to clipboard"
          >
            <Copy className="size-3.5" />
            {copied ? "Copied!" : "Copy"}
          </Button>
        </div>
        {isImage && payload.content?.startsWith("data:image") ? (
          <img
            src={payload.content}
            alt={payload.name}
            className="max-h-56 rounded-md border border-border object-contain"
          />
        ) : (
          <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap break-all rounded-md border border-border bg-muted p-3 text-xs text-foreground sm:text-sm">
            {content}
          </pre>
        )}
      </div>

      <Separator />
      <div className="flex items-center justify-end">
        <Button type="button" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
