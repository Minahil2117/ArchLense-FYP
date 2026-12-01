---
title: "Horizontal Scaling, Load Balancing, Rate Limiting, and Disaster Recovery"
organization: "Google Cloud Architecture Framework & AWS Architecture Center"
source_url: "https://cloud.google.com/architecture/framework/scalability"
category: "scalability"
topic: "load_balancing_and_rate_limiting"
retrieval_date: "2026-11-29"
---

# Horizontal Scaling, Load Balancing, Rate Limiting, and Disaster Recovery

## Horizontal vs Vertical Scaling
- **Vertical Scaling (Scale-Up):** Increasing CPU, RAM, or disk IOPS on an existing node. Bounded by hardware limits and often requires downtime during instance resizing.
- **Horizontal Scaling (Scale-Out):** Adding stateless service replicas behind a load balancer. Enables elastic capacity, multi-zone high availability, and zero-downtime rolling upgrades.
- To scale horizontally, microservices must be **stateless**: externalize user sessions, locks, and temporary workflow state to distributed stores like Redis or relational databases.

## Load Balancing and Health Checks
Deploy Layer 7 (HTTP/gRPC) load balancers (e.g., AWS ALB, NGINX, Envoy) in front of service clusters:
- **Active Health Probes:** Configure readiness probes (`/health/ready`) and liveness probes (`/health/live`) so load balancers drain unhealthy containers immediately without dropping client traffic.
- **Connection Draining:** Allow in-flight requests to finish cleanly during scale-down or rolling deployments before terminating pods.

## Rate Limiting and Throttling
Rate limiting protects shared services, databases, and API Gateways from burst overload, noisy neighbors, and Denial-of-Service attacks:
- **Token Bucket / Leaky Bucket:** Enforce per-tenant, per-IP, or per-API-key quotas at the API Gateway using distributed Redis counters.
- **Load Shedding:** Return HTTP `429 Too Many Requests` with a `Retry-After` header early at the edge rather than allowing queues and threads inside backend services to saturate.

## Disaster Recovery (RTO and RPO)
- **Recovery Time Objective (RTO):** Maximum tolerable downtime after an incident.
- **Recovery Point Objective (RPO):** Maximum tolerable data loss interval.
- Implement automated cross-region database backups, infrastructure-as-code (Terraform/IaC) recovery pipelines, and periodic chaos engineering failover drills to validate disaster recovery guarantees.
