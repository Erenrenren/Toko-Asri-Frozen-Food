import { handleApiError, ok } from "@/lib/api/response";
import { handlePaymentCallback } from "@/lib/services/payments";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ provider: string }> };

/**
 * POST /api/payments/webhooks/:provider
 *
 * Menerima callback pembayaran. Body mentah (string) diteruskan apa adanya agar
 * tanda tangan HMAC dapat diverifikasi sebelum payload dipercaya.
 *
 * Keamanan (diterapkan provider):
 * - signature `x-sandbox-signature` = HMAC-SHA256(secret, `${timestamp}.${rawBody}`)
 * - timestamp `x-sandbox-timestamp` harus dalam jendela replay
 * - nominal harus sama dengan total pesanan
 * - idempoten: callback berulang tidak menggandakan jurnal/status
 *
 * Endpoint ini publik (dipanggil provider), tetapi tidak dapat mengubah status
 * tanpa signature valid.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { provider } = await params;
    const rawBody = await request.text();
    const headers = Object.fromEntries(request.headers.entries());

    const result = await handlePaymentCallback({
      provider,
      rawBody,
      headers,
    });

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
