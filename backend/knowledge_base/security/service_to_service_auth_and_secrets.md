---
title: "Service-to-Service Authentication, Mutual TLS, and Secrets Management"
organization: "CNCF & Google Cloud Architecture Framework"
source_url: "https://cloud.google.com/architecture/framework/security"
category: "security"
topic: "service_security"
retrieval_date: "2026-11-29"
---

# Service-to-Service Authentication, Mutual TLS, and Secrets Management

## Securing the East-West Microservices Mesh
In monolithic architectures, internal components communicate via in-memory function calls. In microservices, calls traverse network hardware (East-West traffic). Internal networks cannot be assumed secure: an attacker who breaches one container or gains network presence can sniff unencrypted traffic or spoof internal RPCs if inter-service security is neglected.

## Mutual TLS (mTLS) for Workload Identity

1. **Cryptographic Identity Verification:**
   Standard TLS authenticates only the server to the client. In Mutual TLS (mTLS), both the client and server present X.509 certificates issued by a trusted internal Certificate Authority (CA). Both sides cryptographically verify each other's identity before establishing an encrypted tunnel.
2. **Service Mesh Offloading (Envoy / Istio / Linkerd):**
   Rather than embedding complex certificate management, rotation, and TLS handshake logic into every application language codebase, deploy sidecar proxies (e.g., Envoy). The application communicates via plaintext `localhost` to its sidecar, and sidecars establish mTLS across network hops.
3. **SPIFFE / SPIRE Workload Attestation:**
   Utilize SPIFFE (Secure Production Identity Framework for Everyone) IDs (e.g., `spiffe://archlens.internal/ns/production/sa/payment-service`) to assign verifiable cryptographic identities to workloads based on kernel and container attestation.

## Centralized Secrets Management and Dynamic Credentials

### The Anti-Pattern: Static Inlined Secrets
Hardcoding database passwords, API tokens, or JWT signing keys in Git repositories, Docker images, or Kubernetes plaintext configmaps creates severe exposure risks.

### Modern Best Practices
- **External Secret Stores:** Inject secrets at runtime from HashiCorp Vault, AWS Secrets Manager, or Google Secret Manager.
- **Dynamic Ephemeral Credentials:** Rather than static passwords, generate short-lived database credentials (e.g., Vault database secrets engine) that expire automatically after 1 hour.
- **Automated Rotation:** Enforce non-disruptive rotation of cryptographic keys and database credentials without requiring service restarts.
- **Least Privilege Access:** Grant each microservice IAM permissions only to the specific secrets required for its bounded context.
