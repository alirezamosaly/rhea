import { doc, runTransaction, serverTimestamp, increment, getDocFromServer } from 'firebase/firestore';
import { STATS_COLLECTION, ENTRIES_COLLECTION, validCount, interestChange } from './model.js';

export async function setOwnInterest(db, uid, desired) {
  if (typeof uid !== 'string' || !uid || uid.length > 128 || uid.includes('/')) throw new Error('interest/invalid-user');
  const entry = doc(db, ENTRIES_COLLECTION, uid);
  const stats = doc(db, STATS_COLLECTION, 'public');
  // Transactions fail offline; no deferred write queue and no optimistic count.
  let observedActive;
  try { return await runTransaction(db, async transaction => {
    const own = await transaction.get(entry);
    observedActive = own.exists();
    const aggregate = await transaction.get(stats);
    if (!aggregate.exists()) throw new Error('interest/missing-counter');
    if (!validCount(aggregate.data())) throw new Error('interest/invalid-counter');
    const result = interestChange({ active: own.exists(), count: aggregate.data().count }, desired);
    if (!result.changed) return result;
    if (desired) transaction.set(entry, { createdAt: serverTimestamp(), schemaVersion: 1 });
    else transaction.delete(entry);
    transaction.update(stats, { count: increment(desired ? 1 : -1), updatedAt: serverTimestamp() });
    return result;
  }); } catch (error) {
    // A competing request for the same UID may reach the desired state first.
    // Rules can then reject our stale create/delete before an SDK conflict retry.
    // Confirm only a fresh server state, without weakening rules or retrying writes.
    if (error.code !== 'permission-denied' || observedActive === undefined || observedActive === desired) throw error;
    try {
      const own = await getDocFromServer(entry);
      if (own.exists() !== desired) throw error;
      const aggregate = await getDocFromServer(stats);
      if (!aggregate.exists() || !validCount(aggregate.data())) throw error;
      return { active: desired, changed: false, count: aggregate.data().count };
    } catch { throw error; }
  }
}
