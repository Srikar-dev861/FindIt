"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  EyeOff,
  Lock,
  Plus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  CAMPUS_LOCATIONS,
  ExtractedAttributes,
  ITEM_CATEGORIES,
  PublicMatch,
} from "@/lib/types";
import { useToast } from "@/components/ToastProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { ItemImage } from "@/components/ItemImage";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

async function prepareImageForAi(file: File): Promise<{ imageBase64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file);
  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not prepare the photo for extraction.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const optimizedBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("Could not prepare the photo for extraction.")),
      "image/jpeg",
      0.82
    );
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the photo for extraction."));
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Could not read the photo for extraction."));
    reader.readAsDataURL(optimizedBlob);
  });
  return { imageBase64: dataUrl.slice(dataUrl.indexOf(",") + 1), mimeType: optimizedBlob.type };
}

export default function ReportFoundPage() {
  const { notify } = useToast();
  const today = new Date().toISOString().slice(0, 10);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extraction, setExtraction] = useState<ExtractedAttributes | null>(null);

  const [reporterName, setReporterName] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Wallets");
  const [brand, setBrand] = useState("");
  const [color, setColor] = useState("");
  const [secondaryColor, setSecondaryColor] = useState("");
  const [identifyingFeatures, setIdentifyingFeatures] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(today);
  const [eventTime, setEventTime] = useState("16:15");
  const [location, setLocation] = useState<string>(CAMPUS_LOCATIONS[0]);

  const [privateDetails, setPrivateDetails] = useState<string[]>(["", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedItemId, setSubmittedItemId] = useState<string | null>(null);
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  async function runExtraction(
    targetImageUrl: string | null,
    note: string,
    sourceImageBase64 = imageBase64,
    sourceMimeType = imageMimeType
  ) {
    if (!targetImageUrl && !sourceImageBase64 && !note.trim()) return;
    setExtracting(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: sourceImageBase64 ?? undefined,
          mimeType: sourceMimeType ?? undefined,
          imageUrl: sourceImageBase64 ? undefined : targetImageUrl ?? undefined,
          description: note || undefined,
        }),
      });
      const data: ExtractedAttributes & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");

      setExtraction(data);
      if (data.ai_used) {
        setCategory(data.category === "Unknown" ? "Other" : data.category);
        setName(data.object_name ?? "");
        setBrand(data.brand ?? "");
        setColor(data.main_color ?? "");
        setSecondaryColor(data.secondary_color ?? "");
        setIdentifyingFeatures(data.visible_identifying_features ?? "");
        notify({
          type: "success",
          title: "Gemini extracted visible attributes",
          description: "Review and edit any field before publishing.",
        });
      } else {
        notify({
          type: "info",
          title: "Manual entry fallback active",
          description: data.notice || "Complete the item fields manually.",
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI extraction unavailable";
      notify({ type: "error", title: "Extraction fallback", description: msg });
    } finally {
      setExtracting(false);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setExtraction(null);
    setName("");
    setCategory("Other");
    setBrand("");
    setColor("");
    setSecondaryColor("");
    setIdentifyingFeatures("");

    try {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = URL.createObjectURL(file);
      setImagePreviewUrl(previewUrlRef.current);
      const preparedImage = await prepareImageForAi(file);
      setImageBase64(preparedImage.imageBase64);
      setImageMimeType(preparedImage.mimeType);

      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setImageUrl(data.image_url);
      setImageName(file.name);
      await runExtraction(data.image_url, description, preparedImage.imageBase64, preparedImage.mimeType);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to upload image";
      setError(msg);
      notify({ type: "error", title: "Upload failed", description: msg });
    } finally {
      setUploading(false);
    }
  }

  function updatePrivateDetail(idx: number, val: string) {
    setPrivateDetails((prev) => prev.map((d, i) => (i === idx ? val : d)));
  }

  function addPrivateDetailField() {
    if (privateDetails.length < 4) setPrivateDetails((prev) => [...prev, ""]);
  }

  function removePrivateDetailField(idx: number) {
    if (privateDetails.length > 1) {
      setPrivateDetails((prev) => prev.filter((_, i) => i !== idx));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanedSecrets = privateDetails.map((d) => d.trim()).filter(Boolean);
    if (cleanedSecrets.length === 0) {
      setError(
        "Please enter at least one private ownership detail (2–3 recommended) so the rightful owner can verify their claim."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/items/found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporter_name: reporterName.trim() || "Campus Finder",
          name,
          category,
          brand: brand || null,
          color: color || null,
          secondary_color: secondaryColor || null,
          identifying_features: identifyingFeatures || null,
          description,
          event_date: eventDate,
          event_time: eventTime || null,
          location,
          image_url: imageUrl,
          ai_assisted: Boolean(extraction?.ai_used),
          private_details: cleanedSecrets,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save found item");

      setSubmittedItemId(data.item.id);
      setMatches(data.matches || []);
      notify({
        type: "success",
        title: "Found report published",
        description:
          data.matches?.length > 0
            ? `Matched with ${data.matches.length} open lost report(s).`
            : "Private clues sealed securely.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit found report";
      setError(msg);
      notify({ type: "error", title: "Submission failed", description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Report a found item
        </h1>
        <p className="max-w-prose text-sm text-muted">
          Upload a photograph to extract public attributes when AI is configured, then record
          private clues that only the true owner would know.
        </p>
      </header>

      {submittedItemId ? (
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-3 rounded-[16px] border border-border bg-surface p-6">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-success"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="flex flex-col gap-0.5">
              <h2 className="font-display text-base font-semibold text-foreground">
                Found report published ({submittedItemId})
              </h2>
              <p className="text-sm text-muted">
                Public attributes are now searchable while private ownership clues remain locked
                server-side.
              </p>
            </div>
          </div>

          <section className="flex flex-col gap-4 rounded-[16px] border border-border bg-surface p-6">
            <h3 className="border-b border-border pb-3 font-display text-base font-semibold text-foreground">
              Matching lost reports ({matches.length})
            </h3>
            {matches.length === 0 ? (
              <p className="text-sm text-muted">
                No matching lost reports right now. Any future matching lost report will surface
                automatically.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          label={`${m.score}/100 · ${m.evidence.band}`}
                          tone={m.score >= 80 ? "success" : "neutral"}
                          dot
                        />
                        <span className="font-display text-sm font-semibold text-foreground">
                          {m.lost_item?.name || "Lost Item"}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{m.explanation}</p>
                    </div>
                    <Button asChild size="sm" className="shrink-0">
                      <Link href={`/matches/${m.id}`}>
                        <span>Open match</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column: Photo + Location/Context (ONE surface separated by 1px divider) */}
          <div className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface lg:col-span-5">
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">
                  1. Item photograph
                </h2>
                {imageUrl && <StatusBadge label="Uploaded" tone="success" />}
              </div>

              {imageUrl ? (
                <div className="flex flex-col gap-3">
                  {/* outer 16px, p-4 around section; image uses 8px */}
                  <div className="overflow-hidden rounded-[8px] border border-border bg-background-secondary">
                    <ItemImage
                      src={imagePreviewUrl || imageUrl}
                      alt="Uploaded found item"
                      className="h-52 w-full object-cover"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-muted">
                      <UploadCloud className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">{imageName || "uploaded-photo"}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-foreground hover:underline">
                      Replace photo
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-border-strong bg-background p-6 text-center transition-colors duration-150 ease-out hover:border-brand">
                  <UploadCloud className="h-5 w-5 text-muted" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-medium text-foreground">
                    {uploading
                      ? "Uploading photo..."
                      : extracting
                        ? "Analyzing with Gemini..."
                        : "Upload item photo"}
                  </span>
                  <span className="text-xs text-muted">JPG, PNG, WebP up to 5MB</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-col gap-3 p-4">
              <h2 className="font-display text-base font-semibold text-foreground">
                2. Found location &amp; context
              </h2>

              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-foreground">
                  Where was it found? <span className="text-error">*</span>
                </span>
                <Select value={location} onChange={(e) => setLocation(e.target.value)}>
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </Select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">
                    Date found <span className="text-error">*</span>
                  </span>
                  <Input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="font-mono text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">Time found</span>
                  <Input
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="font-mono text-xs"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-foreground">
                  Public description <span className="text-error">*</span>
                </span>
                <Textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Where it was turned in and general appearance (do NOT put secret clues here)."
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-foreground">
                  Finder name or campus desk
                </span>
                <Input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="e.g., Campus Library Desk"
                />
              </label>
            </div>
          </div>

          {/* Right Column: Extracted Attributes + Private Clues (ONE surface separated by 1px divider) */}
          <div className="flex flex-col gap-6 lg:col-span-7">
            {error && (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-error/30 bg-error-soft p-4 text-sm text-error-text">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
              {/* Public Attributes */}
              <div className="flex flex-col gap-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Cpu className="h-5 w-5 text-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <h2 className="font-display text-base font-semibold text-foreground">
                        3. Extracted public attributes
                      </h2>
                      <p className="text-xs text-muted">
                        Review and edit every field before publishing.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {extraction && (
                      <StatusBadge
                        label={
                          extraction.ai_used ? "Extraction completed" : "Manual fallback active"
                        }
                        tone={extraction.ai_used ? "success" : "warning"}
                        dot
                      />
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={extracting || (!imageUrl && !description.trim())}
                      onClick={() => runExtraction(imageUrl, description)}
                    >
                      {extracting ? "Running..." : "Run AI extract"}
                    </Button>
                  </div>
                </div>

                {extraction && !extraction.ai_used && extraction.notice && (
                  <p className="border-t border-border pt-3 text-xs text-warning-text">
                    {extraction.notice}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-foreground">
                        Item name <span className="text-error">*</span>
                      </span>
                      {extraction?.ai_used && (
                        <span className="font-mono text-xs text-muted">
                          {Math.round(extraction.confidence.object_name * 100)}% conf
                        </span>
                      )}
                    </div>
                    <Input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Black Leather Wallet"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-foreground">
                        Category <span className="text-error">*</span>
                      </span>
                      {extraction?.ai_used && (
                        <span className="font-mono text-xs text-muted">
                          {Math.round(extraction.confidence.category * 100)}% conf
                        </span>
                      )}
                    </div>
                    <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                      {ITEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-foreground">Primary color</span>
                    <Input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      placeholder="e.g., Black"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-foreground">Brand (if visible)</span>
                    <Input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Leave blank if unknown"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-foreground">Secondary color</span>
                    <Input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      placeholder="Optional"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-foreground">Visible features</span>
                    <Input
                      type="text"
                      value={identifyingFeatures}
                      onChange={(e) => setIdentifyingFeatures(e.target.value)}
                      placeholder="Visible surface traits only"
                    />
                  </label>
                </div>
              </div>

              {/* Private Ownership Details */}
              <div className="flex flex-col gap-4 bg-background-secondary/50 p-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <h2 className="font-display text-base font-semibold text-foreground">
                        4. Private ownership details
                      </h2>
                      <p className="text-xs text-muted">
                        Hidden from public Explore listings. Used only to verify the rightful owner.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Confidential</span>
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {privateDetails.map((detail, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        type="text"
                        value={detail}
                        onChange={(e) => updatePrivateDetail(idx, e.target.value)}
                        placeholder={
                          idx === 0
                            ? "e.g., Handwritten initials inside the flap or sticker on base"
                            : "e.g., Transit card or receipt tucked inside inner sleeve"
                        }
                      />
                      {privateDetails.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => removePrivateDetailField(idx)}
                          aria-label="Remove private detail"
                        >
                          <Trash2 className="h-4 w-4 text-error" strokeWidth={1.75} aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  ))}

                  {privateDetails.length < 4 && (
                    <button
                      type="button"
                      onClick={addPrivateDetailField}
                      className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-foreground hover:underline cursor-pointer"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Add another private detail</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button asChild variant="outline">
                <Link href="/explore">Cancel</Link>
              </Button>
              <Button type="submit" disabled={submitting || uploading}>
                <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{submitting ? "Publishing..." : "Publish found report"}</span>
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
