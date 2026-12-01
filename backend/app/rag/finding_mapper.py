"""
Finding Mapper module for ArchLens RAG.
Maps all deterministic rule engine finding codes (AP-01 through AP-12)
and rule metadata into targeted semantic queries and category filters.
"""
from typing import Dict, List, Optional
from pydantic import BaseModel


class FindingQueryMapping(BaseModel):
    rule_id: str
    semantic_query: str
    preferred_category: Optional[str]
    topic_keywords: List[str]


RULE_TO_QUERY_MAP: Dict[str, FindingQueryMapping] = {
    "AP-01": FindingQueryMapping(
        rule_id="AP-01",
        semantic_query="high service coupling efferent afferent coupling microservice boundaries bounded contexts event-driven decoupling",
        preferred_category="microservices",
        topic_keywords=["service_coupling", "microservice_boundaries", "event_driven"],
    ),
    "AP-02": FindingQueryMapping(
        rule_id="AP-02",
        semantic_query="shared database anti-pattern database per service data ownership schema coupling transactional outbox",
        preferred_category="microservices",
        topic_keywords=["database_per_service", "shared_database", "data_ownership"],
    ),
    "AP-03": FindingQueryMapping(
        rule_id="AP-03",
        semantic_query="circular dependency detection eliminating directed cycles microservices dependency inversion event broker",
        preferred_category="microservices",
        topic_keywords=["circular_dependencies", "dependency_inversion", "event_broker"],
    ),
    "AP-04": FindingQueryMapping(
        rule_id="AP-04",
        semantic_query="single point of failure SPOF high availability redundancy multi-AZ failover load balancer API gateway",
        preferred_category="scalability",
        topic_keywords=["single_point_of_failure", "high_availability", "redundancy"],
    ),
    "AP-05": FindingQueryMapping(
        rule_id="AP-05",
        semantic_query="long synchronous dependency chain latency compounding queue-based load leveling circuit breaker timeout budgets",
        preferred_category="scalability",
        topic_keywords=["sync_chain_inversion", "load_leveling", "circuit_breaker"],
    ),
    "AP-06": FindingQueryMapping(
        rule_id="AP-06",
        semantic_query="storage redundancy replication failover CDN caching object storage durability multi-AZ replicas",
        preferred_category="scalability",
        topic_keywords=["storage_redundancy_and_cdn", "replication", "failover"],
    ),
    "AP-07": FindingQueryMapping(
        rule_id="AP-07",
        semantic_query="scalability bottleneck horizontal scaling load balancing rate limiting caching database bottlenecks",
        preferred_category="scalability",
        topic_keywords=["load_balancing_and_rate_limiting", "caching_and_load_leveling"],
    ),
    "AP-08": FindingQueryMapping(
        rule_id="AP-08",
        semantic_query="asynchronous communication message broker event-driven architecture saga pattern load leveling",
        preferred_category="microservices",
        topic_keywords=["distributed_transactions", "sync_chain_inversion"],
    ),
    "AP-09": FindingQueryMapping(
        rule_id="AP-09",
        semantic_query="OWASP API security authentication boundary identity provider JWT zero trust mutual TLS secrets management",
        preferred_category="security",
        topic_keywords=["api_security", "service_security", "network_and_input_security"],
    ),
    "AP-12": FindingQueryMapping(
        rule_id="AP-12",
        semantic_query="observability distributed tracing OpenTelemetry centralized structured logging Prometheus metrics golden signals",
        preferred_category="cost_and_maintenance",
        topic_keywords=["cost_and_observability", "technical_debt_and_maintainability"],
    ),
}


def map_finding_to_query(
    rule_id: Optional[str] = None,
    rule_title: Optional[str] = None,
    category: Optional[str] = None,
    finding_description: Optional[str] = None,
) -> tuple[str, Optional[str]]:
    """
    Constructs an optimal semantic retrieval query and optional category filter
    from a deterministic finding.
    """
    if rule_id and rule_id in RULE_TO_QUERY_MAP:
        mapping = RULE_TO_QUERY_MAP[rule_id]
        query = mapping.semantic_query
        if finding_description:
            query = f"{query} {finding_description[:120]}"
        return query, mapping.preferred_category

    query_parts: List[str] = []
    if rule_title:
        query_parts.append(rule_title)
    if finding_description:
        query_parts.append(finding_description)

    cat_map = {
        "security": "security",
        "scalability": "scalability",
        "reliability": "scalability",
        "cost & maintenance": "cost_and_maintenance",
        "cost_and_maintenance": "cost_and_maintenance",
        "architecture": "microservices",
        "microservices": "microservices",
    }
    normalized_category = cat_map.get(category.lower().strip(), None) if category else None
    combined_query = " ".join(query_parts) if query_parts else "cloud microservices architecture best practices"
    return combined_query, normalized_category
