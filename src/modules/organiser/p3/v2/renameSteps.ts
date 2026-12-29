import { allItems, buildDays, programCommand, programmeOff, validateTree } from '@/modules/organiser/events/programmeSeriesModel';
import { seriesTree } from '@/modules/organiser/p3/data/sessions';
import { upsertCommand } from '@/modules/organiser/shared/seriesCommands';
import type { EventWorkspace } from '@/modules/organiser/shared/seriesModel';
import type { StepBefore, WriteStep } from './editorModel';

/**
 * The save for a new event name. A class or party still titled with the OLD event name is renamed with it
 * (a title of its own stays): both go in one all-or-nothing call, with one Undo.
 */
export function renameSteps(ws: EventWorkspace, name: string, part: string): { steps: WriteStep[]; before: StepBefore[] } {
  const s = ws.series;
  const old = (s.name ?? '').trim();
  const nameStep: WriteStep = { part, target: 'series', id: s.id, version: s.version, command: upsertCommand({ name }), order: 1 };
  const only = { steps: [nameStep], before: [{ name: s.name ?? '' }] };
  if (!old || programmeOff({ format: s.format, lifecycle: s.lifecycle_status ?? '', canEdit: true })) return only;
  const tree = seriesTree(ws);
  const keys = new Set(allItems(tree).filter((it) => it.title.trim() === old).map((it) => it.key));
  if (!keys.size) return only;
  const next = {
    days: tree.days.map((d) => ({ ...d, sections: d.sections.map((sec) => ({ ...sec, items: sec.items.map((it) => (keys.has(it.key) ? { ...it, title: name } : it)) })) })),
  };
  const command = validateTree(next, tree).some((p) => keys.has(p.key)) ? null : programCommand(next, tree);
  if (!command) return only;
  const blockStep: WriteStep = { part, target: 'series', id: s.id, version: s.version, command, order: 1, together: true };
  return { steps: [{ ...nameStep, together: true }, blockStep], before: [...only.before, { days: buildDays(tree) }] };
}
