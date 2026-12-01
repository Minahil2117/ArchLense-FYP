"""
Automated tests for JSONTopologyParser validation and normalization.
"""
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.parser.json_parser import JSONTopologyParser
from app.schemas.graph import NodeType, CommunicationType

client = TestClient(app)


def test_parse_valid_services_and_dependencies():
    payload = {
        "architecture_id": "JSON-001",
        "services": [
            {"id": "gw", "name": "API Gateway", "type": "gateway"},
            {"id": "order_svc", "name": "Order Service", "type": "service"},
            {"id": "payment_svc", "name": "Payment Service", "type": "service"},
            {"id": "shared_db", "name": "Order DB", "type": "database"},
        ],
        "dependencies": [
            {"source": "gw", "target": "order_svc", "type": "sync"},
            {"source": "gw", "target": "payment_svc", "type": "http"},
            {"source": "order_svc", "target": "shared_db", "type": "database"},
            {"source": "payment_svc", "target": "shared_db", "type": "db"},
        ],
    }

    graph = JSONTopologyParser.parse(payload)
    assert graph.architecture_id == "JSON-001"
    assert graph.source_format == "json"
    assert len(graph.nodes) == 4
    assert len(graph.edges) == 4

    node_map = {n.id: n for n in graph.nodes}
    assert node_map["gw"].type == NodeType.API_GATEWAY
    assert node_map["shared_db"].type == NodeType.DATABASE
    assert graph.edges[0].communication == CommunicationType.SYNC_HTTP
    assert graph.edges[2].communication == CommunicationType.DATABASE_ACCESS


def test_parse_canonical_nodes_and_edges():
    payload = {
        "nodes": [
            {"id": "svc1", "label": "Auth Service", "type": "service"},
            {"id": "mq", "label": "Kafka Bus", "type": "message_broker"},
        ],
        "edges": [
            {"source": "svc1", "target": "mq", "communication": "async_message", "protocol": "AMQP"}
        ],
    }
    graph = JSONTopologyParser.parse(payload)
    assert len(graph.nodes) == 2
    assert graph.edges[0].communication == CommunicationType.ASYNC_MESSAGE
    assert graph.edges[0].protocol == "AMQP"


def test_reject_dangling_edge_references():
    payload = {
        "services": [{"id": "svc1", "name": "Service 1", "type": "service"}],
        "dependencies": [{"source": "svc1", "target": "nonexistent_db", "type": "sync"}],
    }
    with pytest.raises(ValueError, match="undefined target node 'nonexistent_db'"):
        JSONTopologyParser.parse(payload)


def test_reject_empty_topology():
    with pytest.raises(ValueError, match="must contain at least one node"):
        JSONTopologyParser.parse({"nodes": [], "edges": []})


def test_duplicate_node_and_unknown_type_warnings():
    payload = {
        "nodes": [
            {"id": "s1", "name": "S1", "type": "service"},
            {"id": "s1", "name": "S1 Dup", "type": "service"},
            {"id": "s2", "name": "S2", "type": "custom_widget"},
        ],
        "edges": [{"source": "s1", "target": "s2", "type": "sync"}],
    }
    graph = JSONTopologyParser.parse(payload)
    assert len(graph.nodes) == 2
    assert len(graph.parse_warnings) == 2
    warning_types = {w.warning_type for w in graph.parse_warnings}
    assert "duplicate_node" in warning_types
    assert "unknown_node_type" in warning_types


def test_api_analyze_json_shared_database_detection():
    payload = {
        "json_data": {
            "services": [
                {"id": "orders", "name": "Order Service", "type": "service"},
                {"id": "billing", "name": "Billing Service", "type": "service"},
                {"id": "main_db", "name": "Core SQL DB", "type": "database"},
            ],
            "dependencies": [
                {"source": "orders", "target": "main_db", "type": "database"},
                {"source": "billing", "target": "main_db", "type": "database"},
            ],
        }
    }
    resp = client.post("/api/v1/architecture/analyze", json=payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["graph"]["source_format"] == "json"
    rule_ids = [f["rule_id"] for f in body["findings"]]
    assert "AP-02" in rule_ids


def test_api_parse_invalid_json_returns_clear_error():
    resp = client.post(
        "/api/v1/architecture/parse",
        json={"json_data": {"nodes": [{"id": "a"}], "edges": [{"source": "a", "target": "missing"}]}},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is False
    assert "missing" in body["error"]
