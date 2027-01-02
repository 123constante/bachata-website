/** my_profile_missing_v2 / my_profile_finish_save_v2: must_finish, and late replies that never replace newer data. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
import { onFinishSaved, readProfileFinish, saveProfileFinish, type FinishAnswer } from '../profileFinishApi';

const said = (must: unknown, missing: string[] = ['partner'], id: string | null = 'p1') => ({ data: { profile_id: id, missing, values: {}, not_saved: [], must_finish: must }, error: null });
const held = () => { let done: (v: unknown) => void = () => {}; return { promise: new Promise((r) => { done = r; }), done: (v: unknown) => done(v) }; };
beforeEach(() => { rpc.mockReset(); });

describe('must_finish', () => {
  it.each([[true, 'p1', true], [false, 'p1', false], [undefined, 'p1', false], [null, 'p1', false], ['true', 'p1', false], [1, 'p1', false], [true, null, false]])('%s with profile %s reads as %s', async (must, id, want) => {
    rpc.mockResolvedValue(said(must, ['partner'], id));
    expect((await readProfileFinish()).mustFinish).toBe(want);
  });
  it('a read already on its way when the last answer is saved cannot bring the lock back', async () => {
    const slow = held();
    rpc.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(said(false, []));
    const read = readProfileFinish();
    await saveProfileFinish({ a: 1 });
    slow.done(said(true));
    expect(await read).toMatchObject({ mustFinish: false, more: [] });
  });
  it('that holds for the same profile only', async () => {
    const slow = held();
    rpc.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(said(false, [], 'p1'));
    const read = readProfileFinish();
    await saveProfileFinish({ a: 1 });
    slow.done(said(true, ['partner'], 'p2'));
    expect(await read).toMatchObject({ profileId: 'p2', mustFinish: true });
  });
  it('a read asked for after the save is the server\'s own answer', async () => {
    rpc.mockResolvedValueOnce(said(false, [])).mockResolvedValueOnce(said(true));
    await saveProfileFinish({ a: 1 });
    expect((await readProfileFinish()).mustFinish).toBe(true);
  });
  it('two saves, the older one answering last: only the newer one is told', async () => {
    const heard: FinishAnswer[] = [];
    const stop = onFinishSaved((a) => heard.push(a));
    const first = held();
    rpc.mockReturnValueOnce(first.promise).mockResolvedValueOnce(said(false, []));
    const one = saveProfileFinish({ a: 1 });
    await saveProfileFinish({ b: 1 });
    first.done(said(true));
    await one;
    expect(heard.map((a) => a.mustFinish)).toEqual([false]);
    stop();
  });
  it('a failed save tells nobody', async () => {
    const heard = vi.fn();
    const stop = onFinishSaved(heard);
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await expect(saveProfileFinish({ a: 1 })).rejects.toThrow('offline');
    expect(heard).not.toHaveBeenCalled();
    stop();
  });
});
