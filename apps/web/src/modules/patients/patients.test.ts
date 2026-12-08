import { describe, expect, it } from "vitest";
import {
  computeContactHmac,
  decryptContactField,
  encryptContactField,
  normalizeIndianPhone,
} from "./crypto";
import {
  toMaskedPatientProfileDto,
  toPatientSearchDto,
  type RawPatientRecord,
} from "./masking";

describe("Patient crypto, HMAC & role-based masking (M5)", () => {
  const secret = "test-secret-key-32-bytes-minimum";

  it("encrypts and decrypts contact fields with AES-256-GCM", () => {
    const cipher = encryptContactField("9876543210", secret);
    expect(cipher).not.toContain("9876543210");
    expect(decryptContactField(cipher, secret)).toBe("9876543210");
  });

  it("computes deterministic keyed HMAC for normalized Indian phone lookup", () => {
    const h1 = computeContactHmac(normalizeIndianPhone("+91 98765-43210"), secret);
    const h2 = computeContactHmac(normalizeIndianPhone("9876543210"), secret);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it("strips medical details from search results", () => {
    const raw: RawPatientRecord = {
      id: "p1",
      tenant_id: "t1",
      patient_number: "P-00001",
      full_name: "Aarav Mehta",
      date_of_birth: "1992-04-12",
      status: "active",
      created_at: "2026-12-08T10:00:00Z",
      clinical_summary: "SENSITIVE DIAGNOSIS",
    };

    const searchDto = toPatientSearchDto(raw);
    expect((searchDto as unknown as Record<string, unknown>).clinicalSummary).toBeUndefined();
    expect((searchDto as unknown as Record<string, unknown>).clinical_summary).toBeUndefined();
  });

  it("masks clinical records for receptionist while allowing doctor", () => {
    const raw: RawPatientRecord = {
      id: "p1",
      tenant_id: "t1",
      patient_number: "P-00001",
      full_name: "Aarav Mehta",
      date_of_birth: "1992-04-12",
      status: "active",
      created_at: "2026-12-08T10:00:00Z",
      clinical_summary: "SENSITIVE DIAGNOSIS",
    };

    const receptionistDto = toMaskedPatientProfileDto(raw, {
      userId: "u-rec",
      tenantId: "t1",
      roles: ["receptionist"],
    });
    expect(receptionistDto.canViewClinicalRecords).toBe(false);
    expect(receptionistDto.clinicalSummary).toBeUndefined();

    const doctorDto = toMaskedPatientProfileDto(raw, {
      userId: "u-doc",
      tenantId: "t1",
      roles: ["doctor"],
    });
    expect(doctorDto.canViewClinicalRecords).toBe(true);
    expect(doctorDto.clinicalSummary).toBe("SENSITIVE DIAGNOSIS");
  });
});
