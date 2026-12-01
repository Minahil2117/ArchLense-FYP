import test from "node:test";
import assert from "node:assert/strict";

import {
  determineRAGPanelState,
  formatSimilarityPercentage,
  getOrgBadgeClass,
  getScoreBadgeClass,
  buildEmptyStateMessage,
  filterAndSortEvidence,
} from "../src/lib/ragUtils";
import { Finding, RAGEvidenceItem } from "../src/types/architecture";

const sampleEvidence: RAGEvidenceItem[] = [
  {
    chunk_id: "database_per_service#c00",
    content: "Each autonomous microservice must own its domain data exclusively.",
    title: "Database-per-Service Pattern and Shared Database Anti-Pattern",
    organization: "Martin Fowler & AWS Architecture Center",
    source_url: "https://martinfowler.com/articles/microservices.html",
    category: "microservices",
    topic: "database_per_service",
    section: "Executive Overview",
    similarity_score: 0.84,
    distance: 0.16,
  },
  {
    chunk_id: "owasp_microservices_security#c01",
    content: "Enforce mutual TLS and asymmetric JWT signature verification.",
    title: "OWASP API Security Principles",
    organization: "OWASP & Google Cloud Architecture Framework",
    source_url: "https://owasp.org/www-project-api-security/",
    category: "security",
    topic: "api_security",
    section: "Dual-Tier Authentication",
    similarity_score: 0.62,
    distance: 0.38,
  },
];

const sampleFinding: Finding = {
  finding_id: "f-ap02-01",
  rule_id: "AP-02",
  title: "Shared Database Dependency",
  category: "Architecture",
  severity: "High",
  status: "confirmed",
  description: "Services OrderSvc and PaymentSvc access OrderDB directly.",
  affected_nodes: ["OrderSvc", "PaymentSvc", "OrderDB"],
  evidence: { shared_database: "OrderDB" },
  recommendation: "Adopt Database-per-Service.",
};

test("determineRAGPanelState resolves loading, error, empty, and ready states correctly", () => {
  assert.equal(determineRAGPanelState(true, null, []), "loading");
  assert.equal(determineRAGPanelState(false, "Network timeout", []), "error");
  assert.equal(determineRAGPanelState(false, null, []), "empty");
  assert.equal(determineRAGPanelState(false, null, sampleEvidence), "ready");
});

test("formatSimilarityPercentage clamps and converts cosine scores cleanly", () => {
  assert.equal(formatSimilarityPercentage(0.8361), 84);
  assert.equal(formatSimilarityPercentage(1.2), 100);
  assert.equal(formatSimilarityPercentage(-0.1), 0);
});

test("getOrgBadgeClass and getScoreBadgeClass apply appropriate design tokens", () => {
  assert.ok(getOrgBadgeClass("AWS Well-Architected Framework").includes("amber"));
  assert.ok(getOrgBadgeClass("OWASP API Security").includes("rose"));
  assert.ok(getOrgBadgeClass("Microsoft Azure").includes("blue"));
  assert.ok(getScoreBadgeClass(85).includes("emerald"));
  assert.ok(getScoreBadgeClass(60).includes("indigo"));
  assert.ok(getScoreBadgeClass(30).includes("amber"));
});

test("buildEmptyStateMessage differentiates manual search, active finding, and idle prompt", () => {
  const searchEmpty = buildEmptyStateMessage(sampleFinding, "quantum server");
  assert.ok(searchEmpty.title.includes("quantum server"));

  const findingEmpty = buildEmptyStateMessage(sampleFinding);
  assert.ok(findingEmpty.title.includes("AP-02"));

  const idleEmpty = buildEmptyStateMessage(null);
  assert.ok(idleEmpty.title.includes("Select a deterministic finding"));
});

test("filterAndSortEvidence scopes categories and ranks by descending similarity", () => {
  const reversed = [...sampleEvidence].reverse();
  const allSorted = filterAndSortEvidence(reversed, "all");
  assert.equal(allSorted.length, 2);
  assert.equal(allSorted[0].chunk_id, "database_per_service#c00");

  const securityOnly = filterAndSortEvidence(reversed, "security");
  assert.equal(securityOnly.length, 1);
  assert.equal(securityOnly[0].category, "security");
});
