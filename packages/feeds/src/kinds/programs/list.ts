// A yearly programme abroad that a physics student in Peru can apply to, and
// that announces its dates only on its own page.
export interface Program {
  // Never changes from one year to the next.
  id: string;
  name: string;
  host: string;
  link: string;
  // Who can apply and what is paid, in Spanish. When the programme closes before
  // the end of the day in Lima, it says the hour.
  description: string;
  // The first day to apply, or the day it was added when the page does not say.
  opensOn: string;
  // The last second to apply, with the time zone of the programme.
  deadline: string;
  // The day the dates of the next call are likely to be out.
  renewOn: string;
}

export type ProgramStage = "upcoming" | "open" | "closed";

// Whether the programme accepts applications at `now`, in epoch seconds.
export function programStage({ opensOn, deadline }: Program, now: number): ProgramStage {
  if (Date.parse(deadline) / 1000 <= now) return "closed";
  return Date.parse(`${opensOn}T12:00:00Z`) / 1000 <= now ? "open" : "upcoming";
}

// The programme's page on the site. It serves every year's call.
export function programPath({ id }: Program): string {
  return `/programas/${id}`;
}

// Every date comes from the programme's own page.
export const programs: Program[] = [
  {
    id: "nucphys",
    name: "Maestría Erasmus Mundus en Física Nuclear (NucPhys)",
    host: "España, Francia e Italia",
    link: "https://www.emm-nucphys.eu/en/application-admission/application-procedure",
    description:
      "Para bachilleres en física o carreras afines, o quienes estén por terminar. La postulación te considera también para las becas Erasmus Mundus. Pide inglés B2 acreditado. Dura dos años.",
    opensOn: "2026-12-24",
    deadline: "2027-01-15T23:59:59+01:00",
    renewOn: "2027-11-15",
  },
  {
    id: "perimeter-undergraduate",
    name: "Escuela de verano y prácticas pagadas para pregrado",
    host: "Perimeter Institute, Canadá",
    link: "https://perimeterinstitute.ca/undergraduate-summer-programs",
    description:
      "Para estudiantes que planean empezar un posgrado en física en 2028 o después y ya saben algo de mecánica clásica y cuántica. La escuela va del 14 al 25 de junio de 2027 y da apoyo para el viaje. También puedes postular a prácticas de investigación pagadas.",
    opensOn: "2026-12-15",
    deadline: "2027-01-17T23:59:59-05:00",
    renewOn: "2027-12-15",
  },
  {
    id: "cern-summer",
    name: "Programa de verano para estudiantes",
    host: "CERN, Suiza",
    link: "https://careers.cern/jobs/cern-summer-student-programme-2026-member-and-non-member-state/",
    description:
      "Para estudiantes de pregrado o maestría en física, ingeniería o computación, de cualquier país, con seis semestres completos. Paga 94 francos suizos por día y el seguro de salud. Empieza el 14 de junio de 2027. Cierra a las 5:59 p. m. de Lima.",
    opensOn: "2026-12-24",
    deadline: "2027-01-21T23:59:59+01:00",
    renewOn: "2027-12-01",
  },
  {
    id: "perimeter-psi",
    name: "Maestría en física teórica PSI",
    host: "Perimeter Institute, Canadá",
    link: "https://perimeterinstitute.ca/training/masters-program/psi-how-apply",
    description:
      "Para egresados de física o matemáticas. Hay becas completas que cubren la matrícula, el alojamiento, la comida, el seguro y un apoyo para el viaje. Postular no cuesta.",
    opensOn: "2026-12-24",
    deadline: "2027-01-24T23:59:59-05:00",
    renewOn: "2027-11-15",
  },
  {
    id: "desy-summer",
    name: "Programa de verano para estudiantes",
    host: "DESY, Alemania",
    link: "https://summerstudents.desy.de/",
    description:
      "Para estudiantes de física o carreras afines con tres años de estudios completos y sin título de maestría. Paga 28,50 euros por día y al menos una parte del viaje. Va del 20 de julio al 9 de setiembre de 2027.",
    opensOn: "2026-12-10",
    deadline: "2027-01-31T23:59:59+01:00",
    renewOn: "2027-12-10",
  },
  {
    id: "eso-summer",
    name: "Programa de investigación de verano en astronomía",
    host: "ESO, Alemania",
    link: "https://www.eso.org/sci/meetings/2027/SummerResearch2027/eligibilitydates.html",
    description:
      "Para estudiantes con al menos dos años de carrera completos al 30 de junio de 2027. Acepta cualquier nacionalidad, pero da prioridad a los países miembros de ESO, Chile y Australia. Cierra a las 5:59 p. m. de Lima.",
    opensOn: "2026-12-07",
    deadline: "2027-01-31T23:59:59+01:00",
    renewOn: "2027-12-07",
  },
  {
    id: "europhotonics",
    name: "Maestría Erasmus Mundus en fotónica (Europhotonics)",
    host: "Francia y otros países de Europa",
    link: "https://www.europhotonics.org/wordpress/how/",
    description:
      "Para bachilleres en física, óptica o ingenierías afines, de cualquier país, o quienes estén en el último año. Hay becas Erasmus Mundus. Dura dos años.",
    opensOn: "2026-11-01",
    deadline: "2027-02-04T23:59:59+01:00",
    renewOn: "2027-11-01",
  },
  {
    id: "radmep",
    name: "Maestría Erasmus Mundus en radiación, microelectrónica y fotónica (RADMEP+)",
    host: "Francia, Bélgica y Finlandia",
    link: "https://master-radmep.org/deadlines/",
    description:
      "Para bachilleres en física, fotónica o microelectrónica, o quienes estén por terminar. La beca Erasmus Mundus paga hasta 1400 euros al mes por dos años y cubre la matrícula. Cierra a las 7 a. m. de Lima.",
    opensOn: "2026-10-16",
    deadline: "2027-02-09T12:00:00Z",
    renewOn: "2027-10-18",
  },
  {
    id: "ictp-diploma",
    name: "Diploma de posgrado en física y matemáticas",
    host: "ICTP, Italia",
    link: "https://www.ictp.it/opportunity/ictp-postgraduate-diploma-programme",
    description:
      "Un año de preparación para el doctorado. Pide un grado equivalente a una maestría en física, matemáticas o un área afín, y buen inglés. Hay unas 10 becas por área para países en desarrollo, que cubren el viaje y la estadía.",
    opensOn: "2026-11-06",
    deadline: "2027-02-28T23:59:59+01:00",
    renewOn: "2027-11-08",
  },
  {
    id: "quanteem",
    name: "Maestría Erasmus Mundus en tecnologías cuánticas (QuanTEEM)",
    host: "Francia y otros países de Europa",
    link: "https://www.quanteem.eu/registration/",
    description:
      "Para bachilleres en ciencias con una base sólida en física, de cualquier país, o quienes estén en el último año. Hay unas 20 becas de 1400 euros al mes, que también cubren la matrícula y el seguro.",
    opensOn: "2027-01-25",
    deadline: "2027-04-04T23:59:59+02:00",
    renewOn: "2028-01-10",
  },
  {
    id: "oist-internship",
    name: "Prácticas de investigación",
    host: "OIST, Japón",
    link: "https://www.oist.jp/admissions/research-internship/apply-research-internship",
    description:
      "Para estudiantes de los dos últimos años de pregrado, de maestría o egresados. Cubre el pasaje de ida y vuelta y el alojamiento, y paga 2400 yenes por día de trabajo. Dura de 4 a 6 meses, entre octubre de 2027 y marzo de 2028. Cierra a las 9:59 a. m. de Lima.",
    opensOn: "2026-12-24",
    deadline: "2027-04-15T23:59:59+09:00",
    renewOn: "2027-08-02",
  },
];
