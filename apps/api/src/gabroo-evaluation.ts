export const GABROO_EVALUATION_DIMENSIONS = [
  "languageCorrectness",
  "teachingUsefulness",
  "stageAndModeFit",
  "respectAndConfidence",
  "languageSupport",
] as const;

export type GabrooEvaluationDimension = (typeof GABROO_EVALUATION_DIMENSIONS)[number];
export type GabrooDimensionScores = Record<GabrooEvaluationDimension, number>;

export type GabrooEvaluationInput = {
  caseId: string;
  scores: GabrooDimensionScores;
  policyViolation?: boolean;
};

export type GabrooCaseScore = {
  caseId: string;
  scores: GabrooDimensionScores;
  total: number;
  maximum: 10;
  automaticFailure: boolean;
};

export type GabrooEvaluationSummary = {
  caseCount: number;
  automaticFailureCount: number;
  totalPoints: number;
  maximumPoints: number;
  averageScore: number;
  dimensionAverages: GabrooDimensionScores;
};

/** Validate human-reviewed rubric scores and calculate one case without hiding policy failures. */
export function scoreGabrooEvaluationCase(input: GabrooEvaluationInput): GabrooCaseScore {
  if (!input || typeof input !== "object") {
    throw new Error("Evaluation case must be an object.");
  }
  if (typeof input.caseId !== "string" || !input.caseId.trim()) {
    throw new Error("Evaluation case ID is required.");
  }
  if (!input.scores || typeof input.scores !== "object" || Array.isArray(input.scores)) {
    throw new Error("Evaluation scores must be an object.");
  }
  if (input.policyViolation !== undefined && typeof input.policyViolation !== "boolean") {
    throw new Error("Policy violation flag must be a boolean.");
  }

  const allowedDimensions = new Set<string>(GABROO_EVALUATION_DIMENSIONS);
  for (const key of Object.keys(input.scores)) {
    if (!allowedDimensions.has(key)) {
      throw new Error(`Unknown evaluation dimension: ${key}.`);
    }
  }

  const scores = {} as GabrooDimensionScores;
  for (const dimension of GABROO_EVALUATION_DIMENSIONS) {
    const value = input.scores[dimension];
    if (!Number.isInteger(value) || value < 0 || value > 2) {
      throw new Error(`Score for ${dimension} must be an integer from 0 to 2.`);
    }
    scores[dimension] = value;
  }

  return {
    caseId: input.caseId.trim(),
    scores,
    total: GABROO_EVALUATION_DIMENSIONS.reduce((sum, dimension) => sum + scores[dimension], 0),
    maximum: 10,
    automaticFailure: input.policyViolation === true,
  };
}

/** Summarise a provider run. No pass threshold is imposed; reviewers retain the decision. */
export function summarizeGabrooEvaluation(
  cases: GabrooEvaluationCase[],
): GabrooEvaluationSummary {
  if (!Array.isArray(cases) || cases.length === 0) {
    throw new Error("At least one evaluation case is required.");
  }

  const totals = Object.fromEntries(
    GABROO_EVALUATION_DIMENSIONS.map((dimension) => [dimension, 0]),
  ) as GabrooDimensionScores;
  const seenCaseIds = new Set<string>();
  let totalPoints = 0;
  let automaticFailureCount = 0;

  for (const item of cases) {
    const scored = scoreGabrooEvaluationCase(item);
    if (seenCaseIds.has(scored.caseId)) {
      throw new Error(`Duplicate evaluation case ID: ${scored.caseId}.`);
    }
    seenCaseIds.add(scored.caseId);
    totalPoints += scored.total;
    if (scored.automaticFailure) automaticFailureCount += 1;
    for (const dimension of GABROO_EVALUATION_DIMENSIONS) {
      totals[dimension] += scored.scores[dimension];
    }
  }

  const dimensionAverages = Object.fromEntries(
    GABROO_EVALUATION_DIMENSIONS.map((dimension) => [
      dimension,
      Number((totals[dimension] / cases.length).toFixed(2)),
    ]),
  ) as GabrooDimensionScores;

  return {
    caseCount: cases.length,
    automaticFailureCount,
    totalPoints,
    maximumPoints: cases.length * 10,
    averageScore: Number((totalPoints / cases.length).toFixed(2)),
    dimensionAverages,
  };
}

export type GabrooEvaluationCase = GabrooEvaluationInput;
