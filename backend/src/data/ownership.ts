import { notFound } from "../security/httpErrors.js";
import { prisma } from "./db.js";

/**
 * Data isolation: every read or write of a student's data goes through a query that
 * filters on that student's userId. A row owned by someone else is answered with 404
 * (not 403), so the API does not even reveal that it exists.
 */
export async function ownedLectureOr404(userId: string, lectureId: string) {
  const lecture = await prisma.lecture.findFirst({ where: { id: lectureId, userId }, select: { id: true } });
  if (!lecture) throw notFound("Study set not found.");
  return lecture;
}

export async function ownedCardOr404(userId: string, cardId: string) {
  const card = await prisma.card.findFirst({ where: { id: cardId, userId }, include: { concept: true } });
  if (!card) throw notFound("Card not found.");
  return card;
}
