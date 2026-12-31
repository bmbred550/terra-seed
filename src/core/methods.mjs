/** Phase G2 registry: what a method is, what it builds on, how it is
 * organized. Data only. Evidence, experiments and physical effects live with the
 * systems that own them; an entry here never grants anything by itself. */
export const METHODS=Object.freeze({
  cultivation:Object.freeze({label:'Cultivation',category:'food production',requires:Object.freeze([]),expanded:false}),
  'woven-storage':Object.freeze({label:'Woven storage',category:'craft',requires:Object.freeze([]),expanded:false}),
  'close-sowing':Object.freeze({label:'Close sowing',category:'food production',requires:Object.freeze(['cultivation']),expanded:true}),
  'root-pit':Object.freeze({label:'Root pits',category:'craft',requires:Object.freeze(['woven-storage']),expanded:true}),
  'wild-tending':Object.freeze({label:'Wild plant tending',category:'food production',requires:Object.freeze([]),expanded:true})
});
/** Illustrative game parameters, not archaeological or agronomic calibration. */
export const CRAFT_RULES=Object.freeze({
  // Close sowing: more real seed on the same ground. Yield still comes only from
  // the unchanged crop growth equation.
  closeSeedKgM2:.008,closeSowHoursFactor:1.15,closePracticeHours:20,closeBaselineM2:500,closeRetryDays:3*365,closeTrialMinM2:50,closeTrialMaxM2:300,
  closeYieldRatio:1.25,freshFoodDays:4,reviewHours:1,
  // Lined pits protect roots already in the camp store; they add no capacity.
  pitStudyDays:30,pitStudyHours:20,pitCapacityKg:8,pitFiberKg:1,pitHours:5,pitRootSpoilage:.004,openRootSpoilage:.012,
  pitTrialMinDays:30,pitTrialMaxDays:240,pitTrialKgDays:20,pitLossRatio:.5,
  // Tending: cut crowded old growth of wild food plants back to litter outside the
  // growing season. Regrowth comes only from the unchanged plant growth equation,
  // in which crowded stands add little. People bother once wild food looks short.
  tendStudyDays:120,tendStudySpan:730,wildCrowdedKgM2:.027,tendKeepFraction:.6,tendKgHour:20,tendMaxHours:4,tendEveryDays:300,
  tendSeasonStart:300,tendSeasonEnd:60,tendWorryYears:3,tendMinCutKg:20,
  tendTrialDays:240,tendTrialMaxDays:400,tendVisits:3,tendVisitGapDays:60,tendVisitHours:.5,tendGrowthRatio:1.2,
  // Fiber goods wear out, so a craft has to be kept in practice.
  binLifeDays:6*365,pitLifeDays:3*365,
  // Lessons: a practised teacher gets more across in the same paid hour.
  teacherBonus:.5,interestThreshold:.35,safeHolders:3,holderAge:65,maxLessonGapDays:4
});
export const methodIds=expanded=>Object.keys(METHODS).filter(id=>expanded||!METHODS[id].expanded);
