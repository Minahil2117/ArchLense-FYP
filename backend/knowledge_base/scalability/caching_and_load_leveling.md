---
title: "Distributed Caching, Cache Invalidation, and Load Leveling"
organization: "AWS Architecture Center & Microsoft Azure Architecture Center"
source_url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside"
category: "scalability"
topic: "caching_and_load_leveling"
retrieval_date: "2026-11-29"
---

# Distributed Caching, Cache Invalidation, and Load Leveling

## The Purpose of Caching in Distributed Systems
In a high-throughput microservices architecture, repeated relational or document queries for read-heavy entities create severe database bottlenecks and high read latency. An in-memory distributed cache (e.g., Redis or Memcached) provides sub-millisecond retrieval, shields primary databases from overload, and enables horizontal scaling.

## Core Caching Patterns

### 1. Cache-Aside (Lazy Loading)
- The microservice first checks the cache for the requested key.
- **Cache Hit:** The service returns the cached entity immediately.
- **Cache Miss:** The service queries the persistent database, writes the result to the cache with an expiration Time-To-Live (TTL), and returns the response.
- **Benefits:** Resilient to cache restarts (system continues functioning directly against the database), stores only accessed data.

### 2. Write-Through and Write-Behind
- **Write-Through:** The service writes to the cache and the database simultaneously. Ensures immediate read-after-write consistency at the expense of write latency.
- **Write-Behind (Write-Back):** The service writes immediately to the cache and asynchronously flushes dirty blocks to the database. Delivers maximum write throughput, but risks data loss if the cache node crashes before persistence occurs.

## Cache Invalidation and Expiration
Cache invalidation is a classic computer science challenge. Stale data can lead to business inconsistencies.
- **TTL Expiration:** Always attach a reasonable TTL to every cached key as a safety net against orphaned data.
- **Event-Driven Cache Eviction:** When a service mutates an entity (e.g., `ProductPriceUpdated`), it publishes a domain event. The caching layer or consuming services listen to the event and explicitly evict or update the cached key.

## Thundering Herd and Cache Stampede Mitigation
When an in-demand cache key expires under heavy concurrent traffic, hundreds of requests simultaneously encounter a cache miss and execute duplicate expensive database queries:
- **Mutex / Distributed Lock:** The first thread that discovers a cache miss acquires a short-lived lock to query the database and populate the cache. Competing threads wait briefly or return slightly stale data.
- **Probabilistic Early Expiration (XFetch):** Asynchronously refresh the cached value before the key strictly reaches its TTL expiration.
