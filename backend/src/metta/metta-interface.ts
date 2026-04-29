export type Urgency = "very_low" | "low" | "moderate" | "high" | "extreme";

export type MedicalFact = {
  condition: string;
  symptoms: string[];
  urgency: Urgency;
  specialist: string;
  confidence: number;
  severityRate: string;
};

export type ConditionResult = {
  condition: string;
  confidence: number;
  urgency: Urgency;
  specialist: string;
  matchingSymptoms: string[];
  reasoning: string;
  severityRate: string;
};

export type QueryResult =
  | {
      status: "success";
      identifiedSymptoms: string[];
      possibleConditions: ConditionResult[];
      mettaQuery: string;
    }
  | {
      status: "clarification_needed";
      message: string;
      suggestions: string[];
    };

function urgencyToRank(urgency: Urgency): number {
  if (urgency === "extreme") {
    return 5;
  }
  if (urgency === "high") {
    return 4;
  }
  if (urgency === "moderate") {
    return 3;
  }
  if (urgency === "low") {
    return 2;
  }
  return 1;
}

function rankToUrgency(rank: number): Urgency {
  if (rank >= 5) {
    return "extreme";
  }
  if (rank === 4) {
    return "high";
  }
  if (rank === 3) {
    return "moderate";
  }
  if (rank === 2) {
    return "low";
  }
  return "very_low";
}

function urgencyFromSeverityRate(severityRate: string): Urgency {
  const text = severityRate.toLowerCase();

  if (text.includes("critical") || text.includes("extreme")) {
    return "extreme";
  }

  if (text.includes("very high")) {
    return "high";
  }

  if (text.includes("moderate to high") || text.startsWith("high")) {
    return "high";
  }

  if (text.includes("moderate")) {
    return "moderate";
  }

  if (text.includes("very low")) {
    return "very_low";
  }

  return "low";
}

function symptomMatches(reportedSymptom: string, factSymptom: string): boolean {
  if (reportedSymptom === factSymptom) {
    return true;
  }

  if (reportedSymptom === "cough" && factSymptom.includes("cough")) {
    return true;
  }

  if (reportedSymptom === "fever" && factSymptom.includes("fever")) {
    return true;
  }

  if (reportedSymptom === "pain" && factSymptom.includes("pain")) {
    return true;
  }

  return false;
}

export class MeTTaKnowledgeGraph {
  public readonly knowledgeBase: MedicalFact[];

  public readonly reasoningRules: {
    urgencyEscalation: Record<string, Urgency>;
  };

  constructor() {
    this.knowledgeBase = [
      { condition: "influenza_seasonal", symptoms: ["fever", "myalgia", "fatigue", "dry_cough", "rhinitis"], urgency: "moderate", specialist: "general_practitioner", confidence: 0.84, severityRate: "Low to Moderate (CFR ~0.1%)" },
      { condition: "common_cold", symptoms: ["nasal_congestion", "sneezing", "sore_throat", "mild_cough"], urgency: "very_low", specialist: "general_practitioner", confidence: 0.85, severityRate: "Very Low" },
      { condition: "strep_throat", symptoms: ["severe_throat_pain", "dysphagia", "swollen_lymph_nodes", "fever"], urgency: "moderate", specialist: "otolaryngologist", confidence: 0.83, severityRate: "Low (if treated); Moderate (if rheumatic fever occurs)" },
      { condition: "norovirus", symptoms: ["projectile_vomiting", "watery_diarrhea", "abdominal_cramps"], urgency: "low", specialist: "gastroenterologist", confidence: 0.86, severityRate: "Low (Risk: Dehydration)" },
      { condition: "pneumonia_bacterial", symptoms: ["productive_cough", "pleuritic_chest_pain", "dyspnea", "high_fever"], urgency: "high", specialist: "pulmonologist", confidence: 0.88, severityRate: "Moderate to High (Varies by age/comorbidity)" },
      { condition: "tuberculosis", symptoms: ["chronic_cough", "hemoptysis", "night_sweats", "weight_loss"], urgency: "high", specialist: "infectious_disease", confidence: 0.9, severityRate: "High (if untreated/MDR-TB)" },
      { condition: "malaria_falciparum", symptoms: ["cyclical_fevers", "rigors", "jaundice", "hepatosplenomegaly"], urgency: "high", specialist: "infectious_disease", confidence: 0.91, severityRate: "High (Risk: Cerebral malaria/Organ failure)" },
      { condition: "dengue_fever", symptoms: ["retro_orbital_pain", "severe_arthralgia", "rash"], urgency: "high", specialist: "infectious_disease", confidence: 0.87, severityRate: "Moderate; Very High (if Hemorrhagic/Shock Syndrome)" },
      { condition: "lyme_disease", symptoms: ["erythema_migrans", "joint_pain", "neurological_deficit"], urgency: "moderate", specialist: "infectious_disease", confidence: 0.82, severityRate: "Moderate (Chronic morbidity risk)" },
      { condition: "meningitis_bacterial", symptoms: ["stiff_neck", "photophobia", "altered_mental_status"], urgency: "extreme", specialist: "neurologist", confidence: 0.94, severityRate: "Critical (High mortality/Permanent sequelae)" },
      { condition: "cholera", symptoms: ["rice_water_diarrhea", "rapid_dehydration", "tachycardia"], urgency: "high", specialist: "gastroenterologist", confidence: 0.92, severityRate: "High (CFR up to 50% without rehydration)" },
      { condition: "measles_rubeola", symptoms: ["koplik_spots", "high_fever", "maculopapular_rash", "coryza"], urgency: "moderate", specialist: "infectious_disease", confidence: 0.89, severityRate: "Moderate (Complications: Encephalitis/Pneumonia)" },
      { condition: "pertussis", symptoms: ["paroxysmal_coughing_fits", "inspiratory_whoop", "cyanosis"], urgency: "moderate", specialist: "pulmonologist", confidence: 0.88, severityRate: "Moderate (High risk for infants)" },
      { condition: "sepsis", symptoms: ["hypotension", "tachypnea", "mental_confusion", "shivering"], urgency: "extreme", specialist: "critical_care", confidence: 0.95, severityRate: "Critical (CFR 25-50%+)" },
      { condition: "hepatitis_c", symptoms: ["jaundice", "dark_urine", "chronic_fatigue", "abdominal_pain"], urgency: "moderate", specialist: "hepatologist", confidence: 0.84, severityRate: "Moderate (Long-term: Cirrhosis/Hepatocellular carcinoma)" },
      { condition: "hiv_aids", symptoms: ["lymphadenopathy", "opportunistic_infections", "kaposis_sarcoma"], urgency: "high", specialist: "infectious_disease", confidence: 0.86, severityRate: "High (Chronic management required)" },
      { condition: "typhoid_fever", symptoms: ["sustained_high_fever", "rose_spots", "malaise", "constipation"], urgency: "high", specialist: "infectious_disease", confidence: 0.88, severityRate: "Moderate to High (Risk: Intestinal perforation)" },
      { condition: "ebola_virus_disease", symptoms: ["internal_bleeding", "external_bleeding", "fever", "multi_organ_failure"], urgency: "extreme", specialist: "infectious_disease", confidence: 0.97, severityRate: "Extreme (CFR 25-90%)" },
      { condition: "rabies", symptoms: ["hydrophobia", "agitation", "paralysis", "hypersalivation"], urgency: "extreme", specialist: "neurologist", confidence: 0.98, severityRate: "Extreme (CFR ~99.9% once symptomatic)" },
      { condition: "zika_virus", symptoms: ["mild_fever", "rash", "conjunctivitis", "microcephaly_risk"], urgency: "low", specialist: "infectious_disease", confidence: 0.8, severityRate: "Low (Individual); High (Fetal developmental risk)" },
      { condition: "covid19", symptoms: ["fever", "dry_cough", "fatigue", "loss_of_taste", "shortness_of_breath"], urgency: "high", specialist: "infectious_disease", confidence: 0.78, severityRate: "Moderate to High" },
      { condition: "heart_attack", symptoms: ["chest_pain", "shortness_of_breath", "nausea", "sweating"], urgency: "extreme", specialist: "cardiologist", confidence: 0.9, severityRate: "Critical" },
      { condition: "hypertension", symptoms: ["headache", "dizziness", "blurred_vision"], urgency: "moderate", specialist: "cardiologist", confidence: 0.7, severityRate: "Moderate" },
      { condition: "migraine", symptoms: ["severe_headache", "nausea", "light_sensitivity", "visual_disturbance"], urgency: "moderate", specialist: "neurologist", confidence: 0.82, severityRate: "Moderate" },
      { condition: "stroke", symptoms: ["sudden_numbness", "confusion", "severe_headache", "vision_problems"], urgency: "extreme", specialist: "neurologist", confidence: 0.95, severityRate: "Critical" },
      { condition: "gastritis", symptoms: ["stomach_pain", "nausea", "bloating", "indigestion"], urgency: "moderate", specialist: "gastroenterologist", confidence: 0.75, severityRate: "Moderate" },
      { condition: "food_poisoning", symptoms: ["nausea", "vomiting", "diarrhea", "stomach_cramps"], urgency: "moderate", specialist: "general_practitioner", confidence: 0.8, severityRate: "Moderate" },
      { condition: "appendicitis", symptoms: ["severe_abdominal_pain", "nausea", "fever", "vomiting"], urgency: "high", specialist: "surgeon", confidence: 0.85, severityRate: "High" },
      { condition: "arthritis", symptoms: ["joint_pain", "stiffness", "swelling"], urgency: "moderate", specialist: "rheumatologist", confidence: 0.78, severityRate: "Moderate" },
      { condition: "muscle_strain", symptoms: ["muscle_pain", "swelling", "limited_mobility"], urgency: "low", specialist: "physical_therapist", confidence: 0.82, severityRate: "Low" },
      { condition: "allergic_reaction", symptoms: ["rash", "itching", "swelling", "hives"], urgency: "moderate", specialist: "allergist", confidence: 0.8, severityRate: "Moderate" },
      { condition: "eczema", symptoms: ["itching", "red_patches", "dry_skin"], urgency: "low", specialist: "dermatologist", confidence: 0.75, severityRate: "Low" },
      { condition: "diabetes", symptoms: ["excessive_thirst", "frequent_urination", "fatigue", "blurred_vision"], urgency: "high", specialist: "endocrinologist", confidence: 0.85, severityRate: "High" },
      { condition: "thyroid_disorder", symptoms: ["fatigue", "weight_changes", "mood_swings"], urgency: "moderate", specialist: "endocrinologist", confidence: 0.72, severityRate: "Moderate" },
      { condition: "anxiety", symptoms: ["restlessness", "rapid_heartbeat", "sweating", "difficulty_concentrating"], urgency: "moderate", specialist: "psychiatrist", confidence: 0.75, severityRate: "Moderate" },
      { condition: "depression", symptoms: ["persistent_sadness", "fatigue", "loss_of_interest", "sleep_changes"], urgency: "moderate", specialist: "psychiatrist", confidence: 0.78, severityRate: "Moderate" },
    ];

    this.reasoningRules = {
      urgencyEscalation: {
        "chest_pain+shortness_of_breath": "extreme",
        "severe_headache+sudden_numbness": "extreme",
        "high_fever+chest_pain": "high",
      },
    };
  }

  querySymptoms(symptoms: string[]): ConditionResult[] {
    const normalized = symptoms.map((s) => s.toLowerCase().replaceAll(" ", "_"));
    const buildResults = (minimumMatches: number): ConditionResult[] => {
      const results: ConditionResult[] = [];

      for (const fact of this.knowledgeBase) {
        const matchingSymptoms = normalized.filter((symptom) =>
          fact.symptoms.some((factSymptom) => symptomMatches(symptom, factSymptom)),
        );
        if (matchingSymptoms.length < minimumMatches) {
          continue;
        }

        const matchRatio = matchingSymptoms.length / fact.symptoms.length;
        const inputCoverage = matchingSymptoms.length / normalized.length;
        let confidence = fact.confidence * matchRatio * (0.5 + 0.5 * inputCoverage);
        if (matchRatio > 0.6) {
          confidence = Math.min(0.95, confidence * 1.2);
        }

        const severityUrgency = urgencyFromSeverityRate(fact.severityRate);
        const mergedUrgency = rankToUrgency(
          Math.max(urgencyToRank(fact.urgency), urgencyToRank(severityUrgency)),
        );

        results.push({
          condition: fact.condition,
          confidence: Number(confidence.toFixed(2)),
          urgency: mergedUrgency,
          specialist: fact.specialist,
          matchingSymptoms,
          reasoning: `Matched ${matchingSymptoms.length}/${fact.symptoms.length} symptoms`,
          severityRate: fact.severityRate,
        });
      }

      return results;
    };

    const minimumMatches = normalized.length >= 2 ? 2 : 1;
    let results = buildResults(minimumMatches);
    if (results.length === 0 && minimumMatches > 1) {
      results = buildResults(1);
    }

    this.applyRules(results, normalized);

    return results
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);
  }

  traverseKnowledgeGraph(query: string, depth = 2): {
    traversalPath: Array<{ hop: number; query: string; results: string[] }>;
    finalResults: Array<{ condition: string; urgency: Urgency; specialist: string }>;
    hopsExecuted: number;
  } {
    const traversalPath: Array<{ hop: number; query: string; results: string[] }> = [];

    let finalFacts: MedicalFact[] = [];
    if (query.toLowerCase().includes("fever")) {
      const hop1 = this.knowledgeBase.filter((fact) => fact.symptoms.includes("fever"));
      traversalPath.push({ hop: 1, query: "conditions with fever", results: hop1.map((f) => f.condition) });

      if (depth > 1 && (query.toLowerCase().includes("urgent") || query.toLowerCase().includes("extreme") || query.toLowerCase().includes("emergency"))) {
        const hop2 = hop1.filter((fact) => ["high", "extreme"].includes(fact.urgency));
        traversalPath.push({ hop: 2, query: "urgent cases only", results: hop2.map((f) => f.condition) });
        finalFacts = hop2;
      } else {
        finalFacts = hop1;
      }
    }

    return {
      traversalPath,
      finalResults: finalFacts.map((fact) => ({
        condition: fact.condition,
        urgency: fact.urgency,
        specialist: fact.specialist,
      })),
      hopsExecuted: traversalPath.length,
    };
  }

  explainReasoning(symptoms: string[], condition: string): string {
    const normalized = symptoms.map((s) => s.toLowerCase().replaceAll(" ", "_"));
    const fact = this.knowledgeBase.find((entry) => entry.condition === condition);
    if (!fact) {
      return `No reasoning path found for condition: ${condition}`;
    }

    const matched = normalized.filter((s) => fact.symptoms.includes(s));
    const missing = fact.symptoms.filter((s) => !normalized.includes(s));

    const lines = [
      `MeTTa Reasoning for ${condition}:`,
      `- Matched symptoms: ${matched.join(", ") || "none"}`,
      `- Typical symptoms not reported: ${missing.join(", ") || "none"}`,
      `- Confidence: ${fact.confidence}`,
      `- Recommended specialist: ${fact.specialist}`,
      `- Urgency level: ${fact.urgency}`,
      `- Severity rate: ${fact.severityRate}`,
    ];

    return lines.join("\n");
  }

  private applyRules(results: ConditionResult[], symptoms: string[]): void {
    for (const [pattern, escalatedUrgency] of Object.entries(this.reasoningRules.urgencyEscalation)) {
      const requiredSymptoms = pattern.split("+");
      if (!requiredSymptoms.every((required) => symptoms.includes(required))) {
        continue;
      }

      for (const result of results) {
        if (requiredSymptoms.some((required) => result.matchingSymptoms.includes(required))) {
          result.urgency = escalatedUrgency;
          result.reasoning = `${result.reasoning} | Urgency escalated by rule`;
        }
      }
    }
  }
}

let singleton: MeTTaKnowledgeGraph | undefined;

export function getMettaKnowledgeGraph(): MeTTaKnowledgeGraph {
  if (!singleton) {
    singleton = new MeTTaKnowledgeGraph();
  }

  return singleton;
}

export function queryMetta(naturalText: string): QueryResult {
  const text = naturalText.toLowerCase();
  const map: Record<string, string> = {
    fever: "fever",
    cough: "cough",
    "dry cough": "dry_cough",
    "mild cough": "mild_cough",
    "productive cough": "productive_cough",
    "chronic cough": "chronic_cough",
    headache: "headache",
    myalgia: "myalgia",
    nausea: "nausea",
    pain: "pain",
    fatigue: "fatigue",
    "chronic fatigue": "chronic_fatigue",
    dizzy: "dizziness",
    "chest pain": "chest_pain",
    "pleuritic chest pain": "pleuritic_chest_pain",
    "shortness of breath": "shortness_of_breath",
    dyspnea: "dyspnea",
    vomit: "vomiting",
    vomiting: "vomiting",
    "projectile vomiting": "projectile_vomiting",
    "sore throat": "sore_throat",
    "runny nose": "runny_nose",
    "body aches": "body_aches",
    sweating: "sweating",
    rhinitis: "rhinitis",
    "nasal congestion": "nasal_congestion",
    sneezing: "sneezing",
    "throat pain": "severe_throat_pain",
    dysphagia: "dysphagia",
    "swollen lymph nodes": "swollen_lymph_nodes",
    diarrhea: "diarrhea",
    "watery diarrhea": "watery_diarrhea",
    "rice-water diarrhea": "rice_water_diarrhea",
    "abdominal cramps": "abdominal_cramps",
    "high fever": "high_fever",
    hemoptysis: "hemoptysis",
    "night sweats": "night_sweats",
    "weight loss": "weight_loss",
    rigors: "rigors",
    jaundice: "jaundice",
    hepatosplenomegaly: "hepatosplenomegaly",
    "retro-orbital pain": "retro_orbital_pain",
    arthralgia: "severe_arthralgia",
    rash: "rash",
    "bullseye rash": "erythema_migrans",
    "joint pain": "joint_pain",
    "neurological deficit": "neurological_deficit",
    "stiff neck": "stiff_neck",
    photophobia: "photophobia",
    "altered mental status": "altered_mental_status",
    dehydration: "rapid_dehydration",
    tachycardia: "tachycardia",
    "koplik spots": "koplik_spots",
    coryza: "coryza",
    cyanosis: "cyanosis",
    whoop: "inspiratory_whoop",
    hypotension: "hypotension",
    tachypnea: "tachypnea",
    confusion: "mental_confusion",
    shivering: "shivering",
    "dark urine": "dark_urine",
    "abdominal pain": "abdominal_pain",
    lymphadenopathy: "lymphadenopathy",
    "opportunistic infections": "opportunistic_infections",
    "kaposi's sarcoma": "kaposis_sarcoma",
    "rose spots": "rose_spots",
    malaise: "malaise",
    constipation: "constipation",
    bleeding: "internal_bleeding",
    "multi-organ failure": "multi_organ_failure",
    hydrophobia: "hydrophobia",
    agitation: "agitation",
    paralysis: "paralysis",
    hypersalivation: "hypersalivation",
    conjunctivitis: "conjunctivitis",
    microcephaly: "microcephaly_risk",
    "mild fever": "mild_fever",
    "cyclical fevers": "cyclical_fevers",
    "sustained high fever": "sustained_high_fever",
  };

  const symptoms = Object.entries(map)
    .filter(([keyword]) => text.includes(keyword))
    .map(([, symptom]) => symptom);
  const uniqueSymptoms = [...new Set(symptoms)];

  if (uniqueSymptoms.length === 0) {
    return {
      status: "clarification_needed",
      message: "Could not identify clear symptoms. Please describe your symptoms more specifically.",
      suggestions: ["fever", "cough", "headache", "nausea", "pain"],
    };
  }

  const possibleConditions = getMettaKnowledgeGraph().querySymptoms(uniqueSymptoms);
  return {
    status: "success",
    identifiedSymptoms: uniqueSymptoms,
    possibleConditions,
    mettaQuery: `(query-symptoms (${uniqueSymptoms.join(" ")}))`,
  };
}
