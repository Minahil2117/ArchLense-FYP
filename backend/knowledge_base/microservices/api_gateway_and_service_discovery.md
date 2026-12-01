---
title: "API Gateway Pattern and Service Discovery in Cloud Microservices"
organization: "AWS Architecture Center & Microsoft Azure Architecture Center"
source_url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing"
category: "microservices"
topic: "api_gateway"
retrieval_date: "2026-11-29"
---

# API Gateway Pattern and Service Discovery in Cloud Microservices

## The Role of an API Gateway
In a microservices architecture, external clients (web apps, mobile apps, third-party consumers) must never connect directly to internal microservices. Doing so exposes internal topology, forces clients to handle dozens of separate protocol endpoints, and couples client applications to internal refactoring.

An **API Gateway** acts as the single reverse-proxy entry point for all external client requests, routing traffic, terminating security protocols, and managing cross-cutting concerns.

## Key Responsibilities of the API Gateway

1. **Request Routing and Path Dispatching:**
   Translates external REST endpoints to internal microservice instances (e.g., `/api/v1/orders` $\rightarrow$ `order-service:8080`).
2. **Protocol Translation:**
   Accepts standard HTTP/1.1, HTTP/2, or WebSocket connections from clients and translates them to lightweight internal protocols (such as gRPC or binary IPC) for intra-cluster communication.
3. **Cross-Cutting Concerns:**
   Centralizes authentication (OAuth 2.0 / OIDC verification), rate limiting, DDoS mitigation, SSL/TLS termination, CORS header handling, and request logging.
4. **Backend For Frontend (BFF) Variant:**
   Rather than a single monolithic gateway, deploy distinct gateways tailored to specific client personas (e.g., Mobile BFF vs Web BFF vs Third-Party Partner API Gateway).

## Service Discovery Mechanisms

In dynamic container environments (Kubernetes, ECS), container IP addresses and ports change continuously due to autoscaling, rolling deployments, and pod restarts.

### 1. Client-Side Service Discovery (e.g., Netflix Eureka)
The client service queries a service registry to obtain a list of healthy endpoint IPs for the target service, and executes local load-balancing algorithms (round-robin, least connections).

### 2. Server-Side Service Discovery (e.g., Kubernetes CoreDNS & Services)
The client sends requests to a stable virtual IP (ClusterIP) or DNS hostname (e.g., `http://payment-service.default.svc.cluster.local`). The underlying infrastructure or service proxy (kube-proxy / Envoy) resolves the endpoint and routes traffic to a healthy backend pod.

## Single Point of Failure (SPOF) Prevention for Gateways
Because all external traffic traverses the API Gateway, the gateway represents a catastrophic single point of failure if unmitigated:
- Deploy gateway instances across multiple Availability Zones behind a high-availability cloud load balancer (e.g., AWS ALB or Azure Application Gateway).
- Enforce automated horizontal autoscaling (CPU and network request count triggers).
- Implement timeout budgets and circuit breakers at the gateway layer to avoid gateway thread exhaustion when downstream microservices degrade.
