// What the starter application takes from Vitest. A copy of it gets the real types from "ng new".
declare function describe(name: string, tests: () => void): void;
declare function it(name: string, test: () => Promise<void>): void;
declare function beforeEach(prepare: () => void): void;
declare function expect(actual: unknown): {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
};
