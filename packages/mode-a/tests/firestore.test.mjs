import { deepStrictEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from "firebase/firestore";

let environment;
before(async () => {
  environment = await initializeTestEnvironment({
    projectId: "demo-void-drift",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
beforeEach(async () => environment.clearFirestore());
after(async () => environment?.cleanup());
const score = {
  initials: "ACE",
  seconds: 42,
  score: 60,
  deathCause: "POWER",
  shipId: "fighter",
  fitting: ["ion", "ion", "battery", "light-ion-cannon"],
  stabilizers: true,
  linkedEngines: false,
  challenge: "fires-in-the-sky",
  userId: "pilot",
};
function ref(
  user = "pilot",
  id = "fires-in-the-sky_pilot_fighter",
  app = "void-drift",
) {
  const context = user
    ? environment.authenticatedContext(user)
    : environment.unauthenticatedContext();
  return doc(context.firestore(), "artifacts", app, "scores", id);
}
test("the Nuclear Family board accepts a Mk.2 first zero and only higher updates", async () => {
  const challenge = "the-nuclear-family";
  const shipId = "fighter-mk2";
  const target = ref("pilot", `${challenge}_pilot_${shipId}`);
  const first = {
    ...score,
    challenge,
    shipId,
    fitting: ["service-ion", "service-ion", "drone-launcher", "fusion"],
    seconds: 0.5,
    score: 0,
    deathCause: "HULL",
  };
  await assertSucceeds(setDoc(target, first));
  await assertFails(setDoc(target, { ...first, initials: "NEW" }));
  await assertSucceeds(setDoc(target, { ...first, seconds: 42, score: 60 }));
  await assertFails(setDoc(target, { ...first, score: 59 }));
  await assertFails(
    setDoc(ref("pilot", "fires-in-the-sky_pilot_fighter-mk2"), first),
  );
});
test("the same pilot and Wasp keep independent bests on 0.7.7 and 0.8.0", async () => {
  const wasp = {
    ...score,
    shipId: "wasp",
    fitting: ["ion", "ion-point-defence", "light-ion-cannon"],
  };
  const previous = ref("pilot", "fires-in-the-sky_pilot_wasp");
  const previousBest = { ...wasp, seconds: 50, score: 80 };
  await assertSucceeds(setDoc(previous, wasp));
  await assertSucceeds(setDoc(previous, previousBest));

  const first = { ...wasp, challenge: "the-nuclear-family" };
  const current = ref("pilot", "the-nuclear-family_pilot_wasp");
  await assertSucceeds(setDoc(current, first));
  deepStrictEqual((await assertSucceeds(getDoc(current))).data(), first);
  const improved = { ...first, seconds: 46, score: 70 };
  await assertSucceeds(setDoc(current, improved));

  const db = environment.authenticatedContext("viewer").firestore();
  const scores = collection(db, "artifacts", "void-drift", "scores");
  for (const [target, expected] of [
    [previous, previousBest],
    [current, improved],
  ]) {
    const rows = await assertSucceeds(
      getDocs(
        query(scores, where("challenge", "==", expected.challenge), limit(30)),
      ),
    );
    deepStrictEqual(
      rows.docs.map((row) => [row.id, row.data()]),
      [[target.id, expected]],
    );
  }
});
test("earlier ion-storm clients can still improve their own board", async () => {
  const challenge = "ion-storm";
  const target = ref("pilot", `${challenge}_pilot_fighter`);
  const oldScore = { ...score, challenge };
  await assertSucceeds(setDoc(target, { ...oldScore, seconds: 0.5, score: 0 }));
  await assertSucceeds(setDoc(target, { ...oldScore, score: 80 }));
  await assertFails(setDoc(target, { ...score, score: 90 }));
  await assertFails(setDoc(ref(), { ...oldScore, score: 90 }));
});
test("different players can contribute and read the shared board", async () => {
  await assertSucceeds(setDoc(ref(), score));
  await assertSucceeds(
    setDoc(ref("rival", "fires-in-the-sky_rival_scout"), {
      ...score,
      userId: "rival",
      shipId: "scout",
      seconds: 51,
      score: 70,
    }),
  );
  const db = environment.authenticatedContext("viewer").firestore();
  const rows = await assertSucceeds(
    getDocs(
      query(collection(db, "artifacts", "void-drift", "scores"), limit(30)),
    ),
  );
  if (rows.size !== 2) throw new Error("Both players must appear");
});
test("anonymous, cross-owner and wrong namespace writes fail", async () => {
  await assertFails(setDoc(ref(""), score));
  await assertFails(setDoc(ref("rival"), score));
  await assertFails(
    setDoc(ref("pilot", "fires-in-the-sky_pilot_fighter", "other"), score),
  );
});
test("identity and document shape cannot be forged", async () => {
  await assertFails(setDoc(ref("pilot", "wrong"), score));
  await assertFails(setDoc(ref("pilot", "pilot_fighter"), score));
  await assertFails(
    setDoc(ref("pilot", "fires-in-the-sky_pilot_scout"), score),
  );
  await assertFails(setDoc(ref(), { ...score, userId: "rival" }));
});
test("every field is required and no extra field is accepted", async () => {
  await assertFails(setDoc(ref(), { ...score, admin: true }));
  for (const field of Object.keys(score)) {
    const { [field]: _omitted, ...missing } = score;
    await assertFails(setDoc(ref(), missing));
  }
});
test("fields of the wrong type fail", async () => {
  for (const patch of [
    { initials: "a" },
    { initials: "TOOLONG" },
    { initials: "<X>" },
    { deathCause: "WIN" },
    { fitting: "ion" },
    { fitting: Array(17).fill("ion") },
    { stabilizers: "true" },
    { stabilizers: 1 },
    { linkedEngines: null },
    { linkedEngines: "false" },
    { shipId: 7 },
  ])
    await assertFails(setDoc(ref(), { ...score, ...patch }));
});
test("seconds hold milliseconds and score has no ceiling", async () => {
  await assertSucceeds(setDoc(ref(), { ...score, seconds: 0.5, score: 0 }));
  for (const seconds of [-1, 0, 4.0005, "42"])
    await assertFails(setDoc(ref(), { ...score, seconds }));
  for (const value of [-1, 0, 41, 1.5, "60", null])
    await assertFails(setDoc(ref(), { ...score, score: value }));
  await assertSucceeds(setDoc(ref(), { ...score, seconds: 42.123, score: 60 }));
  await assertSucceeds(
    setDoc(ref(), { ...score, seconds: 0.5, score: 100, fitting: [] }),
  );
  await assertSucceeds(
    setDoc(ref("rival", "fires-in-the-sky_rival_fighter"), {
      ...score,
      userId: "rival",
      seconds: 7200.001,
      score: 9999999,
    }),
  );
});
test("any ship id is accepted when the document id matches", async () => {
  for (const shipId of [
    "wasp",
    "scout",
    "fighter",
    "corvette",
    "fiddler",
    "future-ship",
  ])
    await assertSucceeds(
      setDoc(ref("pilot", `fires-in-the-sky_pilot_${shipId}`), {
        ...score,
        shipId,
      }),
    );
});
test("a ruleset the rules do not name is not written", async () => {
  for (const challenge of [
    "alpha-1",
    "gravity-1",
    "ion-1",
    "arrival-1",
    "arrival-2",
    "arrival-3",
    "future",
  ]) {
    await assertFails(
      setDoc(ref("pilot", `${challenge}_pilot_fighter`), {
        ...score,
        challenge,
      }),
    );
    await assertFails(setDoc(ref(), { ...score, challenge }));
  }
});
test("rows of an unnamed ruleset stay stored and readable but cannot be raised or deleted", async () => {
  const legacy = {
    initials: "OLD",
    seconds: 42,
    score: 60,
    deathCause: "POWER",
    shipId: "fighter",
    challenge: "arrival-3",
    userId: "pilot",
  };
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(
        context.firestore(),
        "artifacts",
        "void-drift",
        "scores",
        "arrival-3_pilot_fighter",
      ),
      legacy,
    );
  });
  const target = ref("pilot", "arrival-3_pilot_fighter");
  await assertSucceeds(getDoc(target));
  await assertFails(setDoc(target, { ...legacy, score: 90 }));
  await assertFails(deleteDoc(target));
});
test("scores cannot decrease, be overwritten by another owner, or be deleted", async () => {
  await assertSucceeds(setDoc(ref(), score));
  await assertFails(setDoc(ref(), { ...score, score: 50 }));
  await assertFails(setDoc(ref(), score));
  // A longer run whose score fits its time but is lower is not an improvement.
  await assertFails(setDoc(ref(), { ...score, seconds: 50, score: 55 }));
  await assertSucceeds(setDoc(ref(), { ...score, seconds: 40, score: 61 }));
  await assertFails(setDoc(ref("rival"), { ...score, seconds: 99, score: 99 }));
  await assertFails(deleteDoc(ref()));
});
test("reads require authentication and a bounded list query", async () => {
  await assertFails(getDoc(ref("")));
  await assertFails(
    getDoc(ref("pilot", "fires-in-the-sky_pilot_fighter", "other")),
  );
  await assertFails(
    getDocs(
      query(
        collection(
          environment.authenticatedContext("pilot").firestore(),
          "artifacts",
          "void-drift",
          "scores",
        ),
        limit(31),
      ),
    ),
  );
  await assertFails(
    getDocs(
      query(
        collection(
          environment.unauthenticatedContext().firestore(),
          "artifacts",
          "void-drift",
          "scores",
        ),
        limit(30),
      ),
    ),
  );
  await assertFails(
    getDocs(
      collection(
        environment.authenticatedContext("pilot").firestore(),
        "artifacts",
        "void-drift",
        "scores",
      ),
    ),
  );
});

test("each anonymous identity can keep a best on every ship", async () => {
  for (const userId of ["pilot", "rival"]) {
    for (const shipId of ["wasp", "scout", "fighter", "corvette", "fiddler"]) {
      const target = ref(userId, `fires-in-the-sky_${userId}_${shipId}`);
      const current = { ...score, userId, shipId };
      await assertSucceeds(setDoc(target, current));
      await assertSucceeds(
        setDoc(target, { ...current, seconds: 60, score: 90 }),
      );
      await assertFails(setDoc(target, { ...current, seconds: 30, score: 50 }));
    }
  }
});
