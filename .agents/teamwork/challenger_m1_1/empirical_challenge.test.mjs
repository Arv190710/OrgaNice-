import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

describe('Empirical Challenge 1: Malformed & Corrupted LocalStorage Recovery', () => {
  const initialData = {
    counter: 10,
    journals: [{ id: 'j-1', title: 'Initial Journal' }],
    customTags: ['tech', 'ai'],
    _hasHydrated: false,
  };

  function createMockStore(storageMock) {
    return create(
      persist(
        (set) => ({
          ...initialData,
          increment: () => set((s) => ({ counter: s.counter + 1 })),
          addTag: (tag) => set((s) => ({ customTags: [...s.customTags, tag] })),
          setHasHydrated: (h) => set({ _hasHydrated: h }),
        }),
        {
          name: 'organice-test-storage',
          storage: createJSONStorage(() => storageMock),
          merge: (persistedState, currentState) => ({
            ...currentState,
            ...(persistedState || {}),
            journals: persistedState?.journals ?? currentState.journals ?? [],
            customTags: persistedState?.customTags ?? currentState.customTags ?? [],
          }),
          onRehydrateStorage: () => (state, error) => {
            if (!error && state) {
              state.setHasHydrated(true);
            }
          },
        }
      )
    );
  }

  test('1.1. Truncated JSON string in storage recovers to initial state without throwing', () => {
    const memory = new Map();
    memory.set('organice-test-storage', '{"state":{"counter":99,"journals":[{"id":"j-2"'); // truncated

    const storageMock = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    };

    let store;
    assert.doesNotThrow(() => {
      store = createMockStore(storageMock);
    }, 'Store creation must not throw when storage contains truncated JSON');

    const state = store.getState();
    assert.equal(state.counter, 10, 'Must fall back to default counter value');
    assert.equal(state.journals.length, 1, 'Must fall back to initial journals');
  });

  test('1.2. Complete garbage binary/string in storage recovers gracefully', () => {
    const memory = new Map();
    memory.set('organice-test-storage', '\x00\x01\x02\xFF\xFE__INVALID_CORRUPT_BLOB__!!!');

    const storageMock = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    };

    let store;
    assert.doesNotThrow(() => {
      store = createMockStore(storageMock);
    });

    assert.equal(store.getState().counter, 10);
  });

  test('1.3. Subsequent state mutation overwrites corrupted storage with valid JSON', () => {
    const memory = new Map();
    memory.set('organice-test-storage', 'CORRUPTED_JSON_VALUE');

    const storageMock = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    };

    const store = createMockStore(storageMock);
    // User performs an action
    store.getState().increment();

    assert.equal(store.getState().counter, 11);
    const updatedStorageStr = memory.get('organice-test-storage');
    assert.ok(updatedStorageStr, 'Storage should be updated');

    // Verify storage now parses as valid JSON
    let parsed;
    assert.doesNotThrow(() => {
      parsed = JSON.parse(updatedStorageStr);
    }, 'Overwritten storage must be valid JSON');
    assert.equal(parsed.state.counter, 11);
  });

  test('1.4. Valid JSON with null state or corrupted types merges safely', () => {
    const memory = new Map();
    memory.set('organice-test-storage', JSON.stringify({ state: { journals: null, customTags: null } }));

    const storageMock = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    };

    const store = createMockStore(storageMock);
    const state = store.getState();
    assert.ok(Array.isArray(state.journals), 'journals must safely default to array');
    assert.ok(Array.isArray(state.customTags), 'customTags must safely default to array');
  });
});

describe('Empirical Challenge 2: Storage Quota Exceeded (QuotaExceededError)', () => {
  test('2.1. Unwrapped window.localStorage throws on QuotaExceededError during mutation', () => {
    const memory = new Map();
    const quotaErrorStorage = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: () => {
        const err = new Error('QuotaExceededError: DOMException - storage quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: (k) => memory.delete(k),
    };

    const store = create(
      persist(
        (set) => ({
          profileName: 'Initial Name',
          updateProfile: (name) => set({ profileName: name }),
        }),
        {
          name: 'quota-test-store',
          storage: createJSONStorage(() => quotaErrorStorage),
        }
      )
    );

    // Assert that without a safe wrapper, calling a mutation action throws QuotaExceededError
    assert.throws(
      () => {
        store.getState().updateProfile('New Name');
      },
      (err) => {
        return err.name === 'QuotaExceededError';
      },
      'Unwrapped setItem propagates QuotaExceededError to mutation caller'
    );
  });

  test('2.2. Resilient storage wrapper catches QuotaExceededError and prevents UI crash', () => {
    const memory = new Map();
    let writeErrorWarning = null;

    // A resilient storage wrapper wraps setItem in try/catch
    const resilientStorage = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => {
        try {
          const err = new Error('QuotaExceededError: DOMException - storage quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        } catch (e) {
          writeErrorWarning = e.message;
        }
      },
      removeItem: (k) => memory.delete(k),
    };

    const store = create(
      persist(
        (set) => ({
          profileName: 'Initial Name',
          updateProfile: (name) => set({ profileName: name }),
        }),
        {
          name: 'resilient-test-store',
          storage: createJSONStorage(() => resilientStorage),
        }
      )
    );

    assert.doesNotThrow(() => {
      store.getState().updateProfile('New Name');
    }, 'Resilient storage wrapper prevents mutation crash');

    assert.equal(store.getState().profileName, 'New Name', 'In-memory state still updates');
    assert.ok(writeErrorWarning.includes('QuotaExceededError'));
  });
});

describe('Empirical Challenge 3: FileUpload Boundaries & Extreme Media', () => {
  // Test sizing calculation function (identical to FileUpload logic)
  function calculateDimensions(width, height, maxDimension = 1200) {
    let w = width;
    let h = height;
    if (w > maxDimension || h > maxDimension) {
      if (w > h) {
        h = Math.round((height * maxDimension) / width);
        w = maxDimension;
      } else {
        w = Math.round((width * maxDimension) / height);
        h = maxDimension;
      }
    }
    return { width: w, height: h };
  }

  // Test validation pipeline
  function validateUpload(file, options = {}) {
    const { maxSizeMB = 5, accept = 'image/jpeg,image/png,image/webp,application/pdf' } = options;

    const maxBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        valid: false,
        error: `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds ${maxSizeMB}MB limit.`,
      };
    }

    if (accept && accept !== '*') {
      const acceptedTypes = accept.split(',').map((t) => t.trim().toLowerCase());
      const fileType = file.type.toLowerCase();
      const fileExt = `.${file.name.split('.').pop()?.toLowerCase()}`;
      const isMimeMatch = acceptedTypes.some((type) => {
        if (type.startsWith('.')) return type === fileExt;
        if (type.endsWith('/*')) return fileType.startsWith(type.replace('/*', ''));
        return type === fileType;
      });

      if (!isMimeMatch) {
        return {
          valid: false,
          error: `Unsupported format. Please upload: ${accept.replace(/,/g, ', ')}.`,
        };
      }
    }

    return { valid: true, error: null };
  }

  test('3.1. 20MB image file is rejected by size validation without reading or crashing', () => {
    const file20MB = {
      name: 'massive_photo.jpg',
      size: 20 * 1024 * 1024,
      type: 'image/jpeg',
    };

    const result = validateUpload(file20MB, { maxSizeMB: 5 });
    assert.equal(result.valid, false);
    assert.ok(result.error.includes('exceeds 5MB limit'));
  });

  test('3.2. Extreme 8000x6000px image dimensions are correctly clamped to max 1200x900px bound', () => {
    const dimensions = calculateDimensions(8000, 6000, 1200);
    assert.equal(dimensions.width, 1200);
    assert.equal(dimensions.height, 900);

    const verticalExtreme = calculateDimensions(6000, 8000, 1200);
    assert.equal(verticalExtreme.width, 900);
    assert.equal(verticalExtreme.height, 1200);
  });

  test('3.3. Non-image malicious or invalid files (.exe, .zip, .sh) are rejected by MIME validation', () => {
    const exeFile = { name: 'trojan.exe', size: 50000, type: 'application/x-msdownload' };
    const zipFile = { name: 'archive.zip', size: 100000, type: 'application/zip' };
    const shFile = { name: 'script.sh', size: 2000, type: 'text/x-sh' };

    assert.equal(validateUpload(exeFile).valid, false);
    assert.equal(validateUpload(zipFile).valid, false);
    assert.equal(validateUpload(shFile).valid, false);
  });

  test('3.4. PDF documents pass validation and are recognized as document pass-through', () => {
    const pdfFile = { name: 'verification_letter.pdf', size: 1024 * 1024, type: 'application/pdf' };
    const validation = validateUpload(pdfFile);
    assert.equal(validation.valid, true);

    const isImage = pdfFile.type.startsWith('image/');
    assert.equal(isImage, false, 'PDF must bypass canvas downscaling');
  });
});

describe('Empirical Challenge 4: SSR Environment & Storage Access Safety', () => {
  test('4.1. In standard Node.js SSR (window is undefined), getSafeLocalStorage returns working no-op storage', () => {
    const getSafeLocalStorage = () => {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
      return {
        getItem: (_key) => null,
        setItem: (_key, _value) => {},
        removeItem: (_key) => {},
      };
    };

    assert.equal(typeof window, 'undefined');
    const storage = getSafeLocalStorage();
    assert.equal(storage.getItem('any-key'), null);
    assert.doesNotThrow(() => storage.setItem('any-key', 'value'));
    assert.doesNotThrow(() => storage.removeItem('any-key'));
  });

  test('4.2. Unhandled window.localStorage SecurityError in restricted environments causes crash', () => {
    // Simulate browser window where localStorage property access throws
    const mockWindow = {};
    Object.defineProperty(mockWindow, 'localStorage', {
      get() {
        const err = new Error('SecurityError: Access is denied for this document');
        err.name = 'SecurityError';
        throw err;
      },
    });

    // The vulnerable pattern currently in store.ts:
    const vulnerableGetStorage = (win) => {
      if (typeof win !== 'undefined' && win.localStorage) {
        return win.localStorage;
      }
      return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    };

    // The defensive pattern with try/catch:
    const defensiveGetStorage = (win) => {
      try {
        if (typeof win !== 'undefined' && win.localStorage) {
          return win.localStorage;
        }
      } catch {
        // Fall back to memory storage
      }
      return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    };

    assert.throws(
      () => vulnerableGetStorage(mockWindow),
      (err) => err.name === 'SecurityError',
      'Vulnerable check crashes when window.localStorage throws SecurityError'
    );

    assert.doesNotThrow(() => {
      const safe = defensiveGetStorage(mockWindow);
      assert.equal(safe.getItem('test'), null);
    }, 'Defensive check safely catches SecurityError and returns fallback storage');
  });
});
