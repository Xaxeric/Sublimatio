import { useEffect, useMemo, useState } from "react";

import { Separator } from "@/components/ui/separator";
import { ENTITY_NAME } from "../data/payloads.js";
import { filterPayloads, sortPayloads } from "../utils/payload.js";
import AppHeader from "./AppHeader.jsx";
import FilterToolbar from "./FilterToolbar.jsx";
import InspectModal from "./InspectModal.jsx";
import PayloadList from "./PayloadList.jsx";
import PayloadStats from "./PayloadStats.jsx";
import Sidebar from "./Sidebar.jsx";
import SublimationLog from "./SublimationLog.jsx";

/**
 * Dashboard view. Receives the Payload array owned by App.jsx and composes the
 * entity components: header, stats, toolbar, list/cards, log and modal.
 */
export default function DashboardView({
  payloads,
  logs,
  onCopy,
  onDownload,
  onLogout,
}) {
  const [inspectId, setInspectId] = useState(null);
  const [filter, setFilter] = useState("all");
  const [sortBy, setSortBy] = useState("ttl-asc");
  const [query, setQuery] = useState("");
  // Search text is shown immediately in the input, but filtering waits 250 ms
  // after the last keystroke so each character does not re-filter and re-sort.
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth > 768;
    }
    return true;
  });

  const visiblePayloads = useMemo(
    () =>
      sortPayloads(
        filterPayloads(payloads, filter, debouncedQuery),
        sortBy,
      ),
    [payloads, filter, debouncedQuery, sortBy],
  );

  const inspected = payloads.find((payload) => payload.id === inspectId);

  return (
    <div className="relative min-h-screen">
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        onClose={() => setSidebarOpen(false)}
        onLogout={onLogout}
      />

      <main
        className={
          "relative z-10 flex min-h-screen flex-col gap-8 p-4 transition-[margin] duration-300 ease-in-out sm:p-8 " +
          (sidebarOpen ? "md:ml-60" : "ml-0")
        }
      >
        <AppHeader
          title="Buffer"
          subtitle="Temporary data sync buffer between devices. Every image and text payload contains an active countdown and will automatically sublimate (permanently delete from RAM) upon TTL expiry."
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          sidebarOpen={sidebarOpen}
        />

        <PayloadStats payloads={payloads} />

        <FilterToolbar
          filter={filter}
          sortBy={sortBy}
          query={query}
          onFilterChange={setFilter}
          onSortChange={setSortBy}
          onQueryChange={setQuery}
        />

        <section className="flex min-w-0 flex-1 flex-col space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 text-xs font-medium text-muted-foreground">
            <span className="min-w-0">{ENTITY_NAME} and Origin</span>
            <span className="min-w-0 sm:text-right">TTL Expiration and Actions</span>
          </div>

          <Separator />

          <PayloadList
            key={`${filter}|${sortBy}|${debouncedQuery}`}
            payloads={visiblePayloads}
            entityName={ENTITY_NAME}
            onCopy={onCopy}
            onDownload={onDownload}
            onInspect={setInspectId}
          />
        </section>

        <SublimationLog logs={logs} />
      </main>

      {inspected && (
        <InspectModal
          payload={inspected}
          onClose={() => setInspectId(null)}
          onCopy={onCopy}
        />
      )}
    </div>
  );
}
