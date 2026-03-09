-- Users table
CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Client table
CREATE TABLE client (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    biz_no VARCHAR(12),
    type VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    tier VARCHAR(20) NOT NULL DEFAULT 'BASIC',
    ceo_name VARCHAR(100),
    contact_email VARCHAR(200),
    contact_phone VARCHAR(50),
    contract_start_date DATE,
    notes TEXT,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_client_status ON client(status);
CREATE INDEX idx_client_tier ON client(tier);
CREATE INDEX idx_client_deleted ON client(deleted);

-- WorkItem table
CREATE TABLE work_item (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    client_id BIGINT NOT NULL,
    client_name VARCHAR(200) NOT NULL,
    biz_no VARCHAR(12),
    type VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'TODO',
    assignee VARCHAR(100),
    due_date DATE,
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    tax_type VARCHAR(50),
    tax_year INT,
    tags TEXT,
    memo TEXT,
    completed_at TIMESTAMP,
    status_changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT fk_work_item_client FOREIGN KEY (client_id) REFERENCES client(id)
);

CREATE INDEX idx_work_item_client_id ON work_item(client_id);
CREATE INDEX idx_work_item_status ON work_item(status);
CREATE INDEX idx_work_item_assignee ON work_item(assignee);
CREATE INDEX idx_work_item_due_date ON work_item(due_date);
CREATE INDEX idx_work_item_updated_at ON work_item(updated_at);
CREATE INDEX idx_work_item_deleted ON work_item(deleted);
CREATE INDEX idx_work_item_client_status ON work_item(client_id, status);

-- FieldChangeLog table (Audit)
CREATE TABLE field_change_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    work_item_id BIGINT NOT NULL,
    field_name VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    changed_by VARCHAR(100),
    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    change_reason VARCHAR(500),
    CONSTRAINT fk_change_log_work_item FOREIGN KEY (work_item_id) REFERENCES work_item(id)
);

CREATE INDEX idx_change_log_work_item_date ON field_change_log(work_item_id, changed_at DESC);

-- Domain Event Dead Letter table (failure recovery)
CREATE TABLE domain_event_dead_letter (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_type VARCHAR(200) NOT NULL,
    payload TEXT NOT NULL,
    failure_reason TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at TIMESTAMP
);

-- Seed users
INSERT INTO users (name, role) VALUES ('kimtax', 'HEAD_ACCOUNTANT');
INSERT INTO users (name, role) VALUES ('parkacct', 'ACCOUNTANT');
INSERT INTO users (name, role) VALUES ('leetax', 'ACCOUNTANT');
INSERT INTO users (name, role) VALUES ('choirookie', 'TRAINEE');
