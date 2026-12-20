import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

function formatTime(value) {
  if (!value) return "-";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

/**
 * Devices page: lists every phone that paired over Socket.IO, with role, IP,
 * payload count, connected time and live online state.
 */
export default function DevicesPage({ devices = [], onRefresh, onLogout }) {
  return (
    <div className="relative min-h-screen p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Devices
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Phones paired to this desktop over the local network.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <Link to="/dashboard">Dashboard</Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onRefresh}
              className="gap-1.5"
            >
              <RefreshCw className="size-3.5" />
              Refresh
            </Button>
            <Button variant="outline" onClick={onLogout}>
              Logout
            </Button>
          </div>
        </div>

        {devices.length === 0 ? (
          <Card className="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              No devices paired yet
            </h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Open Connect Mobile on the desktop and scan the QR code with a
              phone on the same Wi-Fi network.
            </p>
            <Button asChild>
              <Link to="/connect">Connect Mobile</Link>
            </Button>
          </Card>
        ) : (
          <Card className="gap-0 p-0">
            <div className="grid grid-cols-5 gap-2 border-b border-border px-4 py-2 text-xs font-medium text-muted-foreground">
              <span className="col-span-2">Device</span>
              <span>Role / IP</span>
              <span>Payloads</span>
              <span>Connected</span>
            </div>
            <ScrollArea className="max-h-[70vh]">
              <div className="divide-y divide-border/60">
                {devices.map((device) => (
                  <div
                    key={device.id || device.sessionCode}
                    className="grid grid-cols-5 items-center gap-2 px-4 py-3 text-xs"
                  >
                    <div className="col-span-2 min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {device.name}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {device.sessionCode}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-foreground">{device.role}</p>
                      <p className="truncate font-mono text-muted-foreground">
                        {device.ip}
                      </p>
                    </div>
                    <div>
                      <Badge variant="secondary" className="text-xs">
                        {device.payloadCount} data
                      </Badge>
                    </div>
                    <div className="flex min-w-0 flex-col gap-1">
                      <Badge
                        variant="outline"
                        className={
                          "w-fit text-xs " +
                          (device.online
                            ? "text-foreground"
                            : "text-muted-foreground")
                        }
                      >
                        <span
                          className={
                            "size-1.5 rounded-full " +
                            (device.online
                              ? "bg-foreground"
                              : "bg-muted-foreground")
                          }
                        />
                        {device.online ? "Online" : "Offline"}
                      </Badge>
                      <span className="truncate text-muted-foreground">
                        {formatTime(device.connectedAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </Card>
        )}

        <Separator />
      </div>
    </div>
  );
}
