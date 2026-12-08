import { Banknote, CreditCard, Globe, Landmark, Smartphone, Wallet } from 'lucide-react';

/** Tipos de método de pago (mismos valores que el backend) con etiqueta e icono. */
export const PAYMENT_METHOD_TYPES = {
  bank_transfer: { label: 'Transferencia bancaria', icon: Landmark },
  cash: { label: 'Efectivo', icon: Banknote },
  card: { label: 'Tarjeta', icon: CreditCard },
  digital_wallet: { label: 'Billetera digital', icon: Smartphone },
  online_payment: { label: 'Pago en línea', icon: Globe },
  other: { label: 'Otro', icon: Wallet },
};
