export interface A11yWaiver {
  rule: string;
  target: string;
  reason: string;
}

export const A11Y_WAIVERS: A11yWaiver[] = [];

interface ViolationNodeLike {
  target: unknown[];
}

export interface ViolationLike {
  id: string;
  nodes: ViolationNodeLike[];
}

function targetMatches(target: unknown[], selector: string): boolean {
  return target.some((entry) => entry === selector);
}

export function filterUnwaivedViolations<T extends ViolationLike>(
  violations: T[],
  waivers: A11yWaiver[] = A11Y_WAIVERS,
): T[] {
  return violations
    .map((violation) => {
      const waivedSelectors = waivers
        .filter((waiver) => waiver.rule === violation.id)
        .map((waiver) => waiver.target);
      const nodes = violation.nodes.filter(
        (node) =>
          !waivedSelectors.some((selector) =>
            targetMatches(node.target, selector),
          ),
      );
      return { ...violation, nodes };
    })
    .filter((violation) => violation.nodes.length > 0);
}
