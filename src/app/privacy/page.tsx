import Link from "next/link";
import { DPDP_POLICY } from "@/lib/dpdp";

export const metadata = {
  title: "Privacy Notice | Pronunciation Coach",
  description: "Privacy and data protection notice under India's DPDP Act 2023",
};

export default function PrivacyPage() {
  return (
    <main className="flex-1 max-w-3xl mx-auto px-4 py-10">
      <Link
        href="/"
        className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
      >
        ← Back to app
      </Link>

      <h1 className="text-3xl font-bold text-slate-900 mt-6">Privacy Notice</h1>
      <p className="text-sm text-slate-500 mt-2">
        Last updated: {DPDP_POLICY.lastUpdated} · Consent version:{" "}
        {DPDP_POLICY.consentVersion}
      </p>

      <div className="prose prose-slate mt-8 space-y-6 text-slate-700">
        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            1. Data Controller
          </h2>
          <p>{DPDP_POLICY.dataController}</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            2. What We Process
          </h2>
          <p>
            When you use this app, we process your voice recording solely to
            analyze English pronunciation. We do not collect your name, email, or
            other identifying information unless you voluntarily provide it.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            3. Purpose & Legal Basis
          </h2>
          <p>
            <strong>Purpose:</strong> {DPDP_POLICY.processingPurpose}
          </p>
          <p>
            <strong>Legal basis:</strong> {DPDP_POLICY.legalBasis} under the
            Digital Personal Data Protection Act, 2023 (DPDP Act).
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            4. Storage & Retention
          </h2>
          <p>
            <strong>Storage:</strong> {DPDP_POLICY.storage}
          </p>
          <p>
            <strong>Retention:</strong> {DPDP_POLICY.retention}
          </p>
          <p>
            We do not maintain a database of user recordings, transcripts, or
            analysis results. Each session is stateless from a data persistence
            perspective.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            5. Data Residency & Third Parties
          </h2>
          <p>{DPDP_POLICY.residency}</p>
          <p>
            Audio is sent to Groq Cloud&apos;s Whisper API for speech-to-text and
            to Llama 3.1 for pronunciation feedback. Groq&apos;s
            data usage policies apply to data processed through their
            services. We recommend reviewing{" "}
            <a
              href="https://groq.com/privacy-policy"
              className="text-indigo-600 hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Groq&apos;s Privacy Policy
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            6. Your Rights (DPDP Act 2023)
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            {DPDP_POLICY.userRights.map((right) => (
              <li key={right}>{right}</li>
            ))}
          </ul>
          <p className="mt-3">
            To exercise your right to erasure, you may call{" "}
            <code className="text-sm bg-slate-100 px-1 rounded">
              POST /api/delete-data
            </code>
            . Since we do not store personal data, deletion is immediate and
            requires no further action on our part.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">7. Consent</h2>
          <p>
            You must provide explicit consent via checkbox before recording or
            uploading audio. You may withdraw consent at any time by not using
            the service. Withdrawal does not affect the lawfulness of processing
            prior to withdrawal.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">
            8. Children&apos;s Data
          </h2>
          <p>
            This service is not directed at children under 18 without verifiable
            parental consent, as required under the DPDP Act for processing
            children&apos;s personal data.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">9. Grievance</h2>
          <p>
            For data protection grievances, contact the Data Protection Board of
            India as established under the DPDP Act, or raise concerns through
            the grievance mechanism of the data fiduciary operating this
            service.
          </p>
        </section>
      </div>
    </main>
  );
}
