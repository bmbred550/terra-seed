import {serialize,deserialize} from './world.mjs';
export const SAVE_KEY='terra-seed.world.v1';
export function saveWorld(store,state){store.setItem(SAVE_KEY,serialize(state));}
export function loadWorld(store){const json=store.getItem(SAVE_KEY);return json===null?null:deserialize(json);}
