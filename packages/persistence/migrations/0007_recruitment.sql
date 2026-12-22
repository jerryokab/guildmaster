CREATE TABLE recruitment_pools (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE RESTRICT,
    epoch_start timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > epoch_start),
    content_release_id text NOT NULL REFERENCES content_releases(release_id) ON DELETE RESTRICT,
    UNIQUE (guild_id, epoch_start),
    UNIQUE (guild_id, id)
);
CREATE TABLE recruitment_candidates (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL,
    pool_id uuid NOT NULL,
    slot integer NOT NULL CHECK (slot >= 1),
    name text NOT NULL CHECK (name <> ''),
    class_kind text GENERATED ALWAYS AS ('class'::text) STORED NOT NULL,
    class_definition_id text NOT NULL,
    class_definition_version integer NOT NULL,
    level bigint NOT NULL CHECK (level >= 1),
    xp bigint NOT NULL CHECK (xp >= 0),
    base_price bigint NOT NULL CHECK (base_price >= 0),
    hired_member_id uuid,
    FOREIGN KEY (guild_id, pool_id) REFERENCES recruitment_pools(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (class_kind, class_definition_id, class_definition_version)
        REFERENCES content_definitions(kind, definition_id, definition_version) ON DELETE RESTRICT,
    FOREIGN KEY (guild_id, hired_member_id) REFERENCES members(guild_id, id) ON DELETE RESTRICT,
    UNIQUE (guild_id, id),
    UNIQUE (guild_id, pool_id, slot),
    UNIQUE (guild_id, hired_member_id)
);
CREATE TABLE recruitment_candidate_attributes (
    guild_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    attribute_id text NOT NULL,
    attribute_version integer NOT NULL,
    attribute_kind text GENERATED ALWAYS AS ('attribute'::text) STORED NOT NULL,
    base_value bigint NOT NULL CHECK (base_value >= 0),
    PRIMARY KEY (guild_id, candidate_id, attribute_id),
    FOREIGN KEY (guild_id, candidate_id) REFERENCES recruitment_candidates(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (attribute_kind, attribute_id, attribute_version)
        REFERENCES content_definitions(kind, definition_id, definition_version) ON DELETE RESTRICT
);
CREATE TRIGGER recruitment_pools_immutable BEFORE UPDATE OR DELETE ON recruitment_pools
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
CREATE TRIGGER recruitment_candidate_attributes_immutable BEFORE UPDATE OR DELETE ON recruitment_candidate_attributes
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
CREATE FUNCTION protect_recruitment_candidate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.hired_member_id IS NULL AND NEW.hired_member_id IS NOT NULL AND
           ROW(NEW.id, NEW.guild_id, NEW.pool_id, NEW.slot, NEW.name, NEW.class_definition_id,
               NEW.class_definition_version, NEW.level, NEW.xp, NEW.base_price)
           IS NOT DISTINCT FROM
           ROW(OLD.id, OLD.guild_id, OLD.pool_id, OLD.slot, OLD.name, OLD.class_definition_id,
               OLD.class_definition_version, OLD.level, OLD.xp, OLD.base_price) THEN
            RETURN NEW;
        END IF;
    END IF;
    RAISE EXCEPTION 'Immutable recruitment candidate' USING ERRCODE = '55000';
END;
$$;
CREATE TRIGGER recruitment_candidates_immutable BEFORE UPDATE OR DELETE ON recruitment_candidates
    FOR EACH ROW EXECUTE FUNCTION protect_recruitment_candidate();
