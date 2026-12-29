const LAST = 23 * 60 + 45;

/** « 14:10 » décalé de quelques minutes, sans jamais changer de jour. */
export const shiftClock = (clock: string, minutes: number): string => {
    const [hour, minute] = clock.split(":").map(Number);
    const total = Math.min(Math.max(hour * 60 + minute + minutes, 0), Math.max(LAST, hour * 60 + minute));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
