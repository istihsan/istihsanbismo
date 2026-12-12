/** English count nouns: "1 driver", "20 drivers". */
export const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;
