// MOCKUP ONLY. The drawing always lives on Tuesday 29 December 2026, 12 noon in London.
const Real = Date;
const offset = Real.UTC(2026, 11, 29, 12, 0, 0) - Real.now();
class Frozen extends Real {
  constructor(...args: unknown[]) {
    if (args.length) super(...(args as [number]));
    else super(Real.now() + offset);
  }
  static now() { return Real.now() + offset; }
}
globalThis.Date = Frozen as DateConstructor;
