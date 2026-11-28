import { Router } from "express";
import { z } from "zod";
import { ownedLectureOr404 } from "../data/ownership.js";
import { type AuthedRequest, currentUser, requireAuth } from "../security/authenticate.js";
import { parseInput } from "../security/validate.js";
import { ReviewSubmitBodySchema } from "../schemas.js";
import { getProgress } from "../services/progress.js";
import { nextCard, recordReview } from "../services/reviews.js";

export const studyRouter = Router();
studyRouter.use(requireAuth);

const NextQuery = z.object({ lectureId: z.string().min(1).max(64) });

/** The next card in a study set, with its format and the reason it was picked. */
studyRouter.get("/next", async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  const { lectureId } = parseInput(NextQuery, req.query);
  await ownedLectureOr404(user.id, lectureId);
  res.json(await nextCard(user.id, lectureId, user.supportPrefs));
});

/** Saves one answer. Returns the next due date, the new mastery and any root cause queued. */
studyRouter.post("/review", async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  const body = parseInput(ReviewSubmitBodySchema, req.body);
  res.json(await recordReview(user.id, body.cardId, body.outcome, body.armKey, body.ms));
});

studyRouter.get("/progress", async (req: AuthedRequest, res) => {
  res.json(await getProgress(currentUser(req).id));
});
