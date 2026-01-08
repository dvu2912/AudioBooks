import { Project, Segment } from "../types";

// DB Configuration
const DB_NAME = 'AudioBookCreatorDB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => reject("DB Error");

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };
  });
};

// Helper to strip non-cloneable data (like ObjectURLs) before saving
const sanitizeProject = (project: Project): Project => {
  return {
    ...project,
    segments: project.segments.map(s => ({
      ...s,
      audioUrl: undefined, // Don't save URL, it expires
      // We COULD save pcmData but it consumes huge space. 
      // For this demo, let's NOT save large binary data to keep it light.
      // Or we can save it if we want persistent cache.
      pcmData: undefined 
    }))
  };
};

export const saveProject = async (project: Project): Promise<void> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.put(sanitizeProject(project));
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
  });
};

export const loadProjects = async (): Promise<Project[]> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const request = store.getAll();
  
  return new Promise((resolve) => {
    request.onsuccess = () => {
      // Sort by modified desc
      const projects = request.result as Project[];
      projects.sort((a, b) => b.lastModified - a.lastModified);
      resolve(projects);
    };
  });
};

export const deleteProject = async (id: string): Promise<void> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.delete(id);
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
  });
};