"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowRight, CheckCircle2, ImagePlus, Send } from "lucide-react";
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES, PublicMatch } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { ItemImage } from "@/components/ItemImage";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

const LostFormSchema = z.object({
  name: z.string().trim().min(2, "Item name must be at least 2 characters").max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().trim().max(80).optional(),
  color: z.string().trim().max(50).optional(),
  identifying_features: z.string().trim().max(400).optional(),
  description: z.string().trim().min(5, "Please describe the lost item").max(1200),
  location: z.string().trim().min(2, "Location is required"),
  event_date: z.string().trim().min(4, "Last seen date is required"),
  event_time: z.string().trim().optional(),
  reporter_name: z.string().trim().max(80).optional(),
});

type LostFormValues = z.infer<typeof LostFormSchema>;

export default function ReportLostPage() {
  const { notify } = useToast();
  const today = new Date().toISOString().slice(0, 10);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedItemId, setSubmittedItemId] = useState<string | null>(null);
  const [matches, setMatches] = useState<PublicMatch[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LostFormValues>({
    resolver: zodResolver(LostFormSchema),
    defaultValues: {
      name: "",
      category: "Wallets",
      brand: "",
      color: "",
      identifying_features: "",
      description: "",
      location: CAMPUS_LOCATIONS[0],
      event_date: today,
      event_time: "14:30",
      reporter_name: "",
    },
  });

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setServerError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Image upload failed");
      setImageUrl(data.image_url);
      notify({
        type: "success",
        title: "Reference photo uploaded",
        description: "Attached to your lost item report.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setServerError(msg);
      notify({ type: "error", title: "Upload error", description: msg });
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(values: LostFormValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/items/lost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporter_name: values.reporter_name?.trim() || "Campus Student",
          name: values.name,
          category: values.category,
          brand: values.brand || null,
          color: values.color || null,
          identifying_features: values.identifying_features || null,
          description: values.description,
          event_date: values.event_date,
          event_time: values.event_time || null,
          location: values.location,
          image_url: imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit lost report");

      setSubmittedItemId(data.item.id);
      setMatches(data.matches || []);
      notify({
        type: "success",
        title: "Lost report submitted",
        description:
          data.matches?.length > 0
            ? `Found ${data.matches.length} potential match(es)!`
            : "Saved and queued for automatic matching.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Submission failed";
      setServerError(msg);
      notify({ type: "error", title: "Submission failed", description: msg });
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Report a lost item
        </h1>
        <p className="max-w-prose text-sm text-muted">
          Share clear public details about what went missing and where you last saw it. FindIt
          immediately checks open found reports for potential matches.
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
                Lost report saved ({submittedItemId})
              </h2>
              <p className="text-sm text-muted">
                The matching engine checked your report against all open found belongings.
              </p>
            </div>
          </div>

          <section className="flex flex-col gap-4 rounded-[16px] border border-border bg-surface p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-base font-semibold text-foreground">
                Potential matches ({matches.length})
              </h3>
              <Link href="/explore" className="text-xs font-semibold text-foreground hover:underline">
                Explore all reports
              </Link>
            </div>

            {matches.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm font-semibold text-foreground">
                  No strong matches detected yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Your report stays active—any matching found report submitted later will surface
                  automatically.
                </p>
              </div>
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
                          {m.found_item?.name || "Found Item"}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{m.explanation}</p>
                    </div>
                    <Button asChild size="sm" className="shrink-0">
                      <Link href={`/matches/${m.id}`}>
                        <span>Review match</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSubmittedItemId(null);
                  setMatches([]);
                  setImageUrl(null);
                  reset();
                }}
              >
                Submit another report
              </Button>
              <Button asChild variant="secondary">
                <Link href="/activity">View activity trace</Link>
              </Button>
            </div>
          </section>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
          {serverError && (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-error/30 bg-error-soft p-4 text-sm text-error-text">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Single surface form separated internally by 1px dividers */}
          <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
            {/* Group 1: Item details */}
            <div className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-base font-semibold text-foreground">
                  1. Item details
                </h2>
                <p className="text-sm text-muted">
                  Core attributes used to match against found item reports.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className="flex flex-col gap-1 md:col-span-2">
                  <span className="text-sm font-medium text-foreground">
                    Item name <span className="text-error">*</span>
                  </span>
                  <Input
                    {...register("name")}
                    placeholder="e.g., Black Leather Bifold Wallet"
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name && (
                    <span className="text-xs text-error-text">{errors.name.message}</span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">
                    Category <span className="text-error">*</span>
                  </span>
                  <Select {...register("category")}>
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">Brand</span>
                  <Input {...register("brand")} placeholder="e.g., Fossil, Apple, Herschel" />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">Primary color</span>
                  <Input {...register("color")} placeholder="e.g., Black, Navy blue, Silver" />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">Distinctive features</span>
                  <Input
                    {...register("identifying_features")}
                    placeholder="e.g., Brass buckle, scuffed corner"
                  />
                </label>

                <label className="flex flex-col gap-1 md:col-span-2">
                  <span className="text-sm font-medium text-foreground">
                    Description <span className="text-error">*</span>
                  </span>
                  <Textarea
                    {...register("description")}
                    rows={3}
                    placeholder="Describe visible wear, stickers, or context where it went missing..."
                    aria-invalid={Boolean(errors.description)}
                  />
                  {errors.description ? (
                    <span className="text-xs text-error-text">{errors.description.message}</span>
                  ) : (
                    <span className="text-xs text-muted">
                      Keep private ownership proofs ready for verification if a match is found.
                    </span>
                  )}
                </label>
              </div>
            </div>

            {/* Group 2: Where & when */}
            <div className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-base font-semibold text-foreground">
                  2. Where &amp; when it was last seen
                </h2>
                <p className="text-sm text-muted">
                  Helps narrow matches by campus zone and time window.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">
                    Campus location <span className="text-error">*</span>
                  </span>
                  <Select {...register("location")}>
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </Select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">
                    Last seen date <span className="text-error">*</span>
                  </span>
                  <Input type="date" {...register("event_date")} className="font-mono text-xs" />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">Approx. time</span>
                  <Input type="time" {...register("event_time")} className="font-mono text-xs" />
                </label>

                <label className="flex flex-col gap-1 md:col-span-3">
                  <span className="text-sm font-medium text-foreground">
                    Your name (for campus desk reference)
                  </span>
                  <Input {...register("reporter_name")} placeholder="e.g., Maya Patel" />
                </label>
              </div>
            </div>

            {/* Group 3: Optional Reference Photo */}
            <div className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-base font-semibold text-foreground">
                  3. Optional reference photo
                </h2>
                <p className="text-sm text-muted">
                  If you have an older photo of the item, attach it to help desk staff compare.
                </p>
              </div>

              {imageUrl ? (
                <div className="flex flex-col items-center gap-4 border-t border-border pt-4 sm:flex-row">
                  <ItemImage
                    src={imageUrl}
                    alt="Uploaded reference photo"
                    className="h-28 w-full rounded-[8px] border border-border object-cover sm:w-40"
                  />
                  <div className="flex flex-1 flex-col gap-2">
                    <p className="text-sm font-medium text-foreground">Reference photo attached</p>
                    <label className="inline-flex w-fit cursor-pointer text-xs font-semibold text-foreground hover:underline">
                      <span>Replace image</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-border-strong bg-background p-6 text-center transition-colors duration-150 ease-out hover:border-brand">
                  <ImagePlus className="h-5 w-5 text-muted" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-medium text-foreground">
                    {uploading ? "Uploading image..." : "Drop an image here, or click to browse"}
                  </span>
                  <span className="text-xs text-muted">PNG, JPG, WebP up to 5MB</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </section>

          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-sm text-muted">Potential matches appear immediately after saving.</p>
            <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
              <Button asChild variant="outline">
                <Link href="/explore">Cancel</Link>
              </Button>
              <Button type="submit" disabled={isSubmitting || uploading}>
                <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{isSubmitting ? "Saving & matching..." : "Submit lost report"}</span>
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
