CREATE TABLE guilds (
    id uuid PRIMARY KEY,
    owner_account_id uuid NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE RESTRICT,
    save_schema_version integer NOT NULL CHECK (save_schema_version > 0),
    revision bigint NOT NULL CHECK (revision >= 0),
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp()
);
