CREATE TABLE rules_versions (
    version_id text PRIMARY KEY CHECK (version_id <> ''),
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp()
);

CREATE TABLE content_releases (
    release_id text PRIMARY KEY CHECK (release_id <> ''),
    rules_version_id text NOT NULL REFERENCES rules_versions(version_id) ON DELETE RESTRICT,
    save_schema_version integer NOT NULL CHECK (save_schema_version > 0),
    manifest jsonb NOT NULL CHECK (jsonb_typeof(manifest) = 'object'),
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp()
);

CREATE INDEX content_releases_rules_version_idx ON content_releases(rules_version_id);

CREATE TABLE content_definitions (
    kind text NOT NULL CHECK (kind <> ''),
    definition_id text NOT NULL CHECK (definition_id <> ''),
    definition_version integer NOT NULL CHECK (definition_version > 0),
    introduced_in_release_id text NOT NULL REFERENCES content_releases(release_id) ON DELETE RESTRICT,
    payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
    PRIMARY KEY (kind, definition_id, definition_version)
);

CREATE INDEX content_definitions_release_idx ON content_definitions(introduced_in_release_id);

CREATE FUNCTION reject_immutable_row_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Immutable record; append a new version or compensating entry instead.'
        USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER rules_versions_immutable BEFORE UPDATE OR DELETE ON rules_versions
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TRIGGER content_releases_immutable BEFORE UPDATE OR DELETE ON content_releases
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TRIGGER content_definitions_immutable BEFORE UPDATE OR DELETE ON content_definitions
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
