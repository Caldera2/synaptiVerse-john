import test from "node:test";
import assert from "node:assert/strict";

import { getMettaKnowledgeGraph, queryMetta } from "../src/metta/metta-interface.js";
import { createAppointment } from "../src/agents/appointment-coordinator.js";

test("Scenario A: Influenza symptoms return valid condition", () => {
  const result = queryMetta("fever myalgia fatigue dry cough rhinitis");
  assert.equal(result.status, "success");

  if (result.status !== "success") {
    throw new Error("Expected success result");
  }

  assert.ok(result.identifiedSymptoms.length >= 2);
  assert.ok(result.possibleConditions.length > 0);

  const top = result.possibleConditions[0];
  assert.equal(top.condition, "influenza_seasonal");
  assert.ok(top.confidence >= 0.5);
  assert.ok(["very_low", "low", "moderate", "high", "extreme"].includes(top.urgency));
});

test("Scenario A: appointment workflow creates confirmed appointment", () => {
  const outcome = createAppointment("patient-a", "I have fever myalgia fatigue dry cough and need an appointment tomorrow");
  assert.equal(outcome.success, true);

  if (!outcome.success) {
    throw new Error("Expected appointment success");
  }

  assert.equal(outcome.appointment.status, "confirmed");
  assert.ok(outcome.appointment.recommendedSpecialist.length > 0);
  assert.ok(outcome.appointment.assignedDoctor.length > 0);
  assert.equal(outcome.appointment.urgency, "moderate");
  assert.ok(outcome.appointment.scheduledDate !== null);
  assert.match(outcome.response, /Scheduled Date:/i);
});

test("Sequential bookings rotate doctors", () => {
  const first = createAppointment("patient-rotate", "I have fever and cough");
  const second = createAppointment("patient-rotate", "I have fever and cough again");

  assert.equal(first.success, true);
  assert.equal(second.success, true);

  if (!first.success || !second.success) {
    throw new Error("Expected both bookings to succeed");
  }

  assert.notEqual(first.appointment.assignedDoctor, second.appointment.assignedDoctor);
});

test("Scenario B: ambiguous symptoms request clarification", () => {
  const vague = queryMetta("I do not feel well");
  assert.equal(vague.status, "clarification_needed");

  const clear = queryMetta("I have fever and cough");
  assert.equal(clear.status, "success");
});

test("Urgency changes with matched illness profile", () => {
  const moderateCase = queryMetta("I have fever and cough");
  assert.equal(moderateCase.status, "success");

  if (moderateCase.status !== "success") {
    throw new Error("Expected success result");
  }

  const topModerate = moderateCase.possibleConditions[0];
  assert.notEqual(topModerate.condition, "ebola_virus_disease");
  assert.notEqual(topModerate.urgency, "extreme");

  const emergencyCase = queryMetta("I have stiff neck, photophobia, and altered mental status");
  assert.equal(emergencyCase.status, "success");

  if (emergencyCase.status !== "success") {
    throw new Error("Expected success result");
  }

  const topEmergency = emergencyCase.possibleConditions[0];
  assert.equal(topEmergency.condition, "meningitis_bacterial");
  assert.equal(topEmergency.urgency, "extreme");
});

test("Appointment flow does not confuse mental status with status inquiry", () => {
  const outcome = createAppointment("patient-emergency", "I have stiff neck, photophobia, and altered mental status");
  assert.equal(outcome.success, true);

  if (!outcome.success) {
    throw new Error("Expected appointment success");
  }

  assert.equal(outcome.appointment.urgency, "extreme");
});

test("Scenario C: multi-hop traversal returns urgent fever path", () => {
  const kg = getMettaKnowledgeGraph();
  const traversal = kg.traverseKnowledgeGraph("show me urgent conditions with fever", 2);

  assert.ok(traversal.hopsExecuted >= 1);
  assert.ok(Array.isArray(traversal.traversalPath));
  assert.ok(Array.isArray(traversal.finalResults));
});

test("Scenario C: critical symptom combination escalates urgency", () => {
  const result = queryMetta("chest pain shortness of breath sweating");
  assert.equal(result.status, "success");

  if (result.status !== "success") {
    throw new Error("Expected success result");
  }

  const top = result.possibleConditions[0];
  assert.ok(["high", "extreme"].includes(top.urgency));
});

test("Knowledge base recognizes malaria hallmark symptoms", () => {
  const result = queryMetta("cyclical fevers with rigors and jaundice");
  assert.equal(result.status, "success");

  if (result.status !== "success") {
    throw new Error("Expected success result");
  }

  const conditions = result.possibleConditions.map((condition) => condition.condition);
  assert.ok(conditions.includes("malaria_falciparum"));
});

test("Knowledge base flags meningitis symptoms as extreme", () => {
  const result = queryMetta("stiff neck photophobia and altered mental status");
  assert.equal(result.status, "success");

  if (result.status !== "success") {
    throw new Error("Expected success result");
  }

  const top = result.possibleConditions[0];
  assert.equal(top.condition, "meningitis_bacterial");
  assert.equal(top.urgency, "extreme");
});

test("Common cold maps to very_low urgency when symptoms fit", () => {
  const result = queryMetta("nasal congestion sneezing sore throat mild cough");
  assert.equal(result.status, "success");

  if (result.status !== "success") {
    throw new Error("Expected success result");
  }

  const top = result.possibleConditions[0];
  assert.equal(top.condition, "common_cold");
  assert.equal(top.urgency, "very_low");
});

test("Integration: knowledge graph loads and explains", () => {
  const kg = getMettaKnowledgeGraph();
  assert.ok(kg.knowledgeBase.length > 0);
  const explanation = kg.explainReasoning(["fever", "myalgia", "fatigue"], "influenza_seasonal");
  assert.match(explanation, /Matched symptoms/i);
  assert.match(explanation, /Severity rate/i);
});
