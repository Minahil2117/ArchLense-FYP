---
title: "Distributed Transactions and the Saga Pattern in Microservices"
organization: "Martin Fowler & Microsoft Azure Architecture Center"
source_url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/saga"
category: "microservices"
topic: "distributed_transactions"
retrieval_date: "2026-11-29"
---

# Distributed Transactions and the Saga Pattern in Microservices

## The Distributed Transaction Dilemma
In monolithic architectures, business workflows spanning multiple entities rely on ACID transactions enforced by a single relational database engine. In a microservices architecture adhering to Database-per-Service, each service manages its own private database. A multi-service business transaction (e.g., placing an order, authorizing payment, reserving inventory, and creating a shipping manifest) cannot be executed via local database transactions.

Traditional distributed transactions relying on **Two-Phase Commit (2PC)** or XA protocols require distributed locking across network boundaries. In cloud-native systems, 2PC is widely considered an anti-pattern:
- It creates tight runtime availability coupling: all participating databases must be online simultaneously.
- Locks held during the prepare and commit phases cause severe contention and latency spikes under concurrent traffic.
- Network partitions can leave distributed transactions in indeterminate locked states.

## The Saga Pattern: Eventual Consistency

A **Saga** is a sequence of local transactions where each transaction updates data within a single service and publishes an event or message to trigger the next local transaction in the workflow.

### Compensating Transactions
Because Sagas do not hold cross-service database locks, if a local transaction fails (e.g., payment is declined or inventory is out of stock), the Saga must execute **Compensating Transactions** to undo the changes made by preceding local transactions, ensuring eventual consistency.

## Saga Implementation Approaches

### 1. Choreography-Based Saga (Decentralized Events)
- Services publish and listen to domain events without a central coordinator.
- When `OrderService` creates a pending order, it publishes an `OrderCreated` event.
- `PaymentService` listens to `OrderCreated`, authorizes payment, and publishes `PaymentAuthorized`.
- `InventoryService` listens to `PaymentAuthorized`, reserves stock, and publishes `InventoryReserved`.
- **Advantages:** Simple to implement for small workflows, highly decoupled, no central point of coordination.
- **Disadvantages:** Can become difficult to track, understand, and debug as the number of participating services grows (event storming complexity).

### 2. Orchestration-Based Saga (Centralized Coordinator)
- A dedicated Saga Orchestrator service manages the transaction lifecycle by sending explicit commands to participant services and tracking their responses.
- If a step fails, the orchestrator issues commands to execute compensating transactions in reverse order.
- **Advantages:** Centralized visibility, easier auditing, clear state machine management, avoids cyclic event dependencies.
- **Disadvantages:** Risk of over-centralizing business logic in the orchestrator, requiring the orchestrator itself to be highly available.
