export type UserRole = 'USER' | 'ADMIN';

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED';

export type TransactionStatus =
  | 'PENDING_PAYMENT'
  | 'WAITING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'CANCELLED';

export type TicketStatus = 'VALID' | 'USED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface EventItem {
  id: string;
  eventName: string;
  description: string;
  eventDate: string;
  endDate: string | null;
  venue: string;
  city: string;
  category: string;
  price: string;
  capacity: number;
  availableTickets: number;
  imageUrl: string | null;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Ticket {
  id: string;
  transactionId: string;
  eventId: string;
  ticketCode: string;
  qrCode?: string | null;
  status: TicketStatus;
  issuedAt: string;
  checkedInAt: string | null;
  checkedInById: string | null;
  createdAt: string;
  event?: Pick<
    EventItem,
    'id' | 'eventName' | 'eventDate' | 'endDate' | 'venue' | 'city' | 'category' | 'status'
  >;
  transaction?: {
    id: string;
    transactionCode: string;
    userId: string;
    status: TransactionStatus;
    attendeeName: string | null;
    attendeeEmail: string | null;
    bookedAt: string;
    verifiedAt: string | null;
  };
  checkedInBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface Transaction {
  id: string;
  transactionCode: string;
  userId: string;
  eventId: string;
  quantity: number;
  unitPrice: string;
  totalAmount: string;
  status: TransactionStatus;
  paymentMethod: string | null;
  paymentProof: string | null;
  attendeeName: string | null;
  attendeeEmail: string | null;
  attendeePhone: string | null;
  rejectionReason: string | null;
  bookedAt: string;
  paymentSubmittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  event?: Pick<
    EventItem,
    | 'id'
    | 'eventName'
    | 'eventDate'
    | 'endDate'
    | 'venue'
    | 'city'
    | 'category'
    | 'price'
    | 'capacity'
    | 'availableTickets'
    | 'imageUrl'
    | 'status'
  >;
  user?: Pick<User, 'id' | 'name' | 'email' | 'role'>;
  paymentProofs?: PaymentProof[];
}

export interface PaymentProof {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  submittedAt: string;
}
