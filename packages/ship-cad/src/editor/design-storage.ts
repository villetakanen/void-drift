import { z } from "zod";
import type { Model } from "../lib/model-schema";
import {
  convertUnversionedModel,
  decodeModel,
  serializeModel,
} from "../lib/saved-model";
import { DRAFT_KEY } from "./draft-storage";

export const LIBRARY_KEY = "void-drift.ship-cad.designs";
type StorageAccess = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Model documents remain opaque strings so newer formats survive peer writes.
const librarySchema = z
  .object({
    version: z.literal(1),
    active: z.number().int().positive(),
    legacy: z.union([z.literal(true), z.string()]).optional(),
    designs: z
      .array(
        z
          .object({ id: z.number().int().positive(), model: z.string() })
          .strict(),
      )
      .min(1),
  })
  .strict()
  .superRefine((library, ctx) => {
    const ids = library.designs.map((design) => design.id);
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id, i) => i > 0 && id <= ids[i - 1]) ||
      !ids.includes(library.active)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid design ordering or active selection",
      });
    }
  });
type Library = z.infer<typeof librarySchema>;

export type DesignEntry = {
  id: number;
  model: Model | null;
  status: "valid" | "unsupported" | "error";
};

/** A page-session library. Keep live/unsaved models in the editor, keyed by id. */
export class DesignStorage {
  private library: Library | null = null;
  private blocked = false;
  private cleanup: { key: string; raw: string } | null = null;
  private dirty = new Set<number>();
  entries: DesignEntry[] = [];
  active = 1;
  failed = false;
  unsupported = false;

  private constructor(private storage: StorageAccess) {}

  static open(storage: StorageAccess): DesignStorage {
    const session = new DesignStorage(storage);
    session.load();
    return session;
  }

  private load(): void {
    let legacyReadFailed = false;
    try {
      const raw = this.storage().getItem(LIBRARY_KEY);
      let legacy: string | null = null;
      try {
        legacy = this.storage().getItem(DRAFT_KEY);
      } catch (error) {
        if (raw === null) throw error;
        legacyReadFailed = true;
      }
      if (legacy !== null && raw === null) {
        const decoded = decodeModel(legacy);
        if (decoded.kind === "unsupported") this.unsupported = true;
        if (raw === null) {
          let result = decoded;
          let canonical: string | null =
            decoded.kind === "valid" ? legacy : null;
          if (decoded.kind === "invalid") {
            canonical = convertUnversionedModel(legacy);
            if (canonical !== null) result = decodeModel(canonical);
          }
          if (result.kind === "unsupported") return;
          if (result.kind !== "valid" || canonical === null) {
            this.cleanup = { key: DRAFT_KEY, raw: legacy };
            this.flush();
            return;
          }
          this.library = {
            version: 1,
            active: 1,
            legacy: true,
            designs: [{ id: 1, model: canonical }],
          };
          this.entries = [{ id: 1, model: result.model, status: "valid" }];
          this.cleanup = { key: DRAFT_KEY, raw: legacy };
          this.flush();
          return;
        }
      }
      if (legacy !== null && raw !== null) {
        try {
          if (decodeModel(legacy).kind === "unsupported")
            this.unsupported = true;
        } catch {
          this.failed = true;
        }
      }
      if (raw === null) return;
      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch {
        this.blocked = true;
        this.failed = true;
        return;
      }
      const parsed = librarySchema.safeParse(value);
      if (!parsed.success) {
        this.blocked = true;
        this.failed = true;
        return;
      }
      this.library = parsed.data;
      let matchesLegacy = this.library.legacy === legacy;
      if (legacy !== null && this.library.legacy === true) {
        try {
          const decoded = decodeModel(legacy);
          const canonical =
            decoded.kind === "valid"
              ? legacy
              : decoded.kind === "invalid"
                ? convertUnversionedModel(legacy)
                : null;
          matchesLegacy =
            canonical !== null && canonical === this.library.designs[0].model;
        } catch {
          this.failed = true;
        }
      }
      if (legacy !== null && matchesLegacy) {
        this.cleanup = { key: DRAFT_KEY, raw: legacy };
        try {
          if (this.storage().getItem(DRAFT_KEY) === legacy)
            this.storage().removeItem(DRAFT_KEY);
          this.cleanup = null;
        } catch {
          this.failed = true;
        }
      }
      const retained: Library["designs"] = [];
      for (const design of this.library.designs) {
        try {
          const decoded = decodeModel(design.model);
          if (decoded.kind === "invalid") continue;
          retained.push(design);
          if (decoded.kind === "unsupported") {
            this.unsupported = true;
            this.entries.push({
              id: design.id,
              model: null,
              status: "unsupported",
            });
          } else
            this.entries.push({
              id: design.id,
              model: decoded.model,
              status: "valid",
            });
        } catch {
          retained.push(design);
          this.entries.push({ id: design.id, model: null, status: "error" });
          this.failed = true;
        }
      }
      const first = this.entries.find((entry) => entry.status === "valid");
      this.active =
        this.entries.find(
          (entry) =>
            entry.id === this.library?.active && entry.status === "valid",
        )?.id ??
        first?.id ??
        1;
      if (!first && retained.length > 0) {
        this.active = Math.max(...retained.map((d) => d.id)) + 1;
        this.entries.push({ id: this.active, model: null, status: "valid" });
      }
      if (retained.length !== this.library.designs.length) {
        if (retained.length === 0 && this.cleanup) {
          return;
        }
        if (retained.length === 0) {
          this.library = null;
          this.cleanup = { key: LIBRARY_KEY, raw };
          this.flush();
        } else {
          this.library = {
            ...this.library,
            designs: retained,
            active: retained.some((d) => d.id === this.active)
              ? this.active
              : retained[0].id,
          };
          this.flush();
        }
      }
      if (this.cleanup) this.flush();
    } catch {
      this.blocked = true;
      this.failed = true;
    } finally {
      if (legacyReadFailed) this.failed = true;
    }
  }

  private flush(): boolean {
    if (this.blocked) {
      this.failed = true;
      return false;
    }
    try {
      // Serialize all pending edits before writing, so a peer operation cannot hide a failure.
      const pending = [...this.dirty].map((id) => {
        const entry = this.entries.find((e) => e.id === id);
        return { id, raw: entry?.model ? serializeModel(entry.model) : null };
      });
      if (pending.some((item) => item.raw === null)) {
        this.failed = true;
        return false;
      }
      if (pending.length && !this.library)
        this.library = { version: 1, active: pending[0].id, designs: [] };
      for (const item of pending) {
        const design = this.library?.designs.find((d) => d.id === item.id);
        if (design) design.model = item.raw as string;
        else
          this.library?.designs.push({
            id: item.id,
            model: item.raw as string,
          });
      }
      if (this.cleanup?.key === LIBRARY_KEY) {
        if (this.storage().getItem(LIBRARY_KEY) === this.cleanup.raw)
          this.storage().removeItem(LIBRARY_KEY);
        this.cleanup = null;
      }
      if (this.library) {
        this.library.designs.sort((a, b) => a.id - b.id);
        if (this.library.designs.some((d) => d.id === this.active))
          this.library.active = this.active;
        this.storage().setItem(LIBRARY_KEY, JSON.stringify(this.library));
        this.dirty.clear();
      }
      if (this.cleanup) {
        if (this.storage().getItem(this.cleanup.key) === this.cleanup.raw)
          this.storage().removeItem(this.cleanup.key);
        this.cleanup = null;
      }
      this.failed = this.entries.some((e) => e.status === "error");
      return !this.failed;
    } catch {
      this.failed = true;
      return false;
    }
  }

  /** Save a known editable slot; slot 1 is the unsaved first-run seed. */
  save(id: number, model: Model): boolean {
    let entry = this.entries.find((e) => e.id === id);
    if (!entry && id === 1 && !this.library) {
      entry = { id, model, status: "valid" };
      this.entries.push(entry);
    }
    if (entry?.status !== "valid") return false;
    entry.model = model;
    this.dirty.add(id);
    return this.flush();
  }

  /** Persist selection of an existing restorable slot. */
  select(id: number): boolean {
    if (!this.entries.some((e) => e.id === id && e.status === "valid"))
      return false;
    this.active = id;
    return this.flush();
  }

  /** Allocate a distinct slot. Supply the live first model when it has not yet been saved. */
  add(model: Model, firstModel: Model): { id: number; saved: boolean } {
    const id =
      Math.max(
        1,
        ...(this.library?.designs.map((d) => d.id) ?? []),
        ...this.entries.map((e) => e.id),
      ) + 1;
    if (!this.library && !this.entries.some((e) => e.id === 1)) {
      this.entries.push({ id: 1, model: firstModel, status: "valid" });
      this.dirty.add(1);
    }
    this.entries.push({ id, model, status: "valid" });
    this.dirty.add(id);
    this.active = id;
    return { id, saved: this.flush() };
  }
}
