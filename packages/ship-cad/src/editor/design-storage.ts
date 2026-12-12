import { z } from "zod";
import type { Model } from "../lib/model-schema";
import {
  convertUnversionedModel,
  decodeModel,
  serializeModel,
} from "../lib/saved-model";
import { DRAFT_KEY } from "./draft-storage";

export const NUMERIC_LIBRARY_KEY = "void-drift.ship-cad.designs";
export const LIBRARY_KEY = "void-drift.ship-cad.designs.semver";
type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;

// Model documents remain opaque strings so newer formats survive peer writes.
const librarySchema = z
  .object({
    version: z.literal(1),
    active: z.number().int().positive().nullable(),
    legacy: z.union([z.literal(true), z.string()]).optional(),
    designs: z.array(
      z.object({ id: z.number().int().positive(), model: z.string() }).strict(),
    ),
  })
  .strict()
  .superRefine((library, ctx) => {
    const ids = library.designs.map((design) => design.id);
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id, i) => i > 0 && id <= ids[i - 1]) ||
      (library.active === null ? ids.length > 0 : !ids.includes(library.active))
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
  private library: Library = { version: 1, active: null, designs: [] };
  private blocked = false;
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
    try {
      const storage = this.storage();
      const destination = storage.getItem(LIBRARY_KEY);
      const migrating = destination === null;
      const raw = destination ?? storage.getItem(NUMERIC_LIBRARY_KEY);
      let source: Library;
      if (raw !== null) {
        source = librarySchema.parse(JSON.parse(raw));
      } else {
        const draft = storage.getItem(DRAFT_KEY);
        if (draft === null) return;
        source = { version: 1, active: 1, designs: [{ id: 1, model: draft }] };
      }
      this.restore(source, migrating);
      if (migrating) {
        // Only a complete copy establishes the destination. Retry on reopening.
        if (this.failed) this.blocked = true;
        else storage.setItem(LIBRARY_KEY, JSON.stringify(this.library));
      } else if (this.library.designs.length !== source.designs.length) {
        this.flush();
      }
    } catch {
      this.blocked = true;
      this.failed = true;
    }
  }

  private restore(source: Library, migrating: boolean): void {
    for (const design of source.designs) {
      let raw = design.model;
      try {
        let decoded = decodeModel(raw);
        if (decoded.kind === "invalid" && migrating) {
          const converted = convertUnversionedModel(raw);
          if (converted !== null) decoded = decodeModel(converted);
        }
        if (decoded.kind === "invalid") continue;
        if (decoded.kind === "unsupported") {
          this.unsupported = true;
          this.entries.push({
            id: design.id,
            model: null,
            status: "unsupported",
          });
        } else {
          if (migrating) {
            const canonical = serializeModel(decoded.model);
            if (canonical === null)
              throw Error("Could not serialize migrated design");
            raw = canonical;
          }
          this.entries.push({
            id: design.id,
            model: decoded.model,
            status: "valid",
          });
        }
      } catch {
        this.failed = true;
        this.entries.push({ id: design.id, model: null, status: "error" });
      }
      this.library.designs.push({ id: design.id, model: raw });
    }
    const selected = this.entries.find((entry) => entry.id === source.active);
    const restorable =
      selected?.status === "valid"
        ? selected
        : this.entries.find((entry) => entry.status === "valid");
    this.library.active =
      restorable?.id ?? selected?.id ?? this.entries[0]?.id ?? null;
    if (restorable) this.active = restorable.id;
    else if (this.entries.length) {
      this.active = this.nextId();
      this.entries.push({ id: this.active, model: null, status: "valid" });
    }
  }

  private nextId(): number {
    return (this.entries.at(-1)?.id ?? 1) + 1;
  }

  private flush(): boolean {
    if (this.blocked) return false;
    try {
      const designs = new Map(
        this.library.designs.map(({ id, model }) => [id, model]),
      );
      for (const id of this.dirty) {
        const model = this.entries.find((entry) => entry.id === id)?.model;
        const raw = model && serializeModel(model);
        if (!raw) throw Error("Could not serialize design");
        designs.set(id, raw);
      }
      const library: Library = {
        version: 1,
        active: designs.has(this.active) ? this.active : this.library.active,
        designs: [...designs]
          .sort(([a], [b]) => a - b)
          .map(([id, model]) => ({ id, model })),
      };
      this.storage().setItem(LIBRARY_KEY, JSON.stringify(library));
      this.library = library;
      this.dirty.clear();
      this.failed = this.entries.some((entry) => entry.status === "error");
      return !this.failed;
    } catch {
      this.failed = true;
      return false;
    }
  }

  /** Save a known editable slot; slot 1 is the unsaved first-run seed. */
  save(id: number, model: Model): boolean {
    let entry = this.entries.find((e) => e.id === id);
    if (!entry && id === 1 && !this.entries.length) {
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
    const id = this.nextId();
    if (!this.entries.length) {
      this.entries.push({ id: 1, model: firstModel, status: "valid" });
      this.dirty.add(1);
    }
    this.entries.push({ id, model, status: "valid" });
    this.dirty.add(id);
    this.active = id;
    return { id, saved: this.flush() };
  }
}
