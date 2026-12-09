export class Storage {
    db = null;
    async init() { if (!('indexedDB' in window))
        return; try {
        this.db = await new Promise((resolve, reject) => { let r = indexedDB.open('driftvale-worlds', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('chunks'); }; r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    }
    catch (e) {
        console.warn('Storage unavailable', e);
    } }
    async get(store, key) { if (!this.db)
        return null; return new Promise((resolve, reject) => { let r = this.db.transaction(store).objectStore(store).get(key); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }); }
    async save(id, meta, edits, dirty) { if (!this.db)
        throw Error('IndexedDB unavailable'); return new Promise((resolve, reject) => { let tx = this.db.transaction(['meta', 'chunks'], 'readwrite'); tx.objectStore('meta').put(meta, id); tx.objectStore('meta').put(id, 'last'); for (let k of dirty)
        tx.objectStore('chunks').put(edits.get(k) || {}, id + ':' + k); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); }); }
    async edits(id) { let map = new Map(); if (!this.db)
        return map; return new Promise((resolve, reject) => { let req = this.db.transaction('chunks').objectStore('chunks').openCursor(IDBKeyRange.bound(id + ':', id + ':\uffff')); req.onsuccess = () => { let c = req.result; if (c) {
        map.set(String(c.key).slice(id.length + 1), c.value);
        c.continue();
    }
    else
        resolve(map); }; req.onerror = () => reject(req.error); }); }
}
