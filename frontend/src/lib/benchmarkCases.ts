export interface BenchmarkCase {
  case_id: string;
  domain: string;
  name: string;
  description: string;
  mermaid: string;
  expected_count: number;
}

export const BENCHMARK_CASES: BenchmarkCase[] = [
  {
    "case_id": "ARCH-001",
    "domain": "E-commerce",
    "name": "Balanced e-commerce baseline",
    "description": "A reasonably separated e-commerce architecture with distinct service-owned databases, a cache, an API gateway, and asynchronous notifications. This is a baseline, not proof of production readiness.",
    "mermaid": "flowchart LR\n  Client[Web Client] --> Gateway[API Gateway]\n  Gateway --> Auth[Auth Service]\n  Gateway --> Catalog[Catalog Service]\n  Gateway --> Order[Order Service]\n  Gateway --> Payment[Payment Service]\n  Gateway --> Inventory[Inventory Service]\n  Auth --> AuthDB[(Auth DB)]\n  Catalog --> CatalogDB[(Catalog DB)]\n  Catalog --> Cache[(Redis Cache)]\n  Order --> OrderDB[(Order DB)]\n  Payment --> PaymentDB[(Payment DB)]\n  Inventory --> InventoryDB[(Inventory DB)]\n  Order -.-> Broker[Message Broker]\n  Payment -.-> Broker\n  Inventory -.-> Broker\n  Broker --> Notify[Notification Service]",
    "expected_count": 0
  },
  {
    "case_id": "ARCH-002",
    "domain": "E-commerce",
    "name": "Shared database across business services",
    "description": "Several independently deployed business services directly access one shared relational database.",
    "mermaid": "flowchart LR\n  Client[Web Client] --> Gateway[API Gateway]\n  Gateway --> User[User Service]\n  Gateway --> Order[Order Service]\n  Gateway --> Payment[Payment Service]\n  Gateway --> Inventory[Inventory Service]\n  User --> SharedDB[(Shared PostgreSQL)]\n  Order --> SharedDB\n  Payment --> SharedDB\n  Inventory --> SharedDB",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-003",
    "domain": "E-commerce",
    "name": "Long synchronous checkout chain",
    "description": "Checkout depends on a long sequence of synchronous service calls. The diagram makes the chain explicit; it does not prove an outage will occur.",
    "mermaid": "flowchart LR\n  Client[Web Client] --> Gateway[API Gateway]\n  Gateway --> Checkout[Checkout Service]\n  Checkout --> User[User Service]\n  User --> Pricing[Pricing Service]\n  Pricing --> Inventory[Inventory Service]\n  Inventory --> Payment[Payment Service]\n  Payment --> Tax[Tax Service]\n  Tax --> Order[Order Service]\n  Order --> OrderDB[(Order DB)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-004",
    "domain": "E-commerce",
    "name": "Shared database and single gateway dependency",
    "description": "Multiple services share a database, and all client traffic enters through one gateway. The database issue is confirmed; gateway redundancy is not evidenced.",
    "mermaid": "flowchart LR\n  Client[Web Client] --> Gateway[API Gateway]\n  Gateway --> User[User Service]\n  Gateway --> Order[Order Service]\n  Gateway --> Catalog[Catalog Service]\n  User --> SharedDB[(Shared PostgreSQL)]\n  Order --> SharedDB\n  Catalog --> SharedDB\n  Gateway --> Auth[Auth Service]",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-005",
    "domain": "Banking",
    "name": "Banking service with separated data ownership",
    "description": "A banking baseline with separate account, transfer, and customer data stores, plus an event broker for notifications.",
    "mermaid": "flowchart LR\n  Mobile[Mobile Banking App] --> Gateway[API Gateway]\n  Gateway --> Auth[Identity Service]\n  Gateway --> Account[Account Service]\n  Gateway --> Transfer[Transfer Service]\n  Gateway --> Customer[Customer Service]\n  Account --> AccountDB[(Account DB)]\n  Transfer --> TransferDB[(Transfer DB)]\n  Customer --> CustomerDB[(Customer DB)]\n  Transfer -.-> Broker[Event Broker]\n  Broker --> Notify[Notification Service]",
    "expected_count": 0
  },
  {
    "case_id": "ARCH-006",
    "domain": "Banking",
    "name": "Circular service dependencies",
    "description": "Account and Transfer services synchronously depend on each other, forming a directed cycle.",
    "mermaid": "flowchart LR\n  Client[Banking Client] --> Gateway[API Gateway]\n  Gateway --> Account[Account Service]\n  Gateway --> Transfer[Transfer Service]\n  Account --> Transfer\n  Transfer --> Account\n  Account --> AccountDB[(Account DB)]\n  Transfer --> TransferDB[(Transfer DB)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-007",
    "domain": "Banking",
    "name": "No authentication component shown",
    "description": "The diagram shows client access to internal banking services without an explicit identity/authentication component. Absence from the diagram is not proof that authentication is absent in deployment.",
    "mermaid": "flowchart LR\n  Mobile[Mobile Banking App] --> Account[Account Service]\n  Mobile --> Transfer[Transfer Service]\n  Account --> AccountDB[(Account DB)]\n  Transfer --> TransferDB[(Transfer DB)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-008",
    "domain": "Banking",
    "name": "Shared ledger database and synchronous chain",
    "description": "Account, Transfer, and Reporting services share one ledger database; transfer processing also has a multi-hop synchronous path.",
    "mermaid": "flowchart LR\n  Client[Banking Client] --> Gateway[API Gateway]\n  Gateway --> Transfer[Transfer Service]\n  Transfer --> Fraud[Fraud Check Service]\n  Fraud --> Account[Account Service]\n  Account --> Limits[Limits Service]\n  Transfer --> Ledger[(Shared Ledger DB)]\n  Account --> Ledger\n  Limits --> Ledger\n  Reporting[Reporting Service] --> Ledger",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-009",
    "domain": "Food Delivery",
    "name": "Event-driven delivery platform baseline",
    "description": "A food-delivery baseline using service-owned data stores and asynchronous events for order lifecycle updates.",
    "mermaid": "flowchart LR\n  App[Customer App] --> Gateway[API Gateway]\n  Gateway --> Order[Order Service]\n  Gateway --> Restaurant[Restaurant Service]\n  Gateway --> Delivery[Delivery Service]\n  Order --> OrderDB[(Order DB)]\n  Restaurant --> RestaurantDB[(Restaurant DB)]\n  Delivery --> DeliveryDB[(Delivery DB)]\n  Order -.-> Broker[Message Broker]\n  Restaurant -.-> Broker\n  Delivery -.-> Broker\n  Broker --> Tracking[Tracking Updates]\n  Broker --> Notify[Notification Service]",
    "expected_count": 0
  },
  {
    "case_id": "ARCH-010",
    "domain": "Food Delivery",
    "name": "High service coupling through synchronous calls",
    "description": "Many services depend directly on one another, creating a dense synchronous dependency network.",
    "mermaid": "flowchart LR\n  Gateway[API Gateway] --> Order[Order Service]\n  Gateway --> Restaurant[Restaurant Service]\n  Gateway --> Delivery[Delivery Service]\n  Order --> Restaurant\n  Order --> Delivery\n  Order --> Payment[Payment Service]\n  Restaurant --> Delivery\n  Restaurant --> Payment\n  Delivery --> Payment\n  Payment --> Order",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-011",
    "domain": "Food Delivery",
    "name": "Synchronous tracking fan-out bottleneck",
    "description": "A tracking service synchronously calls several downstream services for each request.",
    "mermaid": "flowchart LR\n  App[Customer App] --> Gateway[API Gateway]\n  Gateway --> Tracking[Tracking Service]\n  Tracking --> Driver[Driver Service]\n  Tracking --> Map[Mapping Service]\n  Tracking --> ETA[ETA Service]\n  Tracking --> Restaurant[Restaurant Service]\n  Driver --> DriverDB[(Driver DB)]\n  ETA --> LocationDB[(Location DB)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-012",
    "domain": "Food Delivery",
    "name": "Shared data and missing asynchronous order events",
    "description": "Order, Restaurant, and Delivery services share one database. Order lifecycle updates are represented only as synchronous calls.",
    "mermaid": "flowchart LR\n  App[Customer App] --> Gateway[API Gateway]\n  Gateway --> Order[Order Service]\n  Order --> Restaurant[Restaurant Service]\n  Restaurant --> Delivery[Delivery Service]\n  Order --> SharedDB[(Shared Delivery DB)]\n  Restaurant --> SharedDB\n  Delivery --> SharedDB",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-013",
    "domain": "Streaming",
    "name": "Streaming platform with event pipeline baseline",
    "description": "A streaming architecture with separate ingest, processing, catalog, and playback services, plus an event pipeline.",
    "mermaid": "flowchart LR\n  Client[Streaming Client] --> Gateway[API Gateway]\n  Gateway --> Playback[Playback Service]\n  Gateway --> Catalog[Catalog Service]\n  Gateway --> Auth[Auth Service]\n  Playback --> CDN[Content Delivery Network]\n  Catalog --> CatalogDB[(Catalog DB)]\n  Auth --> AuthDB[(Auth DB)]\n  Ingest[Ingest Service] --> Broker[Event Stream]\n  Broker --> Transcode[Transcoding Workers]\n  Transcode --> ObjectStore[(Media Object Storage)]",
    "expected_count": 0
  },
  {
    "case_id": "ARCH-014",
    "domain": "Streaming",
    "name": "Central synchronous processing bottleneck",
    "description": "All ingest and transcoding requests pass through one central processing service and synchronous worker chain.",
    "mermaid": "flowchart LR\n  Upload[Content Upload] --> Ingest[Ingest Service]\n  Ingest --> Transcode[Transcoding Service]\n  Transcode --> Metadata[Metadata Service]\n  Metadata --> MediaDB[(Media Metadata DB)]\n  Metadata --> Storage[(Media Storage)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-015",
    "domain": "Streaming",
    "name": "Single depicted storage dependency",
    "description": "The playback service depends on one depicted media storage component. The diagram does not show replication or alternate regions.",
    "mermaid": "flowchart LR\n  Client[Streaming Client] --> Gateway[API Gateway]\n  Gateway --> Playback[Playback Service]\n  Playback --> MediaStore[(Media Object Storage)]\n  Playback --> Metadata[Metadata Service]\n  Metadata --> MetadataDB[(Metadata DB)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-016",
    "domain": "Streaming",
    "name": "Synchronous playback chain and shared metadata database",
    "description": "Playback depends on a long synchronous path and several services share metadata storage.",
    "mermaid": "flowchart LR\n  Client[Streaming Client] --> Gateway[API Gateway]\n  Gateway --> Playback[Playback Service]\n  Playback --> Entitlement[Entitlement Service]\n  Entitlement --> Profile[Profile Service]\n  Profile --> Recommendation[Recommendation Service]\n  Playback --> SharedDB[(Shared Metadata DB)]\n  Profile --> SharedDB\n  Recommendation --> SharedDB",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-017",
    "domain": "Healthcare",
    "name": "Separated clinical services baseline",
    "description": "A healthcare platform with separate patient, appointment, and billing stores, plus a notification event broker.",
    "mermaid": "flowchart LR\n  Portal[Patient Portal] --> Gateway[API Gateway]\n  Gateway --> Patient[Patient Service]\n  Gateway --> Appointment[Appointment Service]\n  Gateway --> Billing[Billing Service]\n  Patient --> PatientDB[(Patient DB)]\n  Appointment --> AppointmentDB[(Appointment DB)]\n  Billing --> BillingDB[(Billing DB)]\n  Appointment -.-> Broker[Event Broker]\n  Billing -.-> Broker\n  Broker --> Notify[Notification Service]",
    "expected_count": 0
  },
  {
    "case_id": "ARCH-018",
    "domain": "Healthcare",
    "name": "Shared patient database ownership",
    "description": "Patient, Appointment, and Billing services all access the same patient database.",
    "mermaid": "flowchart LR\n  Portal[Patient Portal] --> Gateway[API Gateway]\n  Gateway --> Patient[Patient Service]\n  Gateway --> Appointment[Appointment Service]\n  Gateway --> Billing[Billing Service]\n  Patient --> PatientDB[(Shared Patient DB)]\n  Appointment --> PatientDB\n  Billing --> PatientDB",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-019",
    "domain": "Healthcare",
    "name": "Direct client access to internal services",
    "description": "The client connects directly to multiple internal services; no gateway or identity boundary is represented.",
    "mermaid": "flowchart LR\n  Portal[Patient Portal] --> Patient[Patient Service]\n  Portal --> Appointment[Appointment Service]\n  Portal --> Records[Medical Records Service]\n  Patient --> PatientDB[(Patient DB)]\n  Appointment --> AppointmentDB[(Appointment DB)]\n  Records --> RecordsDB[(Records DB)]",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-020",
    "domain": "Healthcare",
    "name": "Shared database, synchronous chain, and security evidence gap",
    "description": "A medical-record request passes through a synchronous chain; multiple services share one database. Authentication is not depicted.",
    "mermaid": "flowchart LR\n  Portal[Patient Portal] --> Gateway[API Gateway]\n  Gateway --> Records[Medical Records Service]\n  Records --> Consent[Consent Service]\n  Consent --> Patient[Patient Service]\n  Patient --> Audit[Audit Service]\n  Records --> SharedDB[(Shared Clinical DB)]\n  Patient --> SharedDB\n  Audit --> SharedDB",
    "expected_count": 3
  },
  {
    "case_id": "ARCH-021",
    "domain": "Social Media",
    "name": "Social platform with independent domains",
    "description": "A social platform with separated user, post, and media data, plus an asynchronous feed event pipeline.",
    "mermaid": "flowchart LR\n  Client[Social App] --> Gateway[API Gateway]\n  Gateway --> User[User Service]\n  Gateway --> Post[Post Service]\n  Gateway --> Feed[Feed Service]\n  Gateway --> Media[Media Service]\n  User --> UserDB[(User DB)]\n  Post --> PostDB[(Post DB)]\n  Feed --> FeedDB[(Feed DB)]\n  Media --> ObjectStore[(Object Storage)]\n  Post -.-> Broker[Event Broker]\n  Broker --> Feed\n  Broker --> Notify[Notification Service]",
    "expected_count": 0
  },
  {
    "case_id": "ARCH-022",
    "domain": "Social Media",
    "name": "Excessive coupling and circular dependencies",
    "description": "User, Post, and Feed services have dense synchronous dependencies and a directed cycle.",
    "mermaid": "flowchart LR\n  Gateway[API Gateway] --> User[User Service]\n  Gateway --> Post[Post Service]\n  Gateway --> Feed[Feed Service]\n  User --> Post\n  Post --> Feed\n  Feed --> User\n  Post --> User",
    "expected_count": 2
  },
  {
    "case_id": "ARCH-023",
    "domain": "Social Media",
    "name": "Observability not evidenced",
    "description": "A social platform topology shows services and data stores but no logging, metrics, tracing, or monitoring components.",
    "mermaid": "flowchart LR\n  Client[Social App] --> Gateway[API Gateway]\n  Gateway --> User[User Service]\n  Gateway --> Post[Post Service]\n  Gateway --> Feed[Feed Service]\n  User --> UserDB[(User DB)]\n  Post --> PostDB[(Post DB)]\n  Feed --> FeedDB[(Feed DB)]",
    "expected_count": 1
  },
  {
    "case_id": "ARCH-024",
    "domain": "Social Media",
    "name": "Shared datastore, dense sync dependencies, and central feed fan-out",
    "description": "Multiple services share one database; feed requests synchronously fan out to several dependencies.",
    "mermaid": "flowchart LR\n  Client[Social App] --> Gateway[API Gateway]\n  Gateway --> Feed[Feed Service]\n  Feed --> User[User Service]\n  Feed --> Post[Post Service]\n  Feed --> Recommendation[Recommendation Service]\n  Feed --> Media[Media Service]\n  User --> SharedDB[(Shared Social DB)]\n  Post --> SharedDB\n  Recommendation --> SharedDB\n  Media --> SharedDB",
    "expected_count": 2
  }
];
