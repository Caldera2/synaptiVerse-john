import { randomUUID } from "node:crypto";
import { queryMetta, type ConditionResult, type Urgency } from "../metta/metta-interface.js";

export type AppointmentRequestType = "appointment_request" | "modification" | "status_inquiry";

export type ParsedAppointmentRequest = {
  type: AppointmentRequestType;
  symptoms: string[];
  urgency: "normal" | "urgent";
  preferredTime: "today" | "tomorrow" | "next_week" | null;
  rawText: string;
};

export type Appointment = {
  id: string;
  patient: string;
  symptoms: string[];
  recommendedSpecialist: string;
  assignedDoctor: string;
  urgency: Urgency;
  conditions: string[];
  scheduledTime: string;
  scheduledDate: string | null;
  status: "confirmed";
  createdAt: string;
};

export const appointmentStorage = new Map<string, Appointment>();
const specialistRotationIndex = new Map<string, number>();
const patientSpecialistIndex = new Map<string, number>();

const doctorDirectory: Record<string, string[]> = {
  cardiologist: ["Dr. Amina Okafor", "Dr. Tunde Balogun", "Dr. Chidera Nwosu"],
  neurologist: ["Dr. Sarah Chen", "Dr. Ifeanyi Obi", "Dr. Zainab Musa"],
  pulmonologist: ["Dr. Grace Johnson", "Dr. Emeka Ibe", "Dr. Halima Yusuf"],
  gastroenterologist: ["Dr. David Mensah", "Dr. Udoak Akpan", "Dr. Maryam Bello"],
  infectious_disease: ["Dr. Fatima Bello", "Dr. Kelechi Umeh", "Dr. Naomi Eze"],
  otolaryngologist: ["Dr. Binta Lawal", "Dr. Samuel Nkanu", "Dr. Vivian Okeke"],
  critical_care: ["Dr. Michael Adeyemi", "Dr. Ruth Danladi", "Dr. Peter Effiong"],
  hepatologist: ["Dr. Esther Nneji", "Dr. Timothy Udoh", "Dr. Blessing Aremu"],
  endocrinologist: ["Dr. Janet Uduak", "Dr. Chika Nnamdi", "Dr. Ibrahim Salihu"],
  psychiatrist: ["Dr. Lola Martins", "Dr. Abdul Kareem", "Dr. Joy Oke"],
  rheumatologist: ["Dr. Caroline Ekanem", "Dr. Felix Ojo", "Dr. Ngozi Ajayi"],
  surgeon: ["Dr. Henry Okoro", "Dr. Mariam Danjuma", "Dr. Kingsley Etim"],
  allergist: ["Dr. Helen Thomas", "Dr. Daniel Chukwu", "Dr. Kemi Ogunleye"],
  dermatologist: ["Dr. Rachel Iquo", "Dr. Peter Ndukwe", "Dr. Yusuf Lawan"],
  physical_therapist: ["Dr. Anita Edet", "Dr. Uche Onoh", "Dr. Ibrahim Garba"],
  general_practitioner: ["Dr. Ada Okon", "Dr. John Asuquo", "Dr. Grace Umo"],
};

function pickSpecialistForPatient(patientId: string, conditions: ConditionResult[]): string {
  const specialistOptions = [...new Set(conditions.map((condition) => condition.specialist))];
  if (specialistOptions.length === 0) {
    return "general_practitioner";
  }

  const previousIndex = patientSpecialistIndex.get(patientId) ?? -1;
  const nextIndex = (previousIndex + 1) % specialistOptions.length;
  patientSpecialistIndex.set(patientId, nextIndex);
  return specialistOptions[nextIndex];
}

function assignDoctorForSpecialist(specialist: string): string {
  const doctors = doctorDirectory[specialist] ?? doctorDirectory.general_practitioner;
  const previousIndex = specialistRotationIndex.get(specialist) ?? -1;
  const nextIndex = (previousIndex + 1) % doctors.length;
  specialistRotationIndex.set(specialist, nextIndex);
  return doctors[nextIndex];
}

export function parseAppointmentRequest(text: string): ParsedAppointmentRequest {
  const lower = text.toLowerCase();
  const symptoms = [
    "fever",
    "cough",
    "pain",
    "headache",
    "nausea",
    "dizzy",
    "chest pain",
    "shortness of breath",
    "fatigue",
  ].filter((keyword) => lower.includes(keyword));

  let type: AppointmentRequestType = "appointment_request";
  const isModification = /\b(cancel|reschedule)\b/.test(lower);
  const isStatusInquiry =
    /\b(appointment status|check (my )?appointment|check status|confirm (my )?appointment)\b/.test(lower);

  if (isModification) {
    type = "modification";
  } else if (isStatusInquiry) {
    type = "status_inquiry";
  }

  let preferredTime: ParsedAppointmentRequest["preferredTime"] = null;
  if (lower.includes("today")) {
    preferredTime = "today";
  } else if (lower.includes("tomorrow")) {
    preferredTime = "tomorrow";
  } else if (lower.includes("next week")) {
    preferredTime = "next_week";
  }

  return {
    type,
    symptoms,
    urgency: ["urgent", "emergency", "severe", "immediately"].some((word) => lower.includes(word))
      ? "urgent"
      : "normal",
    preferredTime,
    rawText: text,
  };
}

export function generateAppointmentTime(preferred: ParsedAppointmentRequest["preferredTime"], urgency: Urgency): string {
  const now = Date.now();
  const format = (date: Date) => `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;

  if (urgency === "extreme") {
    return "IMMEDIATE - Please visit Emergency Room";
  }

  if (urgency === "high") {
    return format(new Date(now + 4 * 60 * 60 * 1000));
  }

  if (urgency === "moderate") {
    if (preferred === "today") {
      return format(new Date(now + 8 * 60 * 60 * 1000));
    }

    if (preferred === "tomorrow") {
      const date = new Date(now + 24 * 60 * 60 * 1000);
      date.setUTCHours(9, 0, 0, 0);
      return format(date);
    }

    const date = new Date(now + 2 * 24 * 60 * 60 * 1000);
    date.setUTCHours(10, 0, 0, 0);
    return format(date);
  }

  if (urgency === "very_low" || preferred === "next_week") {
    const date = new Date(now + 7 * 24 * 60 * 60 * 1000);
    date.setUTCHours(10, 0, 0, 0);
    return format(date);
  }

  const date = new Date(now + 3 * 24 * 60 * 60 * 1000);
  date.setUTCHours(14, 0, 0, 0);
  return format(date);
}

export function formatAppointmentConfirmation(appointment: Appointment, topCondition: ConditionResult): string {
  const lines = [
    "Appointment confirmed.",
    `Appointment ID: ${appointment.id}`,
    `Scheduled: ${appointment.scheduledTime}`,
    `Specialist: ${appointment.recommendedSpecialist.replaceAll("_", " ")}`,
    `Doctor: ${appointment.assignedDoctor}`,
    `Urgency: ${appointment.urgency.toUpperCase()}`,
    `Likely condition: ${topCondition.condition.replaceAll("_", " ")}`,
    `Confidence: ${Math.round(topCondition.confidence * 100)}%`,
  ];

  if (appointment.urgency === "moderate" && appointment.scheduledDate) {
    lines.push(`Scheduled Date: ${appointment.scheduledDate}`);
  }

  if (appointment.urgency === "extreme") {
    lines.push("Urgent: seek immediate medical attention.");
  }

  return lines.join("\n");
}

export function createAppointment(patientId: string, text: string): { success: true; appointment: Appointment; response: string } | { success: false; response: string } {
  const parsed = parseAppointmentRequest(text);

  if (parsed.type !== "appointment_request") {
    if (parsed.type === "status_inquiry") {
      const userAppointments = [...appointmentStorage.values()].filter((apt) => apt.patient === patientId);
      if (userAppointments.length === 0) {
        return { success: false, response: "You do not have any appointments scheduled yet." };
      }

      const response = userAppointments
        .map((apt) => `${apt.id}: ${apt.assignedDoctor} (${apt.recommendedSpecialist}) at ${apt.scheduledTime} (${apt.status})`)
        .join("\n");

      return { success: false, response: response || "No appointments found." };
    }

    return {
      success: false,
      response: "Please send appointment symptoms so I can schedule your visit.",
    };
  }

  const analysisInput = parsed.rawText;
  const metta = queryMetta(analysisInput);
  if (metta.status !== "success" || metta.possibleConditions.length === 0) {
    return {
      success: false,
      response: "Please describe your symptoms with more detail so I can schedule the right specialist.",
    };
  }

  const top = metta.possibleConditions[0];
  const chosenSpecialist = pickSpecialistForPatient(patientId, metta.possibleConditions);
  const assignedDoctor = assignDoctorForSpecialist(chosenSpecialist);
  const scheduledTime = generateAppointmentTime(parsed.preferredTime, top.urgency);
  const scheduledDate = top.urgency === "moderate" && scheduledTime.includes(" ")
    ? scheduledTime.split(" ")[0]
    : null;
  const appointment: Appointment = {
    id: randomUUID().slice(0, 8),
    patient: patientId,
    symptoms: parsed.symptoms,
    recommendedSpecialist: chosenSpecialist,
    assignedDoctor,
    urgency: top.urgency,
    conditions: metta.possibleConditions.slice(0, 3).map((condition) => condition.condition),
    scheduledTime,
    scheduledDate,
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };

  appointmentStorage.set(appointment.id, appointment);

  return {
    success: true,
    appointment,
    response: formatAppointmentConfirmation(appointment, top),
  };
}
