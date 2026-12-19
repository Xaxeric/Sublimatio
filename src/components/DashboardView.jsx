import { useEffect, useMemo, useState } from "react";

import { Separator } from "@/components/ui/separator";
import { ENTITY_NAME } from "../data/payloads.js";
import { filterPayloads, sortPayloads } from "../utils/payload.js";
import AppHeader from "./AppHeader.jsx";
import FilterToolbar from "./FilterToolbar.jsx";
import InspectModal from "./InspectModal.jsx";
import PayloadForm from "./PayloadForm.jsx";
import PayloadList from "./PayloadList.jsx";
import PayloadStats from "./PayloadStats.jsx";
import Sidebar from "./Sidebar.jsx";
import SublimationLog from "./SublimationLog.jsx";
import EditPayloadModal from "./EditPayloadModal.jsx";

/**
 * Dashboard view. Receives the Payload array owned by App.jsx and composes the
 * entity components: header, stats, toolbar, list/cards, log and modals.
 */
export default function DashboardView({
  payloads,
  logs,
  onAddPayload,
  onUpdatePayload,
  onSublimate,
  onCopy,
  onDownload,
  onConsumePending,
  onLogout,
}) {
  const [showForm, setShowForm] = useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("modal") === "form";
    }
    return false;
  });
  const [inspectId, setInspectId] = useState(null);
  const [editingPayload, setEditingPayload] = useState(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("modal") === "edit") {
      return payloads[0] || null;
    }
    return null;
  });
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

  // Pick up payloads transmitted from the Client view (localStorage handoff).
  useEffect(() => {
    onConsumePending();
  }, [onConsumePending]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("modal") === "edit" &&
      !editingPayload &&
      payloads.length > 0
    ) {
      setEditingPayload(payloads[0]);
    }
  }, [payloads, editingPayload]);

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
        payloads={payloads}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        onClose={() => setSidebarOpen(false)}
        onLogout={onLogout}
      />

      <main
        className={
          "relative z-10 flex min-h-screen flex-col gap-6 p-6 sm:p-8 transition-all duration-300 ease-in-out " +
          (sidebarOpen ? "md:ml-[240px]" : "ml-0")
        }
      >
        <AppHeader
          title="Buffer"
          subtitle="Temporary data sync buffer between devices. Every file, link, and text payload contains an active circular countdown and will automatically sublimate (permanently delete from RAM) upon TTL expiry."
          actionLabel="Transmit Payload"
          onAction={() => setShowForm(true)}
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

        <section className="flex flex-1 flex-col space-y-3">
          <div className="flex items-center justify-between px-2 text-xs uppercase tracking-wider text-muted-foreground">
            <span>{ENTITY_NAME} Payload and Origin</span>
            <span>Circular TTL Expiration and Actions</span>
          </div>

          <Separator />

          <PayloadList
            key={`${filter}|${sortBy}|${debouncedQuery}`}
            payloads={visiblePayloads}
            entityName={ENTITY_NAME}
            onSublimate={onSublimate}
            onCopy={onCopy}
            onDownload={onDownload}
            onInspect={setInspectId}
            onEdit={setEditingPayload}
          />
        </section>

        <SublimationLog logs={logs} />
      </main>

      {showForm && (
        <PayloadForm
          onAddPayload={onAddPayload}
          onClose={() => setShowForm(false)}
        />
      )}

      {editingPayload && (
        <EditPayloadModal
          payload={editingPayload}
          onUpdatePayload={onUpdatePayload}
          onClose={() => setEditingPayload(null)}
        />
      )}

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
