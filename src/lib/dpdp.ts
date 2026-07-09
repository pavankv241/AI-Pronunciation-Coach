export const DPDP_POLICY = {
  dataController: "Livo Pronunciation Coach (Assessment Demo)",
  processingPurpose:
    "Real-time pronunciation analysis of uploaded English speech audio",
  legalBasis: "Explicit user consent before audio upload",
  storage: "Ephemeral — audio is processed in memory and not persisted to disk or database",
  retention: "Audio buffers are discarded immediately after analysis completes (within 60 seconds)",
  residency:
    "Processing occurs on Vercel serverless functions; Groq Cloud API may process in US data centers. See privacy notice for details.",
  userRights: [
    "Right to withdraw consent at any time",
    "Right to request deletion of any personal data",
    "Right to access information about data processing",
    "Right to grievance redressal per DPDP Act 2023",
  ],
  consentVersion: "1.0",
  lastUpdated: "2026-07-08",
} as const;

export const CONSENT_TEXT =
  "I consent to uploading my voice recording for real-time pronunciation analysis. " +
  "My audio will be processed ephemerally and not stored permanently. " +
  "Processing may involve third-party AI services (Groq Cloud). " +
  "I have read the Privacy Notice and understand my rights under the DPDP Act 2023.";
