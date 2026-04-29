import { getMettaKnowledgeGraph, queryMetta, type ConditionResult } from "../metta/metta-interface.js";

export type ConsultationRecord = {
  timestamp: string;
  symptomsText: string;
  mettaStatus: string;
  topCondition?: string;
};

export const consultationHistory = new Map<string, ConsultationRecord[]>();

export function formatMedicalAnalysis(
  identifiedSymptoms: string[],
  conditions: ConditionResult[],
  mettaQuery: string,
): string {
  if (conditions.length === 0) {
    return "No likely condition identified. Please consult a general practitioner.";
  }

  const top = conditions[0];
  const lines = [
    "Medical Analysis Results",
    `Identified symptoms: ${identifiedSymptoms.join(", ")}`,
    `MeTTa query: ${mettaQuery}`,
    `Top condition: ${top.condition.replaceAll("_", " ")}`,
    `Confidence: ${Math.round(top.confidence * 100)}%`,
    `Urgency: ${top.urgency.toUpperCase()}`,
    `Recommended specialist: ${top.specialist.replaceAll("_", " ")}`,
  ];

  if (conditions.length > 1) {
    lines.push("Alternatives:");
    for (const alternative of conditions.slice(1, 4)) {
      lines.push(`- ${alternative.condition} (${Math.round(alternative.confidence * 100)}%)`);
    }
  }

  return lines.join("\n");
}

export function analyzeSymptoms(patientId: string, symptomText: string): string {
  const result = queryMetta(symptomText);

  const history = consultationHistory.get(patientId) ?? [];
  history.push({
    timestamp: new Date().toISOString(),
    symptomsText: symptomText,
    mettaStatus: result.status,
    topCondition: result.status === "success" && result.possibleConditions[0]
      ? result.possibleConditions[0].condition
      : undefined,
  });
  consultationHistory.set(patientId, history);

  if (result.status !== "success") {
    return `${result.message}\nSuggestions: ${result.suggestions.join(", ")}`;
  }

  const analysis = formatMedicalAnalysis(result.identifiedSymptoms, result.possibleConditions, result.mettaQuery);

  const top = result.possibleConditions[0];
  if (["high", "extreme"].includes(top.urgency)) {
    const traversal = getMettaKnowledgeGraph().traverseKnowledgeGraph(
      `show me urgent conditions with ${result.identifiedSymptoms.slice(0, 2).join(" ")}`,
      2,
    );

    return `${analysis}\n\nDeep analysis: ${traversal.hopsExecuted} reasoning hops executed.`;
  }

  return analysis;
}

export function consultationSummary(patientId: string): string {
  const history = consultationHistory.get(patientId) ?? [];
  if (history.length === 0) {
    return "No consultation history available.";
  }

  const lines = [`Total consultations: ${history.length}`];
  for (const [index, record] of history.entries()) {
    lines.push(
      `${index + 1}. ${record.timestamp} | ${record.symptomsText.slice(0, 80)} | ${record.topCondition ?? "n/a"}`,
    );
  }

  return lines.join("\n");
}
