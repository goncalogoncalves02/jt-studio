import { useEffect, useRef, useState } from 'react';
import { adminFetch } from './api.js';
import { preserveEditorDraft, sessionEpoch, subscribeSession } from './session.js';
import { AutosaveController } from './autosave.js';
import { referencedDraftMediaIds } from '../blog/content-validate.js';

export function draftFields(post = {}) {
  return {
    title: post.title ?? '',
    slug: post.slug ?? '',
    excerpt: post.excerpt ?? '',
    document: post.document ?? { type: 'doc', content: [] },
    coverMediaId: post.coverMediaId ?? null,
    serviceId: post.serviceId ?? null,
  };
}

export function useEditorDraft(initialPost, epoch, onSaved, recoveredDraft, recoveredRevision, onRecoveryRestored, mediaRef) {
  const originalPost = recoveredDraft && initialPost ? { ...initialPost, revision: recoveredRevision } : initialPost;
  const [post, setPost] = useState(originalPost);
  const [draft, setDraft] = useState(() => ({ ...draftFields(initialPost ?? undefined), ...recoveredDraft }));
  const [saveState, setSaveState] = useState(recoveredDraft ? 'pending' : 'idle');
  const saveStateRef = useRef(saveState);
  const [saveError, setSaveError] = useState(null);
  const draftRef = useRef(draft);
  const postRef = useRef(originalPost);
  const controller = useRef(null);
  saveStateRef.current = saveState;

  useEffect(() => {
    const autosave = new AutosaveController({
      onState(state, error) {
        if (epoch !== sessionEpoch()) return;
        saveStateRef.current = state;
        setSaveState(state);
        setSaveError(error?.code ?? null);
      },
      async save(fields) {
        const previous = postRef.current;
        const result = await adminFetch('/api/admin/posts', {
          method: 'PUT',
          body: {
            post: previous?.id ? { ...fields, id: previous.id } : fields,
            expectedRevision: previous?.revision ?? 0,
          },
        }, { epoch });
        if (epoch !== sessionEpoch() || controller.current !== autosave) return;
        const saved = result.post;
        postRef.current = saved;
        setPost(saved);
        onSaved(saved);
      },
    });
    if (recoveredDraft) autosave.restore({ ...draftRef.current });
    controller.current = autosave;
    if (recoveredDraft) onRecoveryRestored?.();
    const unsubscribe = subscribeSession(({ reason }) => {
      if ((reason === 'reauth-required' || reason === 'login') && ['pending', 'saving', 'error', 'conflict'].includes(saveStateRef.current)) {
        const referenced = referencedDraftMediaIds(draftRef.current);
        const media = [...(mediaRef?.current?.values?.() ?? [])]
          .filter(({ id }) => referenced.has(id)).map(({ id, variants }) => ({ id, variants }));
        preserveEditorDraft(draftRef.current, postRef.current?.id, postRef.current?.revision, media);
      }
      autosave.dispose();
    });
    return () => {
      unsubscribe();
      autosave.dispose();
      controller.current = null;
    };
  }, [epoch, onSaved, recoveredDraft, onRecoveryRestored, mediaRef]);

  function update(fields) {
    if (epoch !== sessionEpoch()) return;
    const next = { ...draftRef.current, ...fields };
    draftRef.current = next;
    setDraft(next);
    controller.current?.change(next);
  }

  async function markReady(action) {
    if (!await controller.current?.flush() || !postRef.current?.id) return false;
    const current = postRef.current;
    const result = await adminFetch('/api/admin/posts', {
      method: 'POST',
      body: { postId: current.id, expectedRevision: current.revision, action },
    }, { epoch });
    if (epoch !== sessionEpoch()) return false;
    postRef.current = result.post;
    setPost(result.post);
    onSaved(result.post);
    return true;
  }

  async function retryWithRevision(reviewedPost) {
    if (reviewedPost) {
      const latest = await readRemote();
      if (latest.revision !== reviewedPost.revision) return latest;
      postRef.current = latest;
      setPost(latest);
      if (latest.firstConfirmedAt && draftRef.current.slug !== latest.slug) update({ slug: latest.slug });
    }
    await controller.current?.retry();
    return null;
  }

  async function readRemote() {
    const { post: remote } = await adminFetch('/api/admin/posts?id=' + encodeURIComponent(postRef.current.id), {}, { epoch });
    return remote;
  }

  return {
    post, draft, saveState, saveError, update, markReady, readRemote, retryWithRevision,
    saveNow: () => controller.current?.flush() ?? Promise.resolve(false),
  };
}
