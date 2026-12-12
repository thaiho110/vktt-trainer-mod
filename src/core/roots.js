// =========================================================================
//  TRAINER - Set linh căn and / or thể chất in one go (inside an action), then rebuild the grid once.
// =========================================================================
import { gameModule } from './helper.js';
import { allowedElements, describeSpiritRoot } from './spirit_root.js';
import { describeConstitution } from './constitution.js';
import { rebuildGrid, rebuildSummary } from './meridian.js';

// arg: { pham?, he?, theChat?, fill? }. Returns the life-log line, or undefined when nothing changed.
export function applyRoots(actEnv, n, arg) {
  if (!n) return undefined;
  // Validate everything before touching the character (a throw here leaves it unchanged).
  if (arg.theChat && !actEnv.content.theChat.get(arg.theChat)) throw new Error('unknown thể chất ' + arg.theChat);
  if (arg.pham) {
    const lc = gameModule('core/character/linh_can');
    if (!lc) throw new Error('missing core/character/linh_can');
    if (!actEnv.content.linhCan.get('linh_can.' + arg.pham)) throw new Error('unknown linh căn ' + arg.pham);
    lc.linhCanDef(actEnv.content, arg.pham); // throws on an invalid quality
  }
  const parts = [];
  if (arg.theChat) {
    n.theChat = arg.theChat;
    parts.push('thể chất ' + describeConstitution(n));
  }
  if (arg.pham) {
    // An element the quality can't draw would get no grid cells at all, so drop it.
    const allowed = allowedElements(arg.pham);
    n.linhCan = { he: (arg.he || []).filter((e) => allowed.includes(e)), pham: arg.pham };
    parts.push('linh căn ' + describeSpiritRoot(n));
  }
  if (!parts.length) return undefined;
  const r = rebuildGrid(actEnv, n, { fill: !!arg.fill });
  return 'Trainer · Đổi ' + parts.join(', ') + rebuildSummary(r);
}
