CREATE TABLE accounts (
    id uuid PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp()
);

CREATE TABLE account_identities (
    issuer text NOT NULL CHECK (issuer <> ''),
    subject text NOT NULL CHECK (subject <> ''),
    account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    PRIMARY KEY (issuer, subject)
);

CREATE INDEX account_identities_account_id_idx ON account_identities(account_id);
