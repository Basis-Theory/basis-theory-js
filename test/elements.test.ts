import { Chance } from 'chance';
import type { BasisTheory as BasisTheoryType } from '@/BasisTheory';
import type { BasisTheoryElementsInternal } from '@/types/elements';
import { describeif } from './setup/utils';

describe('Elements', () => {
  const chance = new Chance();
  let BasisTheory: typeof BasisTheoryType;

  const loadModule = (): void => {
    jest.resetModules();
    ({ BasisTheory } = require('../src'));
  };

  beforeEach(() => {
    loadModule();

    if (typeof window === 'object') {
      delete window.BasisTheoryElements;
    }
  });

  test('should not load elements with default options', async () => {
    const bt = await new BasisTheory().init('');

    expect(() => {
      // eslint-disable-next-line no-unused-expressions
      ((bt as unknown) as { elements: unknown }).elements;
    }).toThrow('BasisTheory has not yet been properly initialized.');
  });

  test('should not load elements with elements=false', async () => {
    const bt = await new BasisTheory().init('', { elements: false });

    expect(() => {
      // eslint-disable-next-line no-unused-expressions
      ((bt as unknown) as { elements: unknown }).elements;
    }).toThrow('BasisTheory has not yet been properly initialized.');
  });

  describeif(typeof window !== 'object')('in a windowless environment', () => {
    test('should not load elements', () => {
      expect(() =>
        new BasisTheory().init('', {
          elements: true,
        })
      ).rejects.toThrow(
        'Tried to load BasisTheoryElements in a non-DOM environment.'
      );
    });
  });

  describeif(typeof window === 'object')('in a window environment', () => {
    test('should throw error for invalid base elements url', async () => {
      const bt = new BasisTheory();

      await expect(() =>
        bt.init(chance.string(), {
          elements: true,
          elementsBaseUrl: chance.string(),
        })
      ).rejects.toThrow('Invalid format for the given Elements base url.');
    });

    test('should throw error for invalid client elements url', async () => {
      const bt = new BasisTheory();

      await expect(() =>
        bt.init(chance.string(), {
          elements: true,
          elementsClientUrl: chance.string(),
          disableTelemetry: true,
        })
      ).rejects.toThrow('Invalid format for the given Elements client url.');
    });

    test('should resolve with a valid base elements url', () => {
      const bt = new BasisTheory();
      const validUrl = chance.url({ protocol: 'https' });

      expect(
        bt.init(chance.string(), {
          elements: true,
          elementsBaseUrl: validUrl,
        })
        // eslint-disable-next-line jest/no-restricted-matchers
      ).resolves.toBe(bt);
    });

    test('should resolve with a valid client elements url', () => {
      const bt = new BasisTheory();
      const validUrl = chance.url({ protocol: 'https' });

      expect(
        bt.init(chance.string(), {
          elements: true,
          elementsClientUrl: validUrl,
        })
        // eslint-disable-next-line jest/no-restricted-matchers
      ).resolves.toBe(bt);
    });

    test('should initialize BasisTheoryElements with useNgApi and useSameOriginApi false if not specified', async () => {
      let loadElements: () => unknown = jest.fn();

      jest.isolateModules(() => {
        ({ loadElements } = require('../src/elements'));
      });

      const expectedElements = ({
        init: jest.fn(),
      } as unknown) as BasisTheoryType;

      window.BasisTheoryElements = (expectedElements as unknown) as BasisTheoryElementsInternal;
      expect(await loadElements()).toBe(expectedElements);
      const baseUrl = chance.url({
        protocol: 'https',
        path: '',
      });

      await new BasisTheory().init('', {
        elements: true,
        elementsBaseUrl: baseUrl,
      });

      expect(expectedElements.init).toHaveBeenCalledWith(
        '',
        baseUrl.replace(/\/$/u, ''),
        false,
        false,
        false,
        false
      );
    });

    test('should initialize BasisTheoryElements with specified useNgApi and useSameOriginApi params', async () => {
      let loadElements: () => unknown = jest.fn();

      jest.isolateModules(() => {
        ({ loadElements } = require('../src/elements'));
      });

      const expectedElements = ({
        init: jest.fn(),
      } as unknown) as BasisTheoryType;

      window.BasisTheoryElements = (expectedElements as unknown) as BasisTheoryElementsInternal;
      expect(await loadElements()).toBe(expectedElements);
      const baseUrl = chance.url({
        protocol: 'https',
        path: '',
      });
      const useNgApi = chance.bool();
      const useSameOriginApi = chance.bool();

      await new BasisTheory().init('', {
        elements: true,
        elementsBaseUrl: baseUrl,
        elementsUseNgApi: useNgApi,
        elementsUseSameOriginApi: useSameOriginApi,
      });

      expect(expectedElements.init).toHaveBeenCalledWith(
        '',
        baseUrl.replace(/\/$/u, ''),
        useNgApi,
        useSameOriginApi,
        false,
        false
      );
    });

    test('should resolve to previously initialized BasisTheoryElements', async () => {
      let loadElements: () => unknown = jest.fn();

      jest.isolateModules(() => {
        ({ loadElements } = require('../src/elements'));
      });

      const expectedElements = ({
        init: jest.fn(),
      } as unknown) as BasisTheoryType;

      window.BasisTheoryElements = (expectedElements as unknown) as BasisTheoryElementsInternal;
      expect(await loadElements()).toBe(expectedElements);

      const baseUrl = chance.url({
        protocol: 'https',
        path: '',
      });

      await new BasisTheory().init('', {
        elements: true,
        elementsBaseUrl: baseUrl,
      });

      expect(expectedElements.init).toHaveBeenCalledWith(
        '',
        baseUrl.replace(/\/$/u, ''),
        false,
        false,
        false,
        false
      );
    });

    test('should reject if load elements throws error', () => {
      const message = 'load error';

      jest.mock('../src/elements/script', () => ({
        findScript: (): void => {
          throw new Error(message);
        },
      }));

      loadModule();

      expect(new BasisTheory().init('', { elements: true })).rejects.toThrow(
        message
      );
    });

    describe('with a previously loaded script', () => {
      let addEventListener: jest.Mock<void>;
      let loadCallback: () => void;
      let errorCallback: (event?: unknown) => Promise<void>;
      let remove: jest.Mock;
      let injectScript: jest.Mock;

      beforeEach(() => {
        remove = jest.fn();
        injectScript = jest.fn(() => ({ addEventListener }));
        jest.mock('../src/elements/script', () => ({
          findScript: (): unknown => ({
            addEventListener,
            remove,
          }),
          injectScript,
        }));

        addEventListener = jest.fn((event: string, callback: () => void) => {
          if (event === 'load') {
            loadCallback = callback;
          } else if (event === 'error') {
            errorCallback = callback as typeof errorCallback;
          }
        });

        loadModule();
      });

      test('should resolve successfully', async () => {
        const promise = new BasisTheory().init('', { elements: true });

        // eslint-disable-next-line jest/prefer-strict-equal
        expect(addEventListener.mock.calls[0]).toEqual([
          'load',
          expect.any(Function),
        ]);
        // eslint-disable-next-line jest/prefer-strict-equal
        expect(addEventListener.mock.calls[1]).toEqual([
          'error',
          expect.any(Function),
        ]);

        window.BasisTheoryElements = ({
          init: jest.fn(),
        } as unknown) as BasisTheoryElementsInternal;

        loadCallback();
        expect(await promise).toBeDefined();
      });

      test('should reject when Elements can not load in window', async () => {
        const promise = new BasisTheory().init('', { elements: true });

        loadCallback();
        await expect(promise).rejects.toThrow(
          'Basis Theory Elements did not load properly. Check network tab for more details.'
        );
      });

      test('should report a script removal failure without leaking its details', async () => {
        remove.mockImplementation(() => {
          throw new Error('DOM removal failed');
        });
        const promise = new BasisTheory().init('', { elements: true });

        await errorCallback();
        await expect(promise).rejects.toThrow(
          'Unable to load the Elements script. This may be due to network restrictions or browser extensions like ad blockers interfering with script loading. Check browser settings or network connection and try again.'
        );
        expect(remove).toHaveBeenCalledTimes(1);
        expect(injectScript).not.toHaveBeenCalled();
      });

      test('should propagate an error thrown during reinjection', async () => {
        const message = chance.string();

        injectScript.mockImplementation(() => {
          throw new Error(message);
        });
        const promise = new BasisTheory().init('', { elements: true });

        await errorCallback({ error: new Error('first load failed') });
        await expect(promise).rejects.toThrow(message);
        expect(remove).toHaveBeenCalledTimes(1);
        expect(injectScript).toHaveBeenCalledTimes(1);
      });

      test.each([
        ['non-JSON 503', 'Failed to deliver Elements script from Basis Theory.'],
        ['unreadable 503', 'Failed to deliver Elements script from Basis Theory.'],
        ['successful fetch', 'Unable to load the Elements script.'],
        ['network failure', 'Unable to load the Elements script.'],
      ])('should diagnose a second script failure with %s', async (scenario, expected) => {
        const originalFetch = global.fetch;
        const text = jest.fn();
        const fetchScript = jest.fn();

        if (scenario === 'unreadable 503') {
          text.mockRejectedValue(new Error('body unavailable'));
        } else {
          text.mockResolvedValue(scenario === 'successful fetch' ? '{}' : 'not available');
        }

        if (scenario === 'network failure') {
          fetchScript.mockRejectedValue(new Error('offline'));
        } else {
          fetchScript.mockResolvedValue({
            ok: scenario === 'successful fetch',
            status: scenario === 'successful fetch' ? 200 : 503,
            text,
          });
        }

        global.fetch = fetchScript;

        try {
          const promise = new BasisTheory().init('', { elements: true });

          await errorCallback();
          expect(fetchScript).not.toHaveBeenCalled();
          await errorCallback();
          await expect(promise).rejects.toThrow(expected);
          expect(remove).toHaveBeenCalledTimes(1);
          expect(injectScript).toHaveBeenCalledTimes(1);
          expect(fetchScript).toHaveBeenCalledTimes(1);
          expect(fetchScript).toHaveBeenCalledWith(injectScript.mock.calls[0][0]);
        } finally {
          global.fetch = originalFetch;
        }
      });

      test('should recover from a script error on the first retry', async () => {
        const promise = new BasisTheory().init('', { elements: true });

        await errorCallback({ error: new Error('first load failed') });
        expect(remove).toHaveBeenCalledTimes(1);
        expect(injectScript).toHaveBeenCalledTimes(1);
        window.BasisTheoryElements = ({
          init: jest.fn(),
        } as unknown) as BasisTheoryElementsInternal;

        loadCallback();
        expect(await promise).toBeDefined();
      });
    });

    describe('when mounting a new script tag', () => {
      let addEventListener: jest.Mock<void>;
      let loadCallback: () => void;
      let bt: BasisTheoryType;
      const elementsInit = jest.fn();

      beforeEach(() => {
        addEventListener = jest.fn((event: string, callback: () => void) => {
          if (event === 'load') {
            loadCallback = callback;
            window.BasisTheoryElements = ({
              init: elementsInit,
            } as unknown) as BasisTheoryElementsInternal;
            bt.elements = window.BasisTheoryElements as BasisTheoryElementsInternal;
          }
        });

        jest.mock('../src/elements/script', () => ({
          findScript: (): unknown => undefined,
          injectScript: (): unknown => {
            const script = document.createElement('script');

            return {
              ...script,
              addEventListener,
            };
          },
        }));

        loadModule();
        bt = new BasisTheory();
      });

      test('should resolve successfully and have elements initialized', async () => {
        const baseUrl = chance.url({
          protocol: 'https',
          path: '',
        });
        const promise = bt.init?.('el-123', {
          elements: true,
          elementsBaseUrl: baseUrl,
        });

        // eslint-disable-next-line jest/prefer-strict-equal
        expect(addEventListener.mock.calls[0]).toEqual([
          'load',
          expect.any(Function),
        ]);
        // eslint-disable-next-line jest/prefer-strict-equal
        expect(addEventListener.mock.calls[1]).toEqual([
          'error',
          expect.any(Function),
        ]);

        loadCallback();
        await promise;

        expect(bt.elements).toBeDefined();
        expect(elementsInit).toHaveBeenCalledWith(
          'el-123',
          baseUrl.replace(/\/$/u, ''),
          false,
          false,
          false,
          false
        );
      });
    });
  });
});
