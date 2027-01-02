/** Shared food taxonomy and game nutrient accounting. No simulation dependency. */
export const FOOD_TYPES=Object.freeze({
  seed:Object.freeze({kcal:4500,proteinKg:.16,fatKg:.20}),
  root:Object.freeze({kcal:3500,proteinKg:.08,fatKg:.02}),
  meat:Object.freeze({kcal:4500,proteinKg:.45,fatKg:.25}),
  crop:Object.freeze({kcal:3800,proteinKg:.13,fatKg:.06}),
  fish:Object.freeze({kcal:4000,proteinKg:.55,fatKg:.12}),
  driedFish:Object.freeze({kcal:4000,proteinKg:.55,fatKg:.12}),
  driedMeat:Object.freeze({kcal:4500,proteinKg:.45,fatKg:.25})
});
export const FOOD_KEYS=['seed','root','meat','crop'];
export const SETTLEMENT_FOOD_KEYS=[...FOOD_KEYS,'fish','driedFish','driedMeat'];
export const foodKeys=e=>e.settlement?SETTLEMENT_FOOD_KEYS:FOOD_KEYS;
