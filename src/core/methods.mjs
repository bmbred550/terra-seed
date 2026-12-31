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
  closeSeedKgM2:.008,closeSowHoursFactor:1.15,closePracticeHours:20,closeOwnSeasons:2,closeTrialMinM2:50,closeTrialMaxM2:300,
  closeTrialSeasons:2,closeTrialMaxDays:4*365,closeLooks:2,closeLookGapDays:21,closeReviewDays:60,closeYieldRatio:1.25,closeKeepRatio:1.05,freshFoodDays:4,
  // Lined pits protect roots already in the camp store; they add no capacity.
  pitStudyDays:30,pitStudyHours:20,pitCapacityKg:8,pitFiberKg:1,pitHours:5,pitRootSpoilage:.004,openRootSpoilage:.012,
  pitLooks:4,pitLookGapDays:10,pitLookKgDays:10,pitTrialMaxDays:365,pitLossRatio:.5,pitNoGainRatio:.9,
  // Tending: cut crowded old growth of wild food plants back to litter outside the
  // growing season. Regrowth comes only from the unchanged plant growth equation,
  // in which crowded stands add little. People bother once wild food looks short.
  tendStudyDays:120,tendStudySpan:730,tendKeepFraction:.6,tendKgHour:20,tendMaxHours:4,tendEveryDays:300,
  tendSeasonStart:300,tendSeasonEnd:60,tendWorryYears:3,tendMinCutKg:20,tendClearDays:40,
  tendLookStart:90,tendLookEnd:300,tendLooks:3,tendLookGapDays:45,tendTrialYears:2,tendTrialMaxDays:3*365,tendGrowthRatio:1.2,
  // What a day of weather and trampling removes from signs of new growth.
  traceFade:.005,
  lookHours:.5,reviewHours:1,
  // After a disappointing or unclear test the camp waits before trying again.
  retryFailedDays:3*365,retryUnclearDays:365,
  // Opinion of a method, -1 to 1, apart from knowing how. Fades over years.
  beliefHalfDays:3650,beliefTrial:.6,beliefUnclear:.1,beliefUse:.1,beliefFromTeacher:.5,doubt:-.25,
  // New crafts start slower than a practised hand, not merely without a bonus.
  noviceFactor:.75,craftSkillGain:.4,
  // Fiber goods wear out, so a craft has to be kept in practice.
  binLifeDays:6*365,pitLifeDays:3*365,
  // Lessons: how clearly someone explains depends on the person and on hours spent
  // teaching, never on how good they are at the work. Averages about one.
  clarityMin:.75,clarityAptitude:.25,clarityExperience:.25,clarityHalfHours:60,
  practitionerHours:4,craftTeacherHours:16,
  interestThreshold:.35,safeHolders:3,holderAge:65,maxLessonGapDays:4
});
/** How wild food plants answer to crowding and digging in G2 worlds. Set from field
 * studies, not from trial outcomes; see docs/PLANT_REGROWTH.md for the sources.
 * peakShare caps growth per ground at this share of r × K (a plain logistic peaks
 * at .25), so opening a crowded stand adds about a third, not double. digLoss is
 * the share of plants lost when every root of an undug stand is dug once, and
 * rootsPerPlant is the kg of roots such a stand holds per kg of plants. */
export const WILD_PLANTS=Object.freeze({peakShare:.155,digLoss:.4,rootsPerPlant:.32});
export const methodIds=expanded=>Object.keys(METHODS).filter(id=>expanded||!METHODS[id].expanded);
