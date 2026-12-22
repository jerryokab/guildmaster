CREATE TABLE board_slots (
    guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE RESTRICT,
    slot_no smallint NOT NULL CHECK (slot_no BETWEEN 1 AND 5),
    refill_at timestamptz,
    PRIMARY KEY (guild_id, slot_no)
);

CREATE TABLE mission_offers (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL,
    slot_no smallint NOT NULL,
    template_kind text GENERATED ALWAYS AS ('mission'::text) STORED NOT NULL,
    template_id text NOT NULL,
    template_version integer NOT NULL,
    content_release_id text NOT NULL REFERENCES content_releases(release_id) ON DELETE RESTRICT,
    snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
    generated_at timestamptz NOT NULL,
    start_deadline_at timestamptz CHECK (start_deadline_at > generated_at),
    status text NOT NULL CHECK (status IN ('available', 'taken', 'declined', 'expired', 'replaced')),
    UNIQUE (guild_id, id),
    FOREIGN KEY (guild_id, slot_no) REFERENCES board_slots(guild_id, slot_no) ON DELETE RESTRICT,
    FOREIGN KEY (template_kind, template_id, template_version)
        REFERENCES content_definitions(kind, definition_id, definition_version) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX mission_offers_available_slot_idx ON mission_offers(guild_id, slot_no) WHERE status = 'available';
CREATE UNIQUE INDEX mission_offers_available_urgent_idx ON mission_offers(guild_id)
    WHERE status = 'available' AND start_deadline_at IS NOT NULL;
CREATE INDEX mission_offers_deadline_idx ON mission_offers(start_deadline_at, id)
    WHERE status = 'available' AND start_deadline_at IS NOT NULL;
CREATE INDEX mission_offers_template_idx ON mission_offers(template_kind, template_id, template_version);
CREATE INDEX mission_offers_release_idx ON mission_offers(content_release_id);
CREATE INDEX mission_offers_slot_idx ON mission_offers(guild_id, slot_no);
CREATE TRIGGER mission_offers_snapshot_immutable BEFORE UPDATE OF id, guild_id, slot_no, template_id, template_version,
    content_release_id, snapshot, generated_at, start_deadline_at ON mission_offers
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
CREATE TRIGGER mission_offers_no_delete BEFORE DELETE ON mission_offers
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE mission_runs (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL,
    offer_id uuid NOT NULL,
    rules_version_id text NOT NULL REFERENCES rules_versions(version_id) ON DELETE RESTRICT,
    snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
    status text NOT NULL,
    started_at timestamptz NOT NULL,
    due_at timestamptz,
    finished_at timestamptz,
    outcome jsonb CHECK (jsonb_typeof(outcome) = 'object'),
    UNIQUE (guild_id, id),
    UNIQUE (guild_id, offer_id),
    FOREIGN KEY (guild_id, offer_id) REFERENCES mission_offers(guild_id, id) ON DELETE RESTRICT,
    CHECK (
        (status = 'active' AND due_at IS NOT NULL AND due_at >= started_at AND finished_at IS NULL AND outcome IS NULL)
        OR (status = 'awaiting_decision' AND due_at IS NULL AND finished_at IS NULL AND outcome IS NULL)
        OR (status IN ('resolved', 'cancelled') AND due_at IS NULL AND finished_at IS NOT NULL
            AND finished_at >= started_at AND (status = 'cancelled' OR outcome IS NOT NULL))
    )
);
CREATE INDEX mission_runs_rules_idx ON mission_runs(rules_version_id);
CREATE TRIGGER mission_runs_snapshot_immutable BEFORE UPDATE OF id, guild_id, offer_id, rules_version_id, snapshot, started_at ON mission_runs
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
CREATE TRIGGER mission_runs_no_delete BEFORE DELETE ON mission_runs
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE mission_participants (
    guild_id uuid NOT NULL,
    run_id uuid NOT NULL,
    member_id uuid NOT NULL,
    snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
    PRIMARY KEY (guild_id, run_id, member_id),
    FOREIGN KEY (guild_id, run_id) REFERENCES mission_runs(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (guild_id, member_id) REFERENCES members(guild_id, id) ON DELETE RESTRICT
);
CREATE INDEX mission_participants_member_idx ON mission_participants(guild_id, member_id);
CREATE TRIGGER mission_participants_immutable BEFORE UPDATE OR DELETE ON mission_participants
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE activities (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL,
    member_id uuid NOT NULL,
    source_run_id uuid,
    kind text NOT NULL CHECK (kind IN ('training', 'mission', 'recovery', 'returning')),
    status text NOT NULL,
    snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
    started_at timestamptz NOT NULL,
    due_at timestamptz,
    finished_at timestamptz,
    revision bigint NOT NULL CHECK (revision >= 0),
    UNIQUE (guild_id, id),
    FOREIGN KEY (guild_id, member_id) REFERENCES members(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (guild_id, source_run_id, member_id) REFERENCES mission_participants(guild_id, run_id, member_id) ON DELETE RESTRICT,
    CHECK ((kind = 'training' AND source_run_id IS NULL) OR (kind <> 'training' AND source_run_id IS NOT NULL)),
    CHECK (
        (status = 'active' AND due_at IS NOT NULL AND due_at >= started_at AND finished_at IS NULL)
        OR (status = 'awaiting_decision' AND kind = 'mission' AND due_at IS NULL AND finished_at IS NULL)
        OR (status IN ('completed', 'cancelled') AND due_at IS NULL AND finished_at IS NOT NULL AND finished_at >= started_at)
    )
);
CREATE UNIQUE INDEX activities_blocking_member_idx ON activities(guild_id, member_id)
    WHERE status IN ('active', 'awaiting_decision');
CREATE INDEX activities_member_idx ON activities(guild_id, member_id);
CREATE INDEX activities_participant_idx ON activities(guild_id, source_run_id, member_id);
CREATE TRIGGER activities_snapshot_immutable BEFORE UPDATE OF id, guild_id, member_id, source_run_id, kind, snapshot, started_at ON activities
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
CREATE TRIGGER activities_no_delete BEFORE DELETE ON activities
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE scheduled_events (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE RESTRICT,
    kind text NOT NULL CHECK (kind <> ''),
    activity_id uuid,
    offer_id uuid,
    slot_no smallint,
    due_at timestamptz NOT NULL,
    priority integer NOT NULL CHECK (priority >= 0),
    deduplication_key text NOT NULL CHECK (deduplication_key <> ''),
    state text NOT NULL,
    claim_token uuid,
    lease_until timestamptz,
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    processed_at timestamptz,
    payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
    UNIQUE (guild_id, deduplication_key),
    FOREIGN KEY (guild_id, activity_id) REFERENCES activities(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (guild_id, offer_id) REFERENCES mission_offers(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (guild_id, slot_no) REFERENCES board_slots(guild_id, slot_no) ON DELETE RESTRICT,
    CHECK (num_nonnulls(activity_id, offer_id, slot_no) = 1),
    CHECK (
        (state = 'pending' AND claim_token IS NULL AND lease_until IS NULL AND processed_at IS NULL)
        OR (state = 'claimed' AND claim_token IS NOT NULL AND lease_until IS NOT NULL AND attempts > 0 AND processed_at IS NULL)
        OR (state = 'processed' AND claim_token IS NULL AND lease_until IS NULL AND processed_at IS NOT NULL AND processed_at >= due_at)
    )
);
CREATE INDEX scheduled_events_due_idx ON scheduled_events(due_at, priority, id) WHERE state <> 'processed';
CREATE INDEX scheduled_events_guild_due_idx ON scheduled_events(guild_id, due_at, priority, id) WHERE state <> 'processed';
CREATE INDEX scheduled_events_lease_idx ON scheduled_events(lease_until, id) WHERE state = 'claimed';
CREATE INDEX scheduled_events_activity_idx ON scheduled_events(guild_id, activity_id);
CREATE INDEX scheduled_events_offer_idx ON scheduled_events(guild_id, offer_id);
CREATE INDEX scheduled_events_slot_idx ON scheduled_events(guild_id, slot_no);
CREATE TRIGGER scheduled_events_snapshot_immutable BEFORE UPDATE OF id, guild_id, kind, activity_id, offer_id, slot_no,
    due_at, priority, deduplication_key, payload ON scheduled_events
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
CREATE TRIGGER scheduled_events_no_delete BEFORE DELETE ON scheduled_events
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE reward_grants (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL,
    run_id uuid NOT NULL,
    recipient_member_id uuid,
    reward_type text NOT NULL CHECK (reward_type IN ('gold', 'guild_xp', 'member_xp')),
    amount bigint NOT NULL CHECK (amount > 0),
    grant_key text NOT NULL CHECK (grant_key <> ''),
    awarded_at timestamptz NOT NULL,
    UNIQUE (guild_id, grant_key),
    FOREIGN KEY (guild_id, run_id) REFERENCES mission_runs(guild_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (guild_id, run_id, recipient_member_id) REFERENCES mission_participants(guild_id, run_id, member_id) ON DELETE RESTRICT,
    CHECK ((reward_type = 'member_xp') = (recipient_member_id IS NOT NULL))
);
CREATE INDEX reward_grants_run_recipient_idx ON reward_grants(guild_id, run_id, recipient_member_id);
CREATE TRIGGER reward_grants_immutable BEFORE UPDATE OR DELETE ON reward_grants
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE mission_reports (
    id uuid PRIMARY KEY,
    guild_id uuid NOT NULL,
    run_id uuid NOT NULL,
    snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
    resolved_at timestamptz NOT NULL,
    UNIQUE (guild_id, id),
    UNIQUE (guild_id, run_id),
    FOREIGN KEY (guild_id, run_id) REFERENCES mission_runs(guild_id, id) ON DELETE RESTRICT
);
CREATE INDEX mission_reports_history_idx ON mission_reports(guild_id, resolved_at, id);
CREATE TRIGGER mission_reports_immutable BEFORE UPDATE OR DELETE ON mission_reports
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();

CREATE TABLE report_reads (
    guild_id uuid NOT NULL,
    report_id uuid NOT NULL,
    read_at timestamptz NOT NULL,
    PRIMARY KEY (guild_id, report_id),
    FOREIGN KEY (guild_id, report_id) REFERENCES mission_reports(guild_id, id) ON DELETE RESTRICT
);

CREATE TABLE command_receipts (
    id uuid PRIMARY KEY,
    account_id uuid REFERENCES accounts(id) ON DELETE RESTRICT,
    guild_id uuid REFERENCES guilds(id) ON DELETE RESTRICT,
    client_request_id text NOT NULL CHECK (client_request_id <> ''),
    command_type text NOT NULL CHECK (command_type <> ''),
    request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
    result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
    created_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
    CHECK (num_nonnulls(account_id, guild_id) = 1)
);
CREATE UNIQUE INDEX command_receipts_account_request_idx ON command_receipts(account_id, client_request_id)
    WHERE account_id IS NOT NULL;
CREATE UNIQUE INDEX command_receipts_guild_request_idx ON command_receipts(guild_id, client_request_id)
    WHERE guild_id IS NOT NULL;
CREATE TRIGGER command_receipts_immutable BEFORE UPDATE OR DELETE ON command_receipts
    FOR EACH ROW EXECUTE FUNCTION reject_immutable_row_mutation();
