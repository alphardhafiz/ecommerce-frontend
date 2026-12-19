import { useId, useRef, useState } from "react";
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, horizontalListSortingStrategy,
  sortableKeyboardCoordinates, useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import type { ProductDetail } from "@/lib/products";
import { adminFieldClass, adminPrimaryClass } from "./product-form";

type ProductImage = ProductDetail["images"][number];
export type ReorderResult = "saved" | "failed" | "conflict";

function SortableImage({ image, name, position, disabled, deletingDisabled, onDelete }: {
  image: ProductImage;
  name: string;
  position: number;
  disabled: boolean;
  deletingDisabled: boolean;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: image.id, disabled });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative w-36 shrink-0 rounded-sm border border-taupe bg-paper-raised p-2 motion-reduce:!transition-none ${isDragging ? "z-20 ring-2 ring-ledger" : ""}`}
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={`${name} — gambar ${position}`} draggable={false} className="aspect-square w-full select-none object-cover" />
        {image.is_primary && (
          <span className="absolute left-1 top-1 rounded-xs bg-ledger px-2 py-1 text-xs font-semibold text-paper">Utama</span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Geser gambar ${position}`}
          className="flex min-h-11 min-w-11 touch-none cursor-grab items-center justify-center gap-1 rounded-sm border border-taupe px-2 text-xs font-medium text-ink hover:border-ledger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger active:cursor-grabbing aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
        >
          <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
            <circle cx="4" cy="4" r="1.4" /><circle cx="10" cy="4" r="1.4" />
            <circle cx="4" cy="9" r="1.4" /><circle cx="10" cy="9" r="1.4" />
            <circle cx="4" cy="14" r="1.4" /><circle cx="10" cy="14" r="1.4" />
          </svg>
          Geser
        </button>
        <button type="button" className="min-h-11 px-1 text-sm text-error underline focus-visible:outline-2 focus-visible:outline-ledger disabled:opacity-40" disabled={deletingDisabled} onClick={onDelete}>Hapus</button>
      </div>
    </li>
  );
}

export function ProductImages({ product, pending, dragging, onDraggingChange, onUpload, onDelete, onReorder }: {
  product: ProductDetail;
  pending: boolean;
  dragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onUpload: (file: File) => Promise<boolean>;
  onDelete: (imageId: string) => void;
  onReorder: (ids: string[]) => Promise<ReorderResult>;
}) {
  const contextId = useId();
  const input = useRef<HTMLInputElement>(null);
  const savingOrder = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [optimisticImages, setOptimisticImages] = useState<ProductImage[] | null>(null);
  const [failedOrder, setFailedOrder] = useState<string[] | null>(null);
  const [orderError, setOrderError] = useState("");
  const images = optimisticImages ?? product.images;
  const busy = pending || optimisticImages !== null;
  const retryAvailable = failedOrder && failedOrder.length === product.images.length &&
    failedOrder.every(id => product.images.some(image => image.id === id));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const positionOf = (id: string | number) => images.findIndex(image => image.id === id) + 1;

  async function saveOrder(ids: string[]) {
    if (pending || savingOrder.current) return;
    const next = ids.flatMap(id => {
      const image = product.images.find(image => image.id === id);
      return image ? [image] : [];
    });
    if (next.length !== product.images.length || next.every((image, index) => image.id === product.images[index].id)) {
      setFailedOrder(null);
      setOrderError("");
      return;
    }

    savingOrder.current = true;
    setFailedOrder(null);
    setOrderError("");
    setOptimisticImages(next.map((image, order) => ({ ...image, order, is_primary: order === 0 })));
    try {
      const result = await onReorder(ids);
      if (result === "conflict") {
        setOrderError("Daftar gambar berubah. Urutan terbaru dimuat ulang. Atur kembali gambar.");
      } else if (result === "failed") {
        setFailedOrder(ids);
        setOrderError("Gagal menyimpan urutan gambar.");
      }
    } finally {
      savingOrder.current = false;
      setOptimisticImages(null);
    }
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    onDraggingChange(false);
    if (!over || active.id === over.id || busy) return;
    const from = images.findIndex(image => image.id === active.id);
    const to = images.findIndex(image => image.id === over.id);
    if (from < 0 || to < 0) return;
    void saveOrder(arrayMove(images, from, to).map(image => image.id));
  }

  function choose(next: File | null) {
    setFile(null);
    if (next && (!["image/jpeg", "image/png", "image/webp"].includes(next.type) || next.size > 5 * 1024 * 1024 || next.size === 0)) {
      setError("Pilih gambar JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.");
      return;
    }
    setError("");
    setFile(next);
  }

  return (
    <div className="space-y-4">
      {images.length === 0 && <p className="text-sm text-taupe-dark">Belum ada gambar.</p>}
      {images.length > 1 && (
        <p className="text-sm text-taupe-dark">Geser gambar dari kiri ke kanan. Gambar pertama menjadi gambar utama.</p>
      )}
      <DndContext
        id={contextId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={() => onDraggingChange(true)}
        onDragCancel={() => onDraggingChange(false)}
        onDragEnd={handleDragEnd}
        accessibility={{
          screenReaderInstructions: {
            draggable: "Tekan Spasi atau Enter untuk mengambil gambar. Gunakan panah kiri dan kanan untuk menggeser, lalu Spasi atau Enter untuk menjatuhkan. Tekan Escape untuk membatalkan.",
          },
          announcements: {
            onDragStart: ({ active }) => `Menggeser gambar ${positionOf(active.id)}.`,
            onDragOver: ({ active, over }) => over ? `Gambar ${positionOf(active.id)} menuju posisi ${positionOf(over.id)}.` : undefined,
            onDragEnd: ({ over }) => over ? `Gambar dipindahkan ke posisi ${positionOf(over.id)}.` : "Pergeseran dibatalkan.",
            onDragCancel: () => "Pergeseran dibatalkan.",
          },
        }}
      >
        <SortableContext items={images.map(image => image.id)} strategy={horizontalListSortingStrategy}>
          <ul aria-label="Urutan gambar produk" className="flex gap-3 overflow-x-auto p-1">
            {images.map((image, index) => (
              <SortableImage key={image.id} image={image} name={product.name} position={index + 1}
                disabled={busy || images.length < 2} deletingDisabled={busy || dragging}
                onDelete={() => onDelete(image.id)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {optimisticImages && <p role="status" className="text-sm text-taupe-dark">Menyimpan urutan gambar…</p>}
      {orderError && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-error">{orderError}</p>
          {retryAvailable && (
            <Button type="button" variant="secondary" disabled={busy || dragging}
              onClick={() => void saveOrder(failedOrder)}>Coba lagi</Button>
          )}
        </div>
      )}
      <form className="space-y-3 border-t border-dashed border-taupe pt-4" onSubmit={async event => {
        event.preventDefault();
        if (!file || busy || dragging) return;
        if (await onUpload(file)) {
          setFile(null);
          if (input.current) input.current.value = "";
        }
      }}>
        <label className="block text-sm font-medium">
          Unggah gambar (JPG, PNG, WebP · maks. 5 MB)
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className={adminFieldClass + " mt-2"} disabled={busy || dragging} onChange={event => choose(event.target.files?.[0] ?? null)} />
        </label>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <Button type="submit" className={adminPrimaryClass} disabled={!file || busy || dragging}>{pending && !optimisticImages ? "Memproses…" : "Unggah gambar"}</Button>
      </form>
    </div>
  );
}
