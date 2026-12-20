import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { AlertTriangle, RefreshCw } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  createPairingSessionApi,
  fetchPairingInfoApi,
} from "../api/payloads.js";

/** Format remaining milliseconds as mm:ss for the pairing countdown. */
function formatCountdown(ms) {
  if (ms <= 0) return "00:00";
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Connect view: creates a real pairing session on the backend and shows a QR
 * code the phone scans. The dashboard's Socket.IO gateway feeds `devices`.
 */
export default function ConnectView({ devices = [] }) {
  const [session, setSession] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState("");
  const [copied, setCopied] = useState(false);

  const createSession = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [created, network] = await Promise.all([
        createPairingSessionApi(),
        fetchPairingInfoApi(),
      ]);
      setSession(created);
      setInfo(network);
      setNow(Date.now());
    } catch (err) {
      setError(err?.message || "Gagal membuat sesi pairing.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    createSession();
  }, [createSession]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const pairUrl = useMemo(() => {
    if (!session || !info) return "";
    return `http://${info.lanIp}:${info.frontendPort}/client?pair=${session.code}`;
  }, [session, info]);

  useEffect(() => {
    if (!pairUrl) return undefined;
    let active = true;
    setQrDataUrl("");
    setQrError("");
    // Dark modules on a white field preserve the scanner's quiet zone and the
    // reflectance pattern it expects.
    QRCode.toDataURL(pairUrl, {
      width: 240,
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        if (active) setQrError(err.message || "QR generation failed");
      });
    return () => {
      active = false;
    };
  }, [pairUrl]);

  const remainingMs = session
    ? new Date(session.expiresAt).getTime() - now
    : 0;
  const expired = Boolean(session) && remainingMs <= 0;

  const connected = devices.filter((device) => device.online);
  const latestDevice = connected[0] || devices[0] || null;

  const handleCopyUrl = () => {
    if (!pairUrl || !navigator.clipboard) return;
    navigator.clipboard.writeText(pairUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4 sm:p-6">
      <Card className="relative z-10 flex w-full max-w-md flex-col items-center gap-4 p-6">
        <header className="space-y-1 text-center">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Scan this QR with your phone
          </h2>
          <p className="text-sm text-muted-foreground">
            Pair a phone on the same Wi-Fi network to send photos and text.
          </p>
        </header>

        {error && (
          <Alert variant="destructive" className="w-full text-xs">
            <AlertTriangle className="size-4 shrink-0" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="rounded-lg border border-border bg-background p-3">
          {qrError ? (
            <div className="flex size-60 items-center justify-center px-4 text-center text-xs leading-snug text-destructive">
              QR gagal dibuat. Gunakan URL manual di bawah.
            </div>
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Pairing QR code"
              className="size-60 rounded-md object-contain"
            />
          ) : (
            <Skeleton aria-hidden="true" className="size-60 bg-muted" />
          )}
        </div>

        <div className="w-full space-y-3 rounded-lg border border-border bg-card p-3 text-xs">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-medium text-muted-foreground">
              Pairing Code
            </span>
            {session && (
              <Badge variant="outline" className="font-mono text-sm">
                {session.code}
              </Badge>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Expires in
            </span>
            <span
              className={
                "font-mono text-xs " +
                (expired ? "text-destructive" : "text-foreground")
              }
            >
              {expired ? "Expired" : formatCountdown(remainingMs)}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between pb-1">
              <span className="text-xs font-medium text-muted-foreground">
                LAN URL
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleCopyUrl}
                disabled={!pairUrl}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                {copied ? "Copied" : "Copy URL"}
              </Button>
            </div>
            <div className="truncate rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground">
              {pairUrl || (loading ? "Membuat sesi..." : "-")}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Connected
            </span>
            <span className="truncate text-xs text-foreground">
              {latestDevice
                ? `Connected: ${latestDevice.name}`
                : "No device paired yet"}
            </span>
          </div>
        </div>

        <p className="w-full text-xs leading-relaxed text-muted-foreground">
          The phone must be on the same Wi-Fi network and the host firewall must
          allow port {info?.frontendPort ?? 5173} and port 3000. If the LAN
          address is unreachable, check that both devices share a subnet.
        </p>

        <div className="flex w-full items-center justify-between gap-2 pt-1">
          <Button variant="outline" asChild>
            <Link to="/dashboard">Return to Dashboard</Link>
          </Button>
          <Button
            variant="secondary"
            onClick={createSession}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className="size-3.5" />
            New Code
          </Button>
        </div>
      </Card>
    </div>
  );
}
