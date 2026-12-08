-- M6: Live Queue Management
-- Every table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

-- 1. Queues
CREATE TABLE queues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL,
    doctor_id UUID,
    queue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'closed')),
    current_token INTEGER NOT NULL DEFAULT 0,
    last_issued_token INTEGER NOT NULL DEFAULT 0,
    avg_wait_minutes INTEGER NOT NULL DEFAULT 15,
    instructions TEXT NOT NULL DEFAULT 'Please wait in the reception area until your token is called.',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id),
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_queues_tenant_date ON queues (tenant_id, queue_date, status);
ALTER TABLE queues ENABLE ROW LEVEL SECURITY;

CREATE POLICY queues_select ON queues
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY queues_manage ON queues
    FOR ALL USING (has_permission(tenant_id, 'appointment.update'))
    WITH CHECK (has_permission(tenant_id, 'appointment.update'));

-- 2. Queue Entries
CREATE TABLE queue_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    queue_id UUID NOT NULL,
    appointment_id UUID NOT NULL,
    token_number INTEGER NOT NULL,
    public_token TEXT NOT NULL UNIQUE,
    position INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting' CHECK (
        status IN ('waiting', 'called', 'in_consultation', 'completed', 'skipped', 'absent')
    ),
    called_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id),
    UNIQUE (tenant_id, queue_id, token_number),
    FOREIGN KEY (tenant_id, queue_id) REFERENCES queues(tenant_id, id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, appointment_id) REFERENCES appointments(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_queue_entries_active ON queue_entries (tenant_id, queue_id, status, position);
CREATE INDEX idx_queue_entries_public_token ON queue_entries (public_token);
ALTER TABLE queue_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY queue_entries_select ON queue_entries
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY queue_entries_manage ON queue_entries
    FOR ALL USING (has_permission(tenant_id, 'appointment.update'))
    WITH CHECK (has_permission(tenant_id, 'appointment.update'));

-- 3. Queue Events (immutable audit trail of queue actions)
CREATE TABLE queue_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    queue_id UUID NOT NULL,
    entry_id UUID,
    event_type TEXT NOT NULL,
    token_number INTEGER,
    actor_user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, queue_id) REFERENCES queues(tenant_id, id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, entry_id) REFERENCES queue_entries(tenant_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_queue_events_tenant ON queue_events (tenant_id, queue_id, created_at DESC);
ALTER TABLE queue_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY queue_events_select ON queue_events
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY queue_events_insert ON queue_events
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'appointment.update'));

-- 4. Atomic call_next_tx RPC using SELECT ... FOR UPDATE on the queue row
CREATE OR REPLACE FUNCTION call_next_tx(
    p_tenant_id UUID,
    p_queue_id UUID,
    p_actor_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_queue RECORD;
    v_next RECORD;
BEGIN
    SELECT * INTO v_queue
    FROM queues
    WHERE id = p_queue_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'QUEUE_NOT_FOUND';
    END IF;

    IF v_queue.status = 'paused' THEN
        RAISE EXCEPTION 'QUEUE_PAUSED';
    END IF;

    IF v_queue.status = 'closed' THEN
        RAISE EXCEPTION 'QUEUE_CLOSED';
    END IF;

    SELECT * INTO v_next
    FROM queue_entries
    WHERE queue_id = p_queue_id
      AND tenant_id = p_tenant_id
      AND status = 'waiting'
    ORDER BY position ASC, token_number ASC
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'QUEUE_EMPTY';
    END IF;

    UPDATE queue_entries
    SET status = 'called', called_at = NOW(), updated_at = NOW()
    WHERE id = v_next.id;

    UPDATE queues
    SET current_token = v_next.token_number, updated_at = NOW()
    WHERE id = p_queue_id;

    INSERT INTO queue_events (tenant_id, queue_id, entry_id, event_type, token_number, actor_user_id)
    VALUES (p_tenant_id, p_queue_id, v_next.id, 'token_called', v_next.token_number, p_actor_user_id);

    RETURN jsonb_build_object(
        'queue_id', p_queue_id,
        'entry_id', v_next.id,
        'current_token', v_next.token_number,
        'status', v_queue.status
    );
END;
$$;
