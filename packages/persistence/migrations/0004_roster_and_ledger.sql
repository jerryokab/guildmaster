ALTER TABLE guilds
    ADD COLUMN level bigint NOT NULL DEFAULT 1 CHECK (level >= 1),
    ADD COLUMN xp bigint NOT NULL DEFAULT 0 CHECK (xp >= 0),
    ADD COLUMN gold_balance bigint NOT NULL DEFAULT 0 CHECK (gold_balance >= 0);

CREATE TABLE members (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE RESTRICT,
    class_kind text GENERATED ALWAYS AS ('class'::text) STORED NOT NULL,
    class_definition_id text NOT NULL,
    class_definition_version integer NOT NULL,
    name text NOT NULL CHECK (name <> ''),
    level bigint NOT NULL CHECK (level >= 1),
    xp bigint NOT NULL CHECK (xp >= 0),
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
    dismissed_at timestamptz CHECK (dismissed_at >= created_at),
    UNIQUE (guild_id, id),
    FOREIGN KEY (class_kind, class_definition_id, class_definition_version)
        REFERENCES content_definitions(kind, definition_id, definition_version) ON DELETE RESTRICT
);

CREATE INDEX members_class_version_idx ON members(class_kind, class_definition_id, class_definition_version);

CREATE TABLE member_attributes (
    guild_id uuid NOT NULL,
    member_id uuid NOT NULL,
    attribute_id text NOT NULL,
    attribute_version integer NOT NULL,
    attribute_kind text GENERATED ALWAYS AS ('attribute'::text) STORED NOT NULL,
    base_value bigint NOT NULL CHECK (base_value >= 0),
    PRIMARY KEY (guild_id, member_id, attribute_id),
    FOREIGN KEY (guild_id, member_id) REFERENCES members(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (attribute_kind, attribute_id, attribute_version)
        REFERENCES content_definitions(kind, definition_id, definition_version) ON DELETE RESTRICT
);

CREATE INDEX member_attributes_definition_idx
    ON member_attributes(attribute_kind, attribute_id, attribute_version);

CREATE TABLE economy_ledger (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE RESTRICT,
    currency_id text NOT NULL CHECK (currency_id = 'gold'),
    amount bigint NOT NULL CHECK (amount <> 0),
    cause_type text NOT NULL CHECK (cause_type <> ''),
    cause_id uuid NOT NULL,
    grant_key text NOT NULL CHECK (grant_key <> ''),
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
    UNIQUE (guild_id, grant_key)
);

CREATE INDEX economy_ledger_history_idx ON economy_ledger(guild_id, created_at, id);

CREATE TRIGGER economy_ledger_immutable BEFORE UPDATE OR DELETE ON economy_ledger
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
