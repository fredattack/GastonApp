const TIMERS = ["hrtime", "nextTick", "performance", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] as const;

/** Arrête l'heure, pas les minuteries : un essai de rappels ne doit pas dépendre du moment où on le lance. */
export const stopClock = (at: string): void => {
    jest.useFakeTimers({ doNotFake: [...TIMERS], now: new Date(at) });
};
