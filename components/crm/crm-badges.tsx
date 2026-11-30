import { Badge } from "@/components/ui/badge";
import {
  CUSTOMER_SEGMENT_LABELS,
  CUSTOMER_TYPE_LABELS,
  INTERACTION_STATUS_LABELS,
  INTERACTION_TYPE_LABELS,
  ORDER_STATUS_LABELS,
} from "@/lib/constants";
import type {
  CatalogAvailability,
  CustomerSegment,
  CustomerType,
  InteractionStatus,
  InteractionType,
  OrderStatus,
} from "@/types/domain";

type Tone = "brand" | "green" | "amber" | "rose" | "slate" | "violet" | "sky";

export const ORDER_STATUS_TONES: Record<OrderStatus, Tone> = {
  pending_payment: "amber",
  paid: "sky",
  processing: "violet",
  completed: "green",
  cancelled: "rose",
};

const segmentTones: Record<CustomerSegment, Tone> = {
  baru: "sky",
  aktif: "green",
  repeat_buyer: "brand",
  dormant: "slate",
  vip: "violet",
};

const customerTypeTones: Record<CustomerType, Tone> = {
  rumah_tangga: "slate",
  reseller: "amber",
  rutin: "brand",
};

const interactionStatusTones: Record<InteractionStatus, Tone> = {
  open: "amber",
  in_progress: "sky",
  resolved: "green",
};

const interactionTypeTones: Record<InteractionType, Tone> = {
  complaint: "rose",
  follow_up: "brand",
  inquiry: "sky",
  feedback: "violet",
  other: "slate",
};

const availabilityConfig: Record<CatalogAvailability, { tone: Tone; label: string }> = {
  in_stock: { tone: "green", label: "Tersedia" },
  low_stock: { tone: "amber", label: "Stok terbatas" },
  out_of_stock: { tone: "rose", label: "Habis" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={ORDER_STATUS_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

export function SegmentBadge({ segment }: { segment: CustomerSegment }) {
  return <Badge tone={segmentTones[segment]}>{CUSTOMER_SEGMENT_LABELS[segment]}</Badge>;
}

export function CustomerTypeBadge({ type }: { type: CustomerType }) {
  return <Badge tone={customerTypeTones[type]}>{CUSTOMER_TYPE_LABELS[type]}</Badge>;
}

export function InteractionStatusBadge({ status }: { status: InteractionStatus }) {
  return (
    <Badge tone={interactionStatusTones[status]}>{INTERACTION_STATUS_LABELS[status]}</Badge>
  );
}

export function InteractionTypeBadge({ type }: { type: InteractionType }) {
  return <Badge tone={interactionTypeTones[type]}>{INTERACTION_TYPE_LABELS[type]}</Badge>;
}

export function AvailabilityBadge({ availability }: { availability: CatalogAvailability }) {
  const config = availabilityConfig[availability];
  return <Badge tone={config.tone}>{config.label}</Badge>;
}
