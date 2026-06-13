import obgynIndex from "../../content/obgyn/index.json";

export interface RotationTemplate {
  specialty: string;
  omeLessons: string[];
  uworldTopics: string[];
  ankiTagPrefix: string;
}

export const ROTATION_TEMPLATES: Record<string, RotationTemplate> = {
  internal_medicine: {
    specialty: "Internal Medicine",
    omeLessons: [
      "Cardiology: Heart Failure",
      "Cardiology: Arrhythmias",
      "Cardiology: Valvular Disease",
      "Pulmonary: COPD & Asthma",
      "Pulmonary: PE & DVT",
      "GI: Liver Disease",
      "GI: IBD",
      "Renal: AKI & CKD",
      "Endocrine: Diabetes",
      "Endocrine: Thyroid",
      "HemeOnc: Anemia",
      "Infectious Disease: Sepsis",
      "Neurology: Stroke",
      "Rheumatology: RA & Gout",
    ],
    uworldTopics: [
      "Cardiology",
      "Pulmonary",
      "Gastroenterology",
      "Nephrology",
      "Endocrinology",
      "Hematology/Oncology",
      "Infectious Disease",
      "Neurology",
      "Rheumatology",
    ],
    ankiTagPrefix: "#UWorld::Step2::",
  },
  surgery: {
    specialty: "Surgery",
    omeLessons: [
      "General Surgery: Acute Abdomen",
      "General Surgery: Hernias",
      "Trauma: Initial Assessment",
      "Vascular: AAA",
      "Breast: Mass Workup",
      "Colorectal: Obstruction",
      "Hepatobiliary: Cholecystitis",
      "Endocrine Surgery: Thyroid Nodule",
    ],
    uworldTopics: [
      "General Surgery",
      "Trauma",
      "Vascular",
      "Breast",
      "Colorectal",
    ],
    ankiTagPrefix: "#UWorld::Step2::",
  },
  pediatrics: {
    specialty: "Pediatrics",
    omeLessons: [
      "Newborn: Well Child",
      "Respiratory: Croup & Bronchiolitis",
      "GI: Failure to Thrive",
      "Infectious: Vaccine Schedule",
      "Cardiology: Congenital Heart",
      "Endocrine: Growth Disorders",
      "Neurology: Febrile Seizures",
    ],
    uworldTopics: [
      "Pediatrics General",
      "Pediatric Cardiology",
      "Pediatric Infectious Disease",
      "Pediatric Neurology",
    ],
    ankiTagPrefix: "#UWorld::Step2::",
  },
  obgyn: {
    specialty: "OB/GYN",
    omeLessons: obgynIndex.topics.map((t) => t.omeLesson),
    uworldTopics: [...new Set(obgynIndex.topics.map((t) => t.uworldTopic))],
    ankiTagPrefix: "#UWorld::Step2::",
  },
  psychiatry: {
    specialty: "Psychiatry",
    omeLessons: [
      "Mood Disorders: Depression",
      "Mood Disorders: Bipolar",
      "Anxiety Disorders",
      "Psychosis: Schizophrenia",
      "Substance Use Disorders",
      "Personality Disorders",
    ],
    uworldTopics: [
      "Psychiatry",
      "Substance Abuse",
      "Child Psychiatry",
    ],
    ankiTagPrefix: "#UWorld::Step2::",
  },
  family_medicine: {
    specialty: "Family Medicine",
    omeLessons: [
      "Preventive Medicine",
      "Hypertension Management",
      "Diabetes Management",
      "Common Infections",
      "Musculoskeletal: Low Back Pain",
      "Mental Health Screening",
    ],
    uworldTopics: [
      "Family Medicine",
      "Preventive Medicine",
      "Ambulatory Care",
    ],
    ankiTagPrefix: "#UWorld::Step2::",
  },
};

export function suggestUworldTopics(omeLessons: string[]): string[] {
  const topics = new Set<string>();
  for (const lesson of omeLessons) {
    const lower = lesson.toLowerCase();
    if (lower.includes("cardio")) topics.add("Cardiology");
    if (lower.includes("pulmonary") || lower.includes("copd") || lower.includes("pe")) topics.add("Pulmonary");
    if (lower.includes("gi") || lower.includes("liver") || lower.includes("ibd")) topics.add("Gastroenterology");
    if (lower.includes("renal") || lower.includes("aki")) topics.add("Nephrology");
    if (lower.includes("endocrine") || lower.includes("diabetes") || lower.includes("thyroid")) topics.add("Endocrinology");
    if (lower.includes("heme") || lower.includes("anemia")) topics.add("Hematology/Oncology");
    if (lower.includes("infect")) topics.add("Infectious Disease");
    if (lower.includes("neuro") || lower.includes("stroke")) topics.add("Neurology");
    if (lower.includes("rheum")) topics.add("Rheumatology");
    if (lower.includes("surg") || lower.includes("trauma") || lower.includes("hernia")) topics.add("General Surgery");
    if (lower.includes("pediatric") || lower.includes("newborn") || lower.includes("child")) topics.add("Pediatrics General");
    if (lower.includes("obstet") || lower.includes("labor") || lower.includes("prenatal")) topics.add("Obstetrics");
    if (lower.includes("gynec") || lower.includes("uterine") || lower.includes("ovarian")) topics.add("Gynecology");
    if (lower.includes("psych") || lower.includes("mood") || lower.includes("anxiety")) topics.add("Psychiatry");
    if (lower.includes("prevent") || lower.includes("family")) topics.add("Family Medicine");
  }
  return Array.from(topics);
}

export function omeToAnkiTags(omeLessons: string[], prefix: string): string[] {
  return omeLessons.map((l) => {
    const tag = l.replace(/[^a-zA-Z0-9]/g, "_").replace(/_+/g, "_");
    return `#OME::${tag}`;
  });
}

export function qidToAnkiTag(qid: string, step: "Step1" | "Step2" = "Step2"): string {
  return `#UWorld::${step}::${qid.trim()}`;
}

export function uworldTopicToAnkiTags(topics: string[]): string[] {
  return topics.map((t) => `#UWorld::Step2::${t.replace(/\s+/g, "_")}`);
}
