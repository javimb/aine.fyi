import { test, expect } from "@playwright/test";
import { filterUnwaivedViolations, type A11yWaiver } from "./waivers";

type Violation = Parameters<typeof filterUnwaivedViolations>[0][number];

function violation(id: string, targets: string[]): Violation {
  return {
    id,
    impact: "serious",
    help: `${id} help`,
    description: `${id} description`,
    helpUrl: "https://example.test",
    tags: ["wcag2aa"],
    nodes: targets.map((target) => ({
      any: [],
      all: [],
      none: [],
      impact: "serious",
      html: `<div>${target}</div>`,
      target: [target],
      failureSummary: "Fix any of the following",
    })),
  } as Violation;
}

test.describe("filterUnwaivedViolations", () => {
  test("drops nodes matching both rule id and exact target selector", () => {
    const waivers: A11yWaiver[] = [
      { rule: "color-contrast", target: ".disclaimer", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".disclaimer"])],
      waivers,
    );
    expect(result).toEqual([]);
  });

  test("keeps a violation when only the selector matches a different rule", () => {
    const waivers: A11yWaiver[] = [
      { rule: "image-alt", target: ".disclaimer", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".disclaimer"])],
      waivers,
    );
    expect(result).toHaveLength(1);
    expect(result[0].nodes).toHaveLength(1);
  });

  test("keeps a violation when only the rule matches a different selector", () => {
    const waivers: A11yWaiver[] = [
      { rule: "color-contrast", target: ".other", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".disclaimer"])],
      waivers,
    );
    expect(result).toHaveLength(1);
  });

  test("retains unwaived nodes from a partially waived violation", () => {
    const waivers: A11yWaiver[] = [
      { rule: "color-contrast", target: ".waived", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".waived", ".unwaived"])],
      waivers,
    );
    expect(result).toHaveLength(1);
    expect(result[0].nodes.map((n) => n.target)).toEqual([[".unwaived"]]);
  });
});
