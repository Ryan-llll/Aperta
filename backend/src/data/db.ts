import { PrismaClient } from "@prisma/client";

/** One shared Prisma client (connection pool) for the whole backend. */
export const prisma = new PrismaClient();
