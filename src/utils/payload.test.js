import { describe, expect, it } from "vitest";

import {
  calculateProgress,
  filterPayloads,
  formatShortTTL,
  formatTTL,
  getUrgencyLevel,
  sortPayloads,
  tickPayloads,
} from "./payload.js";

const payload = (overrides = {}) => ({
  id: "p-1",
  type: "image",
  name: "photo.png",
  remainingTTL: 30,
  totalTTL: 300,
  isPinned: false,
  ...overrides,
});

describe("tickPayloads", () => {
  it("removes a payload that expires on this tick", () => {
    const result = tickPayloads([payload({ id: "a", remainingTTL: 1 })]);
    expect(result).toEqual([]);
  });

  it("decrements a survivor and keeps its other fields", () => {
    const input = payload({ id: "a", remainingTTL: 30 });
    const [result] = tickPayloads([input]);

    expect(result).toEqual({ ...input, remainingTTL: 29 });
    expect(result.id).toBe("a");
    expect(result.name).toBe("photo.png");
  });

  it("handles a mix of expired and surviving payloads", () => {
    const input = [
      payload({ id: "expiring", remainingTTL: 1 }),
      payload({ id: "surviving", remainingTTL: 90 }),
    ];

    const result = tickPayloads(input);

    expect(result.map((item) => item.id)).toEqual(["surviving"]);
    expect(result[0].remainingTTL).toBe(89);
  });

  it("returns an empty array for an empty list", () => {
    expect(tickPayloads([])).toEqual([]);
  });

  it("removes a payload already at 0", () => {
    expect(tickPayloads([payload({ id: "a", remainingTTL: 0 })])).toEqual([]);
  });

  it("does not mutate the input array or its payloads", () => {
    const input = [
      payload({ id: "a", remainingTTL: 5 }),
      payload({ id: "b", remainingTTL: 1 }),
    ];
    const snapshot = JSON.parse(JSON.stringify(input));

    const result = tickPayloads(input);

    expect(input).toEqual(snapshot);
    expect(result[0]).not.toBe(input[0]);
    expect(input[0].remainingTTL).toBe(5);
  });
});

describe("formatTTL", () => {
  it("formats sub-minute and zero values", () => {
    expect(formatTTL(0)).toBe("0s");
    expect(formatTTL(1)).toBe("1s");
    expect(formatTTL(45)).toBe("45s");
  });

  it("formats whole and partial minutes", () => {
    expect(formatTTL(60)).toBe("1m");
    expect(formatTTL(125)).toBe("2m 5s");
  });
});

describe("formatShortTTL", () => {
  it("drops the seconds part", () => {
    expect(formatShortTTL(0)).toBe("0s");
    expect(formatShortTTL(1)).toBe("1s");
    expect(formatShortTTL(59)).toBe("59s");
    expect(formatShortTTL(60)).toBe("1m");
    expect(formatShortTTL(125)).toBe("2m");
  });
});

describe("calculateProgress", () => {
  it("returns 0 when totalTTL is not positive", () => {
    expect(calculateProgress(30, 0)).toBe(0);
    expect(calculateProgress(30, -1)).toBe(0);
  });

  it("clamps the ratio into 0..1", () => {
    expect(calculateProgress(300, 300)).toBe(1);
    expect(calculateProgress(0, 300)).toBe(0);
    expect(calculateProgress(600, 300)).toBe(1);
    expect(calculateProgress(150, 300)).toBe(0.5);
  });
});

describe("getUrgencyLevel", () => {
  it("classifies by remaining TTL boundaries", () => {
    expect(getUrgencyLevel(0)).toBe("critical");
    expect(getUrgencyLevel(15)).toBe("critical");
    expect(getUrgencyLevel(16)).toBe("warning");
    expect(getUrgencyLevel(60)).toBe("warning");
    expect(getUrgencyLevel(61)).toBe("normal");
  });
});

describe("filterPayloads", () => {
  const list = [
    payload({ id: "a", type: "image", name: "Token.pem" }),
    payload({ id: "b", type: "text", name: "Note", content: "hello world" }),
  ];

  it("keeps everything for the all filter and an empty query", () => {
    expect(filterPayloads(list, "all", "").map((p) => p.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("filters by type and by case-insensitive content match", () => {
    expect(filterPayloads(list, "image", "").map((p) => p.id)).toEqual(["a"]);
    expect(filterPayloads(list, "all", "WORLD").map((p) => p.id)).toEqual([
      "b",
    ]);
    expect(filterPayloads(list, "all", "nomatch")).toEqual([]);
  });
});

describe("sortPayloads", () => {
  const list = [
    payload({ id: "a", name: "Charlie", remainingTTL: 60 }),
    payload({ id: "b", name: "alpha", remainingTTL: 10 }),
  ];

  it("sorts by TTL in both directions", () => {
    expect(sortPayloads(list, "ttl-asc").map((p) => p.id)).toEqual(["b", "a"]);
    expect(sortPayloads(list, "ttl-desc").map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("sorts by name and leaves the input untouched", () => {
    const snapshot = list.map((p) => p.id);

    expect(sortPayloads(list, "name-asc").map((p) => p.id)).toEqual(["b", "a"]);
    expect(sortPayloads(list, "name-desc").map((p) => p.id)).toEqual(["a", "b"]);
    expect(list.map((p) => p.id)).toEqual(snapshot);
  });

  it("returns the original order for an unknown sort key", () => {
    expect(sortPayloads(list, "unknown").map((p) => p.id)).toEqual(["a", "b"]);
  });
});

// Contract tests for three pure helpers, structured Arrange-Act-Assert.
// filterPayloads: must return a new filtered array matching type and
// case-insensitive query across name/content/url; must not mutate input;
// unknown filter type matches nothing; missing text fields never throw.
describe("filterPayloads contract", () => {
  const list = [
    payload({
      id: "image",
      type: "image",
      name: "Release-Notes.PNG",
      content: null,
      url: null,
    }),
    payload({
      id: "url",
      type: "video",
      name: "Docs",
      content: null,
      url: "https://example.com/runbook",
    }),
    payload({
      id: "text",
      type: "text",
      name: "Note",
      content: "Deploy checklist",
      url: null,
    }),
  ];

  it("happy path: matches query across name, content and url case-insensitively", () => {
    // Arrange
    const byName = list;
    const byContent = list;
    const byUrl = list;

    // Act
    const nameResult = filterPayloads(byName, "all", "RELEASE");
    const contentResult = filterPayloads(byContent, "all", "checklist");
    const urlResult = filterPayloads(byUrl, "all", "RUNBOOK");

    // Assert
    expect(nameResult.map((p) => p.id)).toEqual(["image"]);
    expect(contentResult.map((p) => p.id)).toEqual(["text"]);
    expect(urlResult.map((p) => p.id)).toEqual(["url"]);
  });

  it("edge: empty query keeps all types while a type filter narrows them", () => {
    // Arrange
    const input = list;

    // Act
    const all = filterPayloads(input, "all", "");
    const texts = filterPayloads(input, "text", "");

    // Assert
    expect(all.map((p) => p.id)).toEqual(["image", "url", "text"]);
    expect(texts.map((p) => p.id)).toEqual(["text"]);
  });

  it("edge: unknown filter type returns empty and null text fields do not throw", () => {
    // Arrange
    const input = list;

    // Act
    const unknownType = filterPayloads(input, "audio", "");
    const missingFields = filterPayloads(input, "image", "anything");

    // Assert
    expect(unknownType).toEqual([]);
    expect(missingFields).toEqual([]);
  });

  it("invalid input: empty list returns a new empty array without mutating source", () => {
    // Arrange
    const input = list;
    const snapshot = input.map((p) => ({ ...p }));

    // Act
    const result = filterPayloads(input, "all", "e");

    // Assert
    expect(filterPayloads([], "all", "x")).toEqual([]);
    expect(result).not.toBe(input);
    expect(input).toEqual(snapshot);
  });
});

// sortPayloads: must return a sorted copy for the four known keys and keep
// the original order for an unknown key; must not mutate the input array.
describe("sortPayloads contract", () => {
  const list = [
    payload({ id: "b", name: "beta", remainingTTL: 20 }),
    payload({ id: "a", name: "Alpha", remainingTTL: 90 }),
    payload({ id: "c", name: "Gamma", remainingTTL: 5 }),
  ];

  it("happy path: orders numerically by TTL in both directions", () => {
    // Arrange
    const input = list;

    // Act
    const asc = sortPayloads(input, "ttl-asc");
    const desc = sortPayloads(input, "ttl-desc");

    // Assert
    expect(asc.map((p) => p.id)).toEqual(["c", "b", "a"]);
    expect(desc.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("edge: orders names with localeCompare in both directions", () => {
    // Arrange
    const input = list;

    // Act
    const asc = sortPayloads(input, "name-asc");
    const desc = sortPayloads(input, "name-desc");

    // Assert
    expect(asc.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(desc.map((p) => p.id)).toEqual(["c", "b", "a"]);
  });

  it("edge: unknown sort key preserves input order", () => {
    // Arrange
    const input = list;

    // Act
    const result = sortPayloads(input, "created-at");

    // Assert
    expect(result.map((p) => p.id)).toEqual(["b", "a", "c"]);
  });

  it("invalid input: empty list returns empty and source array is untouched", () => {
    // Arrange
    const input = list;
    const snapshot = input.map((p) => p.id);

    // Act
    const sorted = sortPayloads(input, "ttl-asc");

    // Assert
    expect(sortPayloads([], "ttl-asc")).toEqual([]);
    expect(sorted).not.toBe(input);
    expect(input.map((p) => p.id)).toEqual(snapshot);
  });
});

// formatTTL: must render 0s for zero/negative, seconds under a minute,
// whole minutes without seconds, and "Xm Ys" otherwise; never negative.
describe("formatTTL contract", () => {
  it("happy path: formats seconds, whole minutes and mixed minutes", () => {
    // Arrange
    const values = { seconds: 45, minute: 60, mixed: 125 };

    // Act
    const seconds = formatTTL(values.seconds);
    const minute = formatTTL(values.minute);
    const mixed = formatTTL(values.mixed);

    // Assert
    expect(seconds).toBe("45s");
    expect(minute).toBe("1m");
    expect(mixed).toBe("2m 5s");
  });

  it("edge: minute boundaries round down and never round up", () => {
    // Arrange
    const belowMinute = 59;
    const oneSecondOver = 61;
    const hour = 3600;

    // Act
    const under = formatTTL(belowMinute);
    const over = formatTTL(oneSecondOver);
    const hourResult = formatTTL(hour);

    // Assert
    expect(under).toBe("59s");
    expect(over).toBe("1m 1s");
    expect(hourResult).toBe("60m");
  });

  it("invalid input: zero and negative durations clamp to 0s", () => {
    // Arrange
    const zero = 0;
    const negative = -12;

    // Act
    const zeroResult = formatTTL(zero);
    const negativeResult = formatTTL(negative);

    // Assert
    expect(zeroResult).toBe("0s");
    expect(negativeResult).toBe("0s");
  });
});