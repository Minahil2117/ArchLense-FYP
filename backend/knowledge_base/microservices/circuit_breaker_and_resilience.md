---
title: "Circuit Breaker Pattern and Transient Fault Handling in Microservices"
organization: "Microsoft Azure Architecture Center & Martin Fowler"
source_url: "https://martinfowler.com/bliki/CircuitBreaker.html"
category: "microservices"
topic: "circuit_breaker"
retrieval_date: "2026-11-29"
---

# Circuit Breaker Pattern and Transient Fault Handling in Microservices

## The Need for Resilience Patterns
In a distributed cloud architecture, network hiccups, high downstream load, and transient service failures are inevitable. If a client service continues sending synchronous requests to an already unresponsive or overloaded dependency, the caller exhausts its own execution threads and connection pools, causing cascading failures across upstream callers.

The **Circuit Breaker Pattern** acts as an electrical circuit breaker: it detects consecutive failures, trips to fail-fast immediately, and resets automatically when the downstream service recovers.

## Circuit Breaker States and Transitions

1. **Closed State:**
   - Normal operation: requests pass through to the downstream service.
   - The circuit breaker monitors error counts, HTTP 5xx responses, and request timeouts.
   - If failures exceed a configured threshold within a rolling time window (e.g., 50% failure rate over 20 requests), the circuit trips to **Open**.
2. **Open State:**
   - Fail-Fast mode: requests are rejected immediately without attempting a network call.
   - The circuit breaker returns a default fallback response, cached result, or explicit error immediately.
   - Prevents caller resource exhaustion and gives the failing downstream service time to recover.
3. **Half-Open State:**
   - After a configured cooldown duration (e.g., 30 seconds), the circuit transitions to **Half-Open**.
   - A limited number of trial probe requests are permitted through.
   - If the trial requests succeed, the downstream service is healthy, and the circuit resets to **Closed**.
   - If any trial request fails, the circuit returns to **Open** for another cooldown interval.

## Complementary Resilience Patterns

### 1. Retry with Exponential Backoff and Jitter
- Never execute immediate tight retries, which amplify load on failing services.
- Apply exponential backoff ($t = 2^n \times \text{base\_delay}$) combined with full random jitter to decorrelate burst retries from competing callers.

### 2. Bulkhead Pattern
- Segregate critical connection pools and thread pools so that degradation in one integration partner (such as a third-party SMS provider) cannot starve threads reserved for critical operations (such as processing payments).

### 3. Graceful Fallbacks
- Provide graceful degradation: when product recommendation services are offline, return popular top-seller static lists rather than failing the entire shopping experience.
