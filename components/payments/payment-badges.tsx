import { Badge } from "@/components/ui/badge";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_TONES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
} from "@/lib/constants";
import type { PaymentMethod, PaymentTransactionStatus } from "@/types/domain";

export function PaymentStatusBadge({
  status,
}: {
  status: PaymentTransactionStatus;
}) {
  return (
    <Badge tone={PAYMENT_STATUS_TONES[status]}>
      {PAYMENT_STATUS_LABELS[status]}
    </Badge>
  );
}

export function PaymentMethodBadge({ method }: { method: PaymentMethod }) {
  return <Badge tone={PAYMENT_METHOD_TONES[method]}>{PAYMENT_METHOD_LABELS[method]}</Badge>;
}
