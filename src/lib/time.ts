
/**
 * Checks if the current time is within the allowed service hours.
 * All times are handled in UTC/GMT to ensure consistency.
 * - Mon-Fri: 8am to 5pm GMT
 * - Sat: 8am to 2pm GMT
 * - Sun: Closed
 * @param {Date} now The current date object.
 * @returns {{isWithin: boolean, message: string}}
 */
export function isWithinServiceHours(now: Date): { isWithin: boolean; message: string } {
  const dayOfWeek = now.getUTCDay(); // Sunday = 0, Monday = 1, ..., Saturday = 6
  const hours = now.getUTCHours();

  if (dayOfWeek === 0) { // Sunday
    return { isWithin: false, message: "Le service de pointage est fermé le dimanche." };
  }

  if (dayOfWeek >= 1 && dayOfWeek <= 5) { // Monday to Friday
    if (hours >= 8 && hours < 17) {
      return { isWithin: true, message: "Dans les heures de service." };
    } else {
      return { isWithin: false, message: "Hors des heures de service. Le pointage est ouvert de 8h à 17h du lundi au vendredi." };
    }
  }

  if (dayOfWeek === 6) { // Saturday
    if (hours >= 8 && hours < 14) {
      return { isWithin: true, message: "Dans les heures de service." };
    } else {
      return { isWithin: false, message: "Hors des heures de service. Le pointage est ouvert de 8h à 14h le samedi." };
    }
  }

  // This part should not be reached
  return { isWithin: false, message: "Jour non valide." };
}
