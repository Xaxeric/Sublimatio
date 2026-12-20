import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  createPayloadApi,
  exchangePairingTokenApi,
} from "../api/payloads.js";
import { connectSocket } from "../api/socket.js";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "../utils/payload.js";

const ALLOWED_MIME_LABEL = "image/png, image/jpeg, image/webp, image/gif";

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

/**
 * Mobile client: exchanges the ?pair= code for a mobile token, joins the
 * pairing gateway, and sends image/text payloads over Socket.IO with a REST
 * POST /payloads fallback.
 */
export default function ClientView({ token, scope, login, pushToast }) {
  const [searchParams] = useSearchParams();
  const pairCode = (searchParams.get("pair") || "").trim().toUpperCase();

  const [code, setCode] = useState(pairCode);
  const [exchanging, setExchanging] = useState(false);
  const [connected, setConnected] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("text");
  const [text, setText] = useState("");
  const [imageData, setImageData] = useState("");
  const [imageInfo, setImageInfo] = useState(null);
  const [ttl, setTtl] = useState(300);

  const fileRef = useRef(null);
  const socketRef = useRef(null);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const exchangeCode = useCallback(
    async (rawCode) => {
      const candidate = String(rawCode || "").trim().toUpperCase();
      if (!candidate) {
        setError("Masukkan kode pairing.");
        return;
      }
      setExchanging(true);
      setError("");
      try {
        const result = await exchangePairingTokenApi(candidate);
        login({
          accessToken: result.accessToken,
          scope: result.scope || "mobile",
          user: null,
        });
        setDeviceName(result.device?.name || "Mobile Device");
      } catch (err) {
        setError(err?.message || "Kode pairing tidak valid atau kedaluwarsa.");
      } finally {
        setExchanging(false);
      }
    },
    [login],
  );

  // A ?pair= link without a mobile session exchanges the code automatically.
  useEffect(() => {
    if (!pairCode) return;
    if (token && scope === "mobile") return;
    exchangeCode(pairCode);
  }, [pairCode, token, scope, exchangeCode]);

  // Join the gateway once a mobile token exists.
  useEffect(() => {
    if (!token || scope !== "mobile") return undefined;
    const socket = connectSocket(token);
    socketRef.current = socket;
    const join = () => {
      socket.emit("phone:join", { code: code || pairCode });
    };
    socket.on("connect", join);
    socket.on("phone:joined", (message) => {
      setConnected(true);
      if (message?.device?.name) setDeviceName(message.device.name);
      setError("");
    });
    socket.on("phone:error", (message) => {
      setSendError(message?.message || "Gateway menolak permintaan.");
    });
    socket.on("phone:sent", (message) => {
      setSending(false);
      setSendError("");
      pushToast(
        `Payload "${message?.payload?.name || name}" terkirim ke dashboard.`,
        "success",
        "Payload Sent",
      );
    });
    socket.on("connect_error", () => {
      setConnected(false);
    });
    socket.on("disconnect", () => {
      setConnected(false);
    });
    return () => {
      socketRef.current = null;
      socket.disconnect();
    };
    // join payload uses code; reconnect re-emits with the latest closure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, scope, code, pairCode, pushToast]);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    setSendError("");
    if (!file) {
      setImageData("");
      setImageInfo(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSendError(`Ukuran file maksimal 10 MB.`);
      event.target.value = "";
      return;
    }
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setSendError(`Tipe file tidak didukung. Hanya ${ALLOWED_MIME_LABEL}.`);
      event.target.value = "";
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setImageData(dataUrl);
      setImageInfo({
        name: file.name,
        mime: file.type,
        size: `${(file.size / 1024).toFixed(1)} KB`,
      });
    } catch (err) {
      setSendError(err.message);
    }
  };

  const buildPayload = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setSendError("Nama payload wajib diisi.");
      return null;
    }
    if (type === "image") {
      if (!imageData) {
        setSendError("Pilih file gambar terlebih dahulu.");
        return null;
      }
      return {
        name: trimmedName,
        type: "image",
        content: imageData,
        size: imageInfo?.size,
        mime: imageInfo?.mime || "image/png",
        totalTTL: Number(ttl) || 300,
      };
    }
    if (!text.trim()) {
      setSendError("Konten teks tidak boleh kosong.");
      return null;
    }
    return {
      name: trimmedName,
      type: "text",
      content: text.trim(),
      mime: "text/plain",
      totalTTL: Number(ttl) || 300,
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSendError("");
    const payload = buildPayload();
    if (!payload) return;
    setSending(true);

    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit("phone:send", payload);
      // The phone:sent / phone:error handlers clear sending.
      setTimeout(() => setSending(false), 8000);
      return;
    }

    // Socket unavailable: fall back to the REST endpoint with the mobile token.
    try {
      await createPayloadApi({
        ...payload,
        device: `Mobile (${deviceName || "Client"})`,
        remainingTTL: payload.totalTTL,
      });
      pushToast(
        `Payload "${payload.name}" terkirim ke buffer.`,
        "success",
        "Payload Sent",
      );
      setName("");
      setText("");
      setImageData("");
      setImageInfo(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setSendError(err?.message || "Gagal mengirim payload.");
    } finally {
      setSending(false);
    }
  };

  const signedIn = Boolean(token && scope === "mobile");

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <Card className="relative z-10 w-full max-w-lg gap-0 p-6">
        <div className="pb-3">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Send to Sublimatio
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {signedIn
              ? connected
                ? `Connected: ${deviceName || "Mobile Device"}`
                : "Menghubungkan ke gateway..."
              : "Masukkan kode pairing dari dashboard desktop."}
          </p>
        </div>
        <Separator />

        {(error || sendError) && (
          <Alert variant="destructive" className="mt-4 text-xs">
            <AlertTriangle className="size-4 shrink-0" />
            <AlertDescription>{error || sendError}</AlertDescription>
          </Alert>
        )}

        {!signedIn ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              exchangeCode(code);
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <Label
                htmlFor="pair-code"
                className="mb-2 block text-xs font-medium text-muted-foreground"
              >
                Pairing Code
              </Label>
              <Input
                id="pair-code"
                type="text"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="AB12CD"
                maxLength={6}
                autoCapitalize="characters"
                className="font-mono tracking-widest"
              />
            </div>
            <Button type="submit" disabled={exchanging} className="w-full">
              {exchanging ? "Memeriksa kode..." : "Connect"}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <Label
                htmlFor="client-type"
                className="mb-2 block text-xs font-medium text-muted-foreground"
              >
                Payload Type
              </Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={type === "text" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setType("text");
                    setSendError("");
                  }}
                >
                  Text
                </Button>
                <Button
                  type="button"
                  variant={type === "image" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setType("image");
                    setSendError("");
                  }}
                >
                  Image
                </Button>
              </div>
            </div>

            <div>
              <Label
                htmlFor="client-name"
                className="mb-2 block text-xs font-medium text-muted-foreground"
              >
                Name
              </Label>
              <Input
                id="client-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Board Photo"
              />
            </div>

            {type === "image" ? (
              <div>
                <Label
                  htmlFor="fileupload_id"
                  className="mb-2 block text-xs font-medium text-muted-foreground"
                >
                  Image File
                </Label>
                <Input
                  id="fileupload_id"
                  type="file"
                  ref={fileRef}
                  accept={ALLOWED_MIME_LABEL}
                  onChange={handleFile}
                  className="h-auto px-3 py-1.5 text-xs text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-2.5 file:py-1 file:text-xs file:text-foreground"
                />
                {imageData && (
                  <img
                    src={imageData}
                    alt="Selected image preview"
                    className="mt-2 max-h-40 rounded-md border border-border object-contain"
                  />
                )}
              </div>
            ) : (
              <div>
                <Label
                  htmlFor="textform_id"
                  className="mb-2 block text-xs font-medium text-muted-foreground"
                >
                  Text Content
                </Label>
                <Textarea
                  id="textform_id"
                  rows="4"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Type or paste payload here..."
                  className="px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <Label
                htmlFor="client-ttl"
                className="mb-2 block text-xs font-medium text-muted-foreground"
              >
                TTL (seconds)
              </Label>
              <Input
                id="client-ttl"
                type="number"
                min="15"
                max="86400"
                value={ttl}
                onChange={(event) => setTtl(Number(event.target.value))}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={sending}>
                {sending ? "Sending..." : "Send to Buffer"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
