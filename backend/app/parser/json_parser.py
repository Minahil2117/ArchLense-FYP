"""
JSON Architecture Topology Parser for ArchLens.
Validates structured JSON architecture definitions and normalizes them into ArchitectureGraph.
Supports both canonical ArchitectureGraph schemas (nodes/edges) and high-level (services/dependencies) topologies.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator
from ..schemas.graph import (
    ArchitectureGraph,
    Node,
    Edge,
    NodeType,
    CommunicationType,
    ParseWarning,
)


NODE_TYPE_ALIASES: Dict[str, NodeType] = {
    "service": NodeType.SERVICE,
    "microservice": NodeType.SERVICE,
    "app": NodeType.SERVICE,
    "database": NodeType.DATABASE,
    "db": NodeType.DATABASE,
    "sql": NodeType.DATABASE,
    "nosql": NodeType.DATABASE,
    "cache": NodeType.CACHE,
    "redis": NodeType.CACHE,
    "memcached": NodeType.CACHE,
    "broker": NodeType.MESSAGE_BROKER,
    "message_broker": NodeType.MESSAGE_BROKER,
    "queue": NodeType.MESSAGE_BROKER,
    "kafka": NodeType.MESSAGE_BROKER,
    "rabbitmq": NodeType.MESSAGE_BROKER,
    "gateway": NodeType.API_GATEWAY,
    "api_gateway": NodeType.API_GATEWAY,
    "ingress": NodeType.API_GATEWAY,
    "client": NodeType.CLIENT,
    "frontend": NodeType.CLIENT,
    "web": NodeType.CLIENT,
    "mobile": NodeType.CLIENT,
    "user": NodeType.CLIENT,
    "external_service": NodeType.EXTERNAL_SERVICE,
    "external": NodeType.EXTERNAL_SERVICE,
    "load_balancer": NodeType.LOAD_BALANCER,
    "lb": NodeType.LOAD_BALANCER,
    "alb": NodeType.LOAD_BALANCER,
    "unknown": NodeType.UNKNOWN,
}


COMMUNICATION_TYPE_ALIASES: Dict[str, CommunicationType] = {
    "sync": CommunicationType.SYNC_HTTP,
    "sync_http": CommunicationType.SYNC_HTTP,
    "synchronous": CommunicationType.SYNC_HTTP,
    "http": CommunicationType.SYNC_HTTP,
    "rest": CommunicationType.SYNC_HTTP,
    "grpc": CommunicationType.GRPC,
    "rpc": CommunicationType.SYNC_HTTP,
    "async": CommunicationType.ASYNC_MESSAGE,
    "async_message": CommunicationType.ASYNC_MESSAGE,
    "asynchronous": CommunicationType.ASYNC_MESSAGE,
    "event": CommunicationType.ASYNC_MESSAGE,
    "message": CommunicationType.ASYNC_MESSAGE,
    "pubsub": CommunicationType.ASYNC_MESSAGE,
    "queue": CommunicationType.ASYNC_MESSAGE,
    "database": CommunicationType.DATABASE_ACCESS,
    "database_access": CommunicationType.DATABASE_ACCESS,
    "db": CommunicationType.DATABASE_ACCESS,
    "sql": CommunicationType.DATABASE_ACCESS,
    "unknown": CommunicationType.UNKNOWN,
}


class JSONNodeInput(BaseModel):
    id: str = Field(..., min_length=1, description="Unique node ID")
    name: Optional[str] = Field(None, description="Human-readable node label")
    label: Optional[str] = Field(None, description="Alternative field for node label")
    type: Optional[str] = Field("service", description="Component type: service, database, cache, broker, gateway, client")
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)

    @field_validator("id")
    @classmethod
    def validate_id_not_blank(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Node ID cannot be empty or whitespace.")
        return s


class JSONEdgeInput(BaseModel):
    source: str = Field(..., min_length=1, description="Source node ID")
    target: str = Field(..., min_length=1, description="Target node ID")
    type: Optional[str] = Field(None, description="Communication type alias (sync, async, grpc, database)")
    communication: Optional[str] = Field(None, description="Canonical communication field")
    protocol: Optional[str] = Field(None, description="Optional protocol label (HTTP, REST, SQL, AMQP)")
    label: Optional[str] = Field(None, description="Optional relationship label or protocol")
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)

    @field_validator("source", "target")
    @classmethod
    def validate_endpoint_not_blank(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Edge source/target ID cannot be empty or whitespace.")
        return s


class JSONTopologySchema(BaseModel):
    architecture_id: Optional[str] = Field(default="JSON-ARCH-001")
    nodes: Optional[List[JSONNodeInput]] = None
    edges: Optional[List[JSONEdgeInput]] = None
    services: Optional[List[JSONNodeInput]] = None
    dependencies: Optional[List[JSONEdgeInput]] = None
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)


class JSONTopologyParser:
    @staticmethod
    def parse(data: Dict[str, Any]) -> ArchitectureGraph:
        """
        Parses and validates structured JSON topology dictionary into normalized ArchitectureGraph.
        Raises ValueError with clear error messages on malformed inputs or dangling edge references.
        """
        if not isinstance(data, dict):
            raise ValueError(f"JSON architecture input must be a dictionary/object, got {type(data).__name__}.")

        try:
            parsed_input = JSONTopologySchema(**data)
        except Exception as e:
            raise ValueError(f"Invalid JSON architecture schema: {e}")

        raw_nodes = parsed_input.nodes if parsed_input.nodes is not None else (parsed_input.services or [])
        raw_edges = parsed_input.edges if parsed_input.edges is not None else (parsed_input.dependencies or [])

        if not raw_nodes and not raw_edges:
            raise ValueError("JSON architecture must contain at least one node or service definition.")

        graph = ArchitectureGraph(
            architecture_id=parsed_input.architecture_id or "JSON-ARCH-001",
            source_format="json",
            metadata=parsed_input.metadata or {},
        )
        node_ids = set()

        # 1. Parse and validate nodes
        for idx, item in enumerate(raw_nodes):
            nid = item.id.strip()
            if nid in node_ids:
                graph.parse_warnings.append(
                    ParseWarning(
                        line_number=idx + 1,
                        warning_type="duplicate_node",
                        message=f"Duplicate node ID '{nid}' detected. Keeping first definition.",
                    )
                )
                continue

            node_ids.add(nid)
            display_label = item.name or item.label or nid

            raw_type = (item.type or "service").lower().strip()
            node_type = NODE_TYPE_ALIASES.get(raw_type, NodeType.UNKNOWN)
            if node_type == NodeType.UNKNOWN and raw_type != "unknown":
                graph.parse_warnings.append(
                    ParseWarning(
                        line_number=idx + 1,
                        warning_type="unknown_node_type",
                        message=f"Unrecognized node type '{item.type}' for node '{nid}'. Defaulting to UNKNOWN.",
                    )
                )

            graph.nodes.append(
                Node(
                    id=nid,
                    label=display_label,
                    type=node_type,
                    metadata=item.metadata or {},
                )
            )

        # 2. Parse and validate edges
        for idx, item in enumerate(raw_edges):
            src = item.source.strip()
            tgt = item.target.strip()

            if src not in node_ids:
                raise ValueError(f"Edge #{idx + 1} references undefined source node '{src}'.")
            if tgt not in node_ids:
                raise ValueError(f"Edge #{idx + 1} references undefined target node '{tgt}'.")

            raw_comm = (item.communication or item.type or "sync").lower().strip()
            comm_type = COMMUNICATION_TYPE_ALIASES.get(raw_comm, CommunicationType.SYNC_HTTP)

            graph.edges.append(
                Edge(
                    source=src,
                    target=tgt,
                    communication=comm_type,
                    protocol=item.protocol,
                    label=item.label or "",
                    metadata=item.metadata or {},
                )
            )

        return graph
