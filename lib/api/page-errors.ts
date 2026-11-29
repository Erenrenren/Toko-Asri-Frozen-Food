import { notFound } from "next/navigation";

import { ApiError } from "@/lib/api/errors";

/**
 * Untuk halaman server: ubah ApiError 404 dari service menjadi halaman 404
 * Next.js (app/not-found.tsx), error lain diteruskan ke error boundary.
 *
 *   const order = await getOrderById(id).catch(rethrowNotFound);
 */
export function rethrowNotFound(error: unknown): never {
  if (error instanceof ApiError && error.status === 404) notFound();
  throw error;
}
