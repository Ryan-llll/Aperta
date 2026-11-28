import { Router } from "express";
import { prisma } from "../db.js";
import { UpdateProfileBodySchema } from "../schemas.js";
import { type AuthenticatedRequest, requireAuth } from "../auth/middleware.js";

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.patch("/profile", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateProfileBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid profile payload", details: parsed.error.flatten() });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(parsed.data.supportPrefs !== undefined
          ? { supportPrefs: parsed.data.supportPrefs }
          : {}),
        ...(parsed.data.bridgeLangs !== undefined
          ? { bridgeLangs: parsed.data.bridgeLangs }
          : {}),
        ...(parsed.data.consent === true ? { consentAt: new Date() } : {}),
      },
    });

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        isGuest: updated.isGuest,
        supportPrefs: updated.supportPrefs,
        bridgeLangs: updated.bridgeLangs,
        consentAt: updated.consentAt ? updated.consentAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

meRouter.get("/export", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const [user, lectures, cards, reviews, banditArms] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          isGuest: true,
          supportPrefs: true,
          bridgeLangs: true,
          consentAt: true,
          createdAt: true,
        },
      }),
      prisma.lecture.findMany({
        where: { userId },
        include: { chunks: true },
      }),
      prisma.card.findMany({ where: { userId } }),
      prisma.reviewLog.findMany({ where: { userId } }),
      prisma.banditArm.findMany({ where: { userId } }),
    ]);

    res.setHeader("Content-Disposition", 'attachment; filename="claro-data-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      user,
      lectures,
      cards,
      reviews,
      banditArms,
    });
  } catch (err) {
    next(err);
  }
});

meRouter.delete("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.user!.id } });
    res.clearCookie("claro_session", { path: "/" });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
