'use client';

import { OrderWorkspace } from '@/components/orders/OrderWorkspace';
import { useIdParam } from '@/lib/hooks';

export default function OrderPage() {
  return <OrderWorkspace orderId={useIdParam()} mode="student" />;
}
