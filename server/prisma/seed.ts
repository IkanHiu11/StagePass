import crypto from 'node:crypto';
import 'dotenv/config';
import bcrypt from 'bcrypt';
import QRCode from 'qrcode';
import { EventStatus, Prisma, PrismaClient, Role, TransactionStatus } from '@prisma/client';

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

async function main(): Promise<void> {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@stagepass.io').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@StagePass2026!';

  const [adminPasswordHash, alexPasswordHash, mayaPasswordHash] = await Promise.all([
    bcrypt.hash(adminPassword, SALT_ROUNDS),
    bcrypt.hash('User@StagePass2026!', SALT_ROUNDS),
    bcrypt.hash('User@StagePass2026!', SALT_ROUNDS),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: 'StagePass Administrator',
      role: Role.ADMIN,
    },
    create: {
      name: 'StagePass Administrator',
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const alex = await prisma.user.upsert({
    where: { email: 'alex@stagepass.io' },
    update: { name: 'Alex Morgan' },
    create: {
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      passwordHash: alexPasswordHash,
      role: Role.USER,
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: 'maya@stagepass.io' },
    update: { name: 'Maya Chen' },
    create: {
      name: 'Maya Chen',
      email: 'maya@stagepass.io',
      passwordHash: mayaPasswordHash,
      role: Role.USER,
    },
  });

  const seedEvents = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      eventName: 'StagePass Summit 2027: Future of Live Experiences',
      description:
        'A full-day flagship conference bringing together event producers, venue technologists, and live entertainment creators for keynotes, workshops, and networking.',
      eventDate: new Date('2027-03-15T09:00:00.000Z'),
      endDate: new Date('2027-03-15T18:00:00.000Z'),
      venue: 'Marina Convention Center, Hall A',
      city: 'San Francisco',
      category: 'Conference',
      price: new Prisma.Decimal('149.00'),
      capacity: 500,
      availableTickets: 498,
      imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
      status: EventStatus.PUBLISHED,
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      eventName: 'Neon Horizon Electronic Music Festival',
      description:
        'An immersive evening of live electronic sets, synchronized light architecture, and panoramic waterfront soundstages.',
      eventDate: new Date('2027-04-10T19:00:00.000Z'),
      endDate: new Date('2027-04-11T01:00:00.000Z'),
      venue: 'Pier 27 Waterfront Arena',
      city: 'San Francisco',
      category: 'Music',
      price: new Prisma.Decimal('85.00'),
      capacity: 1200,
      availableTickets: 1198,
      imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80',
      status: EventStatus.PUBLISHED,
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      eventName: 'Cloud & AI Engineering Forum',
      description:
        'Hands-on technical tracks covering distributed systems, applied AI infrastructure, observability, and production security.',
      eventDate: new Date('2027-05-06T08:30:00.000Z'),
      endDate: new Date('2027-05-06T17:30:00.000Z'),
      venue: 'Downtown Tech Pavilion',
      city: 'Seattle',
      category: 'Technology',
      price: new Prisma.Decimal('199.00'),
      capacity: 350,
      availableTickets: 349,
      imageUrl: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
      status: EventStatus.PUBLISHED,
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      eventName: 'Symphony Under the Glass Dome',
      description:
        'Chamber orchestra performance blending classic film scores and contemporary acoustic arrangements under an illuminated botanical conservatory.',
      eventDate: new Date('2027-05-22T20:00:00.000Z'),
      endDate: new Date('2027-05-22T22:30:00.000Z'),
      venue: 'Grand Conservatory Hall',
      city: 'Chicago',
      category: 'Arts & Theater',
      price: new Prisma.Decimal('65.00'),
      capacity: 420,
      availableTickets: 420,
      imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
      status: EventStatus.PUBLISHED,
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      eventName: 'Metro Hoops Invitational Finals',
      description:
        'Championship night featuring top regional basketball clubs, courtside fan zones, and halftime showcase.',
      eventDate: new Date('2027-06-12T18:30:00.000Z'),
      endDate: new Date('2027-06-12T22:00:00.000Z'),
      venue: 'Harborview Sports Dome',
      city: 'New York',
      category: 'Sports',
      price: new Prisma.Decimal('55.00'),
      capacity: 2500,
      availableTickets: 2500,
      imageUrl: 'https://images.unsplash.com/photo-1504450758481-7338eba7524a?auto=format&fit=crop&w=1200&q=80',
      status: EventStatus.PUBLISHED,
    },
    {
      id: '11111111-1111-4111-8111-111111111106',
      eventName: 'Late Night Stand-Up Showcase',
      description:
        'Five touring headliners deliver an intimate comedy night with table service and live acoustic opener.',
      eventDate: new Date('2027-06-28T21:00:00.000Z'),
      endDate: new Date('2027-06-28T23:15:00.000Z'),
      venue: 'Velvet Brick Theater',
      city: 'Austin',
      category: 'Comedy',
      price: new Prisma.Decimal('40.00'),
      capacity: 220,
      availableTickets: 220,
      imageUrl: 'https://images.unsplash.com/photo-1527224857830-43a7acc85260?auto=format&fit=crop&w=1200&q=80',
      status: EventStatus.PUBLISHED,
    },
  ];

  for (const eventData of seedEvents) {
    await prisma.event.upsert({
      where: { id: eventData.id },
      update: {
        eventName: eventData.eventName,
        description: eventData.description,
        eventDate: eventData.eventDate,
        endDate: eventData.endDate,
        venue: eventData.venue,
        city: eventData.city,
        category: eventData.category,
        price: eventData.price,
        capacity: eventData.capacity,
        imageUrl: eventData.imageUrl,
        status: eventData.status,
      },
      create: eventData,
    });
  }

  // Seed a verified transaction with real e-tickets if absent
  const verifiedCode = 'SP-2027-0001';
  const existingVerified = await prisma.transaction.findUnique({
    where: { transactionCode: verifiedCode },
  });

  if (!existingVerified) {
    const verifiedTx = await prisma.transaction.create({
      data: {
        transactionCode: verifiedCode,
        userId: alex.id,
        eventId: seedEvents[0].id,
        quantity: 2,
        unitPrice: new Prisma.Decimal('149.00'),
        totalAmount: new Prisma.Decimal('298.00'),
        status: TransactionStatus.VERIFIED,
        paymentMethod: 'BANK_TRANSFER',
        paymentProof: 'seed-receipt-0001.png',
        paymentProofMime: 'image/png',
        attendeeName: alex.name,
        attendeeEmail: alex.email,
        attendeePhone: '+1-415-555-0142',
        bookedAt: new Date('2027-02-01T10:00:00.000Z'),
        paymentSubmittedAt: new Date('2027-02-01T10:15:00.000Z'),
        verifiedAt: new Date('2027-02-01T11:00:00.000Z'),
      },
    });

    for (let index = 1; index <= 2; index += 1) {
      const ticketCode = `TKT-${verifiedCode}-0${index}`;
      const rawToken = crypto.randomBytes(32).toString('base64url');
      const qrTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const qrCode = await QRCode.toDataURL(rawToken, { width: 280, margin: 1 });

      await prisma.ticket.create({
        data: {
          transactionId: verifiedTx.id,
          eventId: seedEvents[0].id,
          ticketCode,
          qrTokenHash,
          qrCode,
        },
      });
    }
  }

  // Seed a waiting-verification transaction if absent
  const waitingCode = 'SP-2027-0002';
  const existingWaiting = await prisma.transaction.findUnique({
    where: { transactionCode: waitingCode },
  });

  if (!existingWaiting) {
    await prisma.transaction.create({
      data: {
        transactionCode: waitingCode,
        userId: maya.id,
        eventId: seedEvents[1].id,
        quantity: 2,
        unitPrice: new Prisma.Decimal('85.00'),
        totalAmount: new Prisma.Decimal('170.00'),
        status: TransactionStatus.WAITING_VERIFICATION,
        paymentMethod: 'BANK_TRANSFER',
        paymentProof: 'seed-receipt-0002.png',
        paymentProofMime: 'image/png',
        attendeeName: maya.name,
        attendeeEmail: maya.email,
        attendeePhone: '+1-206-555-0188',
        bookedAt: new Date('2027-02-05T14:20:00.000Z'),
        paymentSubmittedAt: new Date('2027-02-05T14:35:00.000Z'),
      },
    });
  }

  // Seed a pending-payment transaction if absent
  const pendingCode = 'SP-2027-0003';
  const existingPending = await prisma.transaction.findUnique({
    where: { transactionCode: pendingCode },
  });

  if (!existingPending) {
    await prisma.transaction.create({
      data: {
        transactionCode: pendingCode,
        userId: alex.id,
        eventId: seedEvents[2].id,
        quantity: 1,
        unitPrice: new Prisma.Decimal('199.00'),
        totalAmount: new Prisma.Decimal('199.00'),
        status: TransactionStatus.PENDING_PAYMENT,
        paymentMethod: 'BANK_TRANSFER',
        attendeeName: alex.name,
        attendeeEmail: alex.email,
        attendeePhone: '+1-415-555-0142',
        bookedAt: new Date('2027-02-10T09:00:00.000Z'),
      },
    });
  }

  console.info(
    `Seed completed: admin=${admin.email}, users=[${alex.email}, ${maya.email}], events=${seedEvents.length}`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
