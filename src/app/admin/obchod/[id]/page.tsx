import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductForm } from "@/components/admin/product-form";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (id === "novy") return <AdminShell title="Nový produkt"><ProductForm product={null} /></AdminShell>;
  const product = z.uuid().safeParse(id).success ? await db.adminProduct(id) : null;
  if (!product) notFound();
  return <AdminShell title={product.title.cs ?? ""}><ProductForm key={product.id} product={product} /></AdminShell>;
}
