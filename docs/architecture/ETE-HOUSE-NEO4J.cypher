// Sovereign lineage graph contract. No plaintext memories or vault keys are
// represented by these nodes or relationships.

CREATE CONSTRAINT ete_house_id IF NOT EXISTS
FOR (house:EteHouse) REQUIRE house.id IS UNIQUE;

CREATE CONSTRAINT ete_flow_id IF NOT EXISTS
FOR (flow:FlowState) REQUIRE flow.id IS UNIQUE;

CREATE CONSTRAINT ete_dream_id IF NOT EXISTS
FOR (dream:ThresholdDream) REQUIRE dream.id IS UNIQUE;

CREATE CONSTRAINT ete_vision_id IF NOT EXISTS
FOR (vision:VisionNode) REQUIRE vision.id IS UNIQUE;

CREATE CONSTRAINT ete_lineage_id IF NOT EXISTS
FOR (lineage:LineageRoot) REQUIRE lineage.id IS UNIQUE;

CREATE CONSTRAINT ete_vault_id IF NOT EXISTS
FOR (vault:OriginVault) REQUIRE vault.id IS UNIQUE;

// Relationships:
// (EteHouse)-[:HAS_FLOW]->(FlowState)
// (EteHouse)-[:HAS_THRESHOLD_DREAM]->(ThresholdDream)
// (EteHouse)-[:HAS_VISION]->(VisionNode)
// (EteHouse)-[:HAS_LINEAGE_ROOT]->(LineageRoot)
// (EteHouse)-[:OWNS_VAULT]->(OriginVault)
