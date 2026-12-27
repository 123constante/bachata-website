import { afterEach, describe, expect, it, vi } from 'vitest';
import { DANCER_SHAPES } from '../../../api/fixtures';
import type { MyDancerEdit } from '../../../api/types';
import { PhotoFlowError, replacePhoto, type PhotoFlowDeps } from '../photoFlow';

const withPhoto = DANCER_SHAPES.fourFieldComplete.profile as MyDancerEdit;
const photoless = DANCER_SHAPES.nameCityOnly.profile as MyDancerEdit;
const NEW = 'https://img.example/new.jpg';
const blob = new Blob(['x'], { type: 'image/jpeg' });

const rig = (over: Partial<PhotoFlowDeps> = {}) => {
  const order: string[] = [];
  const saved: unknown[] = [];
  const deps: PhotoFlowDeps = {
    upload: async () => { order.push('upload'); return NEW; },
    isSignedIn: async () => true,
    save: async (url, current) => { order.push('save'); saved.push({ avatar_url: url }); return { ...current, avatar_url: url }; },
    deleteOld: async () => { order.push('delete'); },
    log: () => { order.push('log'); },
    ...over,
  };
  return { deps, order, saved };
};

describe('replacePhoto', () => {
  it('replacing: upload -> save -> delete the OLD object, in that order', async () => {
    const { deps, order, saved } = rig();
    const r = await replacePhoto({ owner: 'u1', blob, current: withPhoto }, deps);
    expect(order).toEqual(['upload', 'save', 'delete']);
    expect(saved).toEqual([{ avatar_url: NEW }]);
    expect(r.profile.avatar_url).toBe(NEW);
  });

  it('first photo: upload -> save, nothing to delete', async () => {
    const { deps, order } = rig();
    await replacePhoto({ owner: 'u1', blob, current: photoless }, deps);
    expect(order).toEqual(['upload', 'save']);
  });

  it('deletes the previous URL, never the new one', async () => {
    const deleted: string[] = [];
    const { deps } = rig({ deleteOld: async (u) => { deleted.push(u); } });
    await replacePhoto({ owner: 'u1', blob, current: withPhoto }, deps);
    expect(deleted).toEqual([withPhoto.avatar_url]);
  });

  it('never deletes when the save fails (the person keeps the photo they had)', async () => {
    const { deps, order } = rig({ save: async () => { throw new Error('boom'); } });
    await expect(replacePhoto({ owner: 'u1', blob, current: withPhoto }, deps)).rejects.toMatchObject({ stage: 'save', uploadedUrl: NEW });
    expect(order).toEqual(['upload']);
  });

  it('upload failure: nothing saved, nothing deleted, stage = upload', async () => {
    const { deps, order } = rig({ upload: async () => { throw new Error('net'); } });
    const err = await replacePhoto({ owner: 'u1', blob, current: withPhoto }, deps).catch((e) => e);
    expect(err).toBeInstanceOf(PhotoFlowError);
    expect(err.stage).toBe('upload');
    expect(order).toEqual([]);
  });

  it('retry after a failed save reuses the uploaded URL (no second upload)', async () => {
    const { deps, order } = rig();
    await replacePhoto({ owner: 'u1', blob, current: withPhoto, uploadedUrl: NEW }, deps);
    expect(order).toEqual(['save', 'delete']);
  });

  it('a failed delete is logged and swallowed; the result is still the saved profile', async () => {
    const { deps, order } = rig({ deleteOld: async () => { throw new Error('not_owner'); } });
    const r = await replacePhoto({ owner: 'u1', blob, current: withPhoto }, deps);
    expect(r.profile.avatar_url).toBe(NEW);
    expect(order).toEqual(['upload', 'save', 'log']);
  });

  it('does not delete when the new URL equals the old one', async () => {
    const { deps, order } = rig({ upload: async () => withPhoto.avatar_url as string });
    await replacePhoto({ owner: 'u1', blob, current: withPhoto }, deps);
    expect(order).toEqual(['save']);
  });
});

describe('realPhotoDeps.save sends the one replace-only key', () => {
  it('avatar_url = the new URL, never null, nothing else', async () => {
    const { createFakeBackend } = await import('../../../api/fakeBackend');
    const { setFakeBackend } = await import('../../../api/rpc');
    const { realPhotoDeps } = await import('../photoFlow');
    const backend = createFakeBackend({ shape: 'fourFieldComplete' });
    setFakeBackend(backend);
    try {
      await realPhotoDeps.save(NEW, withPhoto);
      const sent = backend.calls.find((c) => c.fn === 'saveMyDancerProfile');
      expect(sent?.args).toEqual({ avatar_url: NEW });
      expect(backend.current()?.avatar_url).toBe(NEW);
    } finally {
      setFakeBackend(null);
    }
  });
});

describe('every step ends: a server that never answers', () => {
  const never = () => new Promise<never>(() => {});
  afterEach(() => { vi.useRealTimers(); });
  const fail = async (over: Partial<PhotoFlowDeps>, ms: number, onLate?: (l: object) => void) => {
    vi.useFakeTimers();
    const { deps, order } = rig(over);
    const got = replacePhoto({ owner: 'u1', blob, current: withPhoto, onLate }, deps).then((r) => r, (e: PhotoFlowError) => e);
    await vi.advanceTimersByTimeAsync(ms);
    return { r: await got, order };
  };
  it('upload: fails after 60 s as a connection problem, nothing saved; a late address is handed over', async () => {
    let land = (_url: string) => {};
    const onLate = vi.fn();
    const { r, order } = await fail({ upload: () => new Promise((ok) => { land = ok; }) }, 60_000, onLate);
    expect(r).toMatchObject({ stage: 'upload', uploadedUrl: null });
    expect((r as PhotoFlowError).cause).toBeInstanceOf(TypeError);
    land(NEW);
    await vi.advanceTimersByTimeAsync(0);
    expect(onLate).toHaveBeenCalledWith({ url: NEW });
    expect(order).toEqual([]);
  });
  it('save: fails after 20 s with the address kept, the old photo not deleted', async () => {
    const { r, order } = await fail({ save: never }, 20_000);
    expect(r).toMatchObject({ stage: 'save', uploadedUrl: NEW });
    expect(order).toEqual(['upload']);
  });
  it('the account question: fails after 5 s, nothing saved', async () => {
    const { r, order } = await fail({ isSignedIn: never }, 5_000);
    expect(r).toMatchObject({ stage: 'save', uploadedUrl: NEW });
    expect(order).toEqual(['upload']);
  });
  it('deleting the old photo: the save counts, after 5 s at most', async () => {
    const { r, order } = await fail({ deleteOld: never }, 5_000);
    expect(r).toMatchObject({ uploadedUrl: NEW });
    expect(order).toEqual(['upload', 'save', 'log']);
  });
  it('a save that already landed is not sent again, and the old photo still goes', async () => {
    const { deps, order } = rig();
    await replacePhoto({ owner: 'u1', blob, current: withPhoto, uploadedUrl: NEW, savedProfile: { ...withPhoto, avatar_url: NEW } }, deps);
    expect(order).toEqual(['delete']);
  });
});
