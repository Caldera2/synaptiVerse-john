import { createAppointment } from "./appointment-coordinator.js";

export function processAppointmentRequest(requestText: string): string {
  const outcome = createAppointment("interactive-user", requestText);
  return outcome.response;
}
