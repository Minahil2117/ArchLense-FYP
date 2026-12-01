---
title: "Detecting and Eliminating Circular Dependencies in Microservices"
organization: "Google Cloud Architecture Framework & CNCF"
source_url: "https://cloud.google.com/architecture/framework/system-design"
category: "microservices"
topic: "circular_dependencies"
retrieval_date: "2026-11-29"
---

# Detecting and Eliminating Circular Dependencies in Microservices

## Problem Statement
A circular dependency (directed dependency cycle) occurs when two or more microservices depend on each other directly or indirectly, forming a closed loop (e.g., Service $A \rightarrow$ Service $B \rightarrow$ Service $A$, or Service $A \rightarrow$ Service $B \rightarrow$ Service $C \rightarrow$ Service $A$). 

In graph theory, the microservice architecture should form a Directed Acyclic Graph (DAG). Introducing directed cycles is one of the most severe microservices anti-patterns, causing systemic instability, operational gridlock, and fragile runtime behaviors.

## Risks and Failure Modes of Cyclic Dependencies

1. **Distributed Deadlocks and Request Recursion:**
   When Service A receives an incoming request, invokes Service B, and Service B synchronously calls back into Service A (or through an intermediary C), thread pools, database connections, and memory can quickly become exhausted. Infinite recursion or deadlock ensues under concurrent load.
2. **Circular Startup Deadlocks:**
   During system initialization, container orchestration (such as Kubernetes pods), or cold disaster recovery restarts, services that query each other's readiness or configuration endpoints simultaneously will block indefinitely, preventing the cluster from reaching a healthy state.
3. **Impossibility of Independent Deployment:**
   Services in a cycle cannot be independently deployed or versioned. A breaking API change in any participant in the cycle creates a chicken-and-egg problem during rolling upgrades.
4. **Cascading Distributed Failures:**
   A timeout, error, or retry loop in any participant in the cycle circulates continuously around the loop, amplifying network traffic and causing rapid degradation of all involved services.

## Remediation Patterns

### 1. Dependency Inversion Principle (DIP) at System Level
If Service A needs data or actions from Service B, but Service B also calls Service A:
- Analyze which service is high-level domain policy and which is low-level utility.
- Introduce an abstraction or separate contract so that the dependency direction is inverted, ensuring dependencies point in a single direction down the architectural hierarchy.

### 2. Introduce an Asynchronous Event Broker
Replace synchronous bi-directional REST calls with asynchronous publish-subscribe messaging:
- Service A performs its action and publishes an event (e.g., `OrderProcessed`).
- Service B consumes the event asynchronously. When Service B finishes its work, it publishes its own distinct event (e.g., `PaymentAuthorized`), which Service A or other consumers can handle without a synchronous back-call.
- Because publishers have no runtime dependency on consumers, cycles are mathematically eliminated.

### 3. Extract Common Shared Logic into a Third Service
If Service A and Service B call each other to access shared domain calculations, state, or validation:
- Extract the mutually referenced functionality into a new, independent downstream service (e.g., Service C).
- Both Service A and Service B now depend unidirectionally on Service C ($A \rightarrow C$ and $B \rightarrow C$), maintaining a clean DAG.

### 4. Workflow Orchestration / Saga Coordinator
When a complex business process requires bidirectional coordination between services:
- Introduce an explicit Workflow Orchestrator (e.g., using Temporal, AWS Step Functions, or a dedicated Saga coordinator).
- The orchestrator commands Service A, awaits completion, then commands Service B, eliminating peer-to-peer circular coupling.
