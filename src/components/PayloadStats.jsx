import { Card } from "@/components/ui/card";
import { countByType } from "../utils/payload.js";

const STAT_ITEMS = [
  { key: "total", label: "Total Payload", accent: "text-foreground" },
  { key: "file", label: "File", accent: "text-muted-foreground" },
  { key: "link", label: "Link", accent: "text-muted-foreground" },
  { key: "text", label: "Snippet", accent: "text-muted-foreground" },
  { key: "expiring", label: "Expiring < 60s", accent: "text-destructive" },
];

/**
 * Summary card: counts the payloads currently held in the buffer.
 *
 * @param {Array} payloads List of Payload entities.
 */
export default function PayloadStats({ payloads }) {
  const counts = countByType(payloads);

  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {STAT_ITEMS.map((item) => (
        <Card
          key={item.key}
          className="gap-1 px-4 py-3"
        >
          <span className="block text-xs font-medium text-muted-foreground">
            {item.label}
          </span>
          <span
            className={
              "block text-2xl font-semibold tabular-nums tracking-tight " + item.accent
            }
          >
            {counts[item.key]}
          </span>
        </Card>
      ))}
    </section>
  );
}
