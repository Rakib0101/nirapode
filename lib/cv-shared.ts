// Client-safe CV builder data (no prisma import). The whole form is saved as
// one JSON value per user (CvProfile.data); see lib/cv.ts for the server side.
import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).catch("");

export const cvSchema = z.object({
  fullName: text(120),
  phone: text(40),
  email: text(120),
  fatherName: text(120),
  motherName: text(120),
  presentAddress: text(250),
  permanentAddress: text(250),
  drivingLicense: text(80),
  finPassport: text(40),
  dob: text(20),
  nationality: text(60),
  sector: text(120),
  summary: text(1500),
  skills: z.array(z.string().trim().max(120)).max(30).catch([]),
  experiences: z
    .array(
      z.object({
        company: text(150),
        role: text(150),
        location: text(100),
        years: text(60),
        description: text(1000),
      }),
    )
    .max(15)
    .catch([]),
  educations: z
    .array(z.object({ degree: text(150), institute: text(150), year: text(20) }))
    .max(10)
    .catch([]),
  // Passport-size JPEG as a data URL, shrunk in the browser (~50 KB).
  photo: z
    .string()
    .max(600_000)
    .refine((v) => v.startsWith("data:image/"))
    .nullable()
    .catch(null),
});

export type CvData = z.infer<typeof cvSchema>;
export type CvExperience = CvData["experiences"][number];
export type CvEducation = CvData["educations"][number];

// What a brand-new CV starts with: an example the user edits.
export function defaultCv(user?: { fullName?: string; email?: string; phone?: string } | null): CvData {
  return {
    fullName: user?.fullName ?? "",
    phone: user?.phone ?? "",
    email: user?.email ?? "",
    fatherName: "",
    motherName: "",
    presentAddress: "",
    permanentAddress: "",
    drivingLicense: "",
    finPassport: "",
    dob: "",
    nationality: "Bangladeshi",
    sector: "Construction / Process",
    summary:
      "Hardworking, dedicated, and safety-conscious worker with extensive hands-on experience in Singapore. Proven track record of high productivity, teamwork, and adherence to Workplace Safety & Health regulations.",
    skills: [
      "Workplace Safety & Health (CSOC / BCSS)",
      "CoreTrade Certified / SEC(K)",
      "Site Supervision & Quality Control",
      "Equipment & Tools Operation",
      "English & Basic Mandarin Communication",
    ],
    experiences: [
      {
        company: "Apex Engineering & Construction Pte Ltd",
        role: "Senior Construction Worker / Team Lead",
        location: "Singapore",
        years: "2021 – Present",
        description:
          "Supervised daily site activities, ensured strict compliance with MOM safety regulations, and coordinated structural works with project engineers.",
      },
    ],
    educations: [{ degree: "Secondary School Certificate (SSC)", institute: "Dhaka Board, Bangladesh", year: "2016" }],
    photo: null,
  };
}

// Reads whatever is stored (or sent) into a complete, valid CV. Missing or
// bad fields fall back to empty, so an older saved CV still loads.
export function parseCv(value: unknown): CvData {
  const base = typeof value === "object" && value !== null ? value : {};
  return cvSchema.parse(base);
}
