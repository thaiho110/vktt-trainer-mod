// =========================================================================
//  TRAINER - FEATURE LIST
//  Each feature = one panel. Shape:
//    { id, title, actions?: { name: handler(env, arg) }, boot?(tt, mod), ready?(tt, mod), mount(el, tt) }
//  Order here = order in the floating "Mod" button. Add a feature: write the file, list it here.
// =========================================================================
import resources from './resources.js';
import stats from './stats.js';
import cultivation from './cultivation.js';
import birth from './birth.js';
import spiritRoot from './spirit_root.js';
import constitution from './constitution.js';
import intent from './intent.js';
import meridian from './meridian.js';
import fire from './fire.js';
import items from './items.js';
import storage from './storage.js';
import godItems from './god_items.js';
import buffItems from './buff_items.js';
import waterItems from './water_items.js';
import maDao from './ma_dao.js';
import affinity from './affinity.js';
import offspring from './offspring.js';
import familiar from './familiar.js';
import npcLifespan from './npc_lifespan.js';
import npcEdit from './npc_edit.js';
import snapshot from './snapshot.js';
import minigames from './minigames.js';
import update from './update.js';
import popout, { setFeatureList } from './popout.js';

export const FEATURES = Object.freeze([
  popout,
  resources,
  stats,
  cultivation,
  birth,
  spiritRoot,
  constitution,
  intent,
  meridian,
  fire,
  items,
  storage,
  godItems,
  buffItems,
  waterItems,
  maDao,
  affinity,
  offspring,
  familiar,
  npcLifespan,
  npcEdit,
  snapshot,
  minigames,
  update,
]);
setFeatureList(FEATURES);
