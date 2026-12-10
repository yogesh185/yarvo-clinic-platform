-- M10 Batch 1: Atomic Check-In -> Live Queue Token Issuance
CREATE OR REPLACE FUNCTION check_in_and_issue_token_tx(
    p_tenant_id UUID,
    p_appointment_id UUID,
    p_actor_user_id UUID,
    p_public_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_appt RECORD;
    v_queue RECORD;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
    v_next_token INTEGER;
    v_entry_id UUID;
BEGIN
    SELECT * INTO v_appt
    FROM appointments
    WHERE id = p_appointment_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND';
    END IF;

    IF v_appt.status <> 'confirmed' THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION';
    END IF;

    UPDATE appointments
    SET status = 'checked_in', updated_at = NOW()
    WHERE id = p_appointment_id;

    INSERT INTO appointment_status_history (
        tenant_id, appointment_id, from_status, to_status, changed_by, reason
    ) VALUES (
        p_tenant_id, p_appointment_id, 'confirmed', 'checked_in', p_actor_user_id, 'Patient checked in'
    );

    -- Find or create today's queue for this branch
    SELECT * INTO v_queue
    FROM queues
    WHERE tenant_id = p_tenant_id
      AND branch_id = v_appt.branch_id
      AND queue_date = v_today
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO queues (tenant_id, branch_id, doctor_id, queue_date, status, current_token, last_issued_token)
        VALUES (p_tenant_id, v_appt.branch_id, v_appt.doctor_id, v_today, 'active', 0, 1)
        RETURNING * INTO v_queue;
        v_next_token := 1;
    ELSE
        v_next_token := v_queue.last_issued_token + 1;
        UPDATE queues
        SET last_issued_token = v_next_token, updated_at = NOW()
        WHERE id = v_queue.id;
    END IF;

    INSERT INTO queue_entries (
        tenant_id, queue_id, appointment_id, token_number, public_token, position, status
    ) VALUES (
        p_tenant_id, v_queue.id, p_appointment_id, v_next_token, p_public_token, v_next_token, 'waiting'
    )
    RETURNING id INTO v_entry_id;

    INSERT INTO queue_events (
        tenant_id, queue_id, entry_id, event_type, token_number, actor_user_id
    ) VALUES (
        p_tenant_id, v_queue.id, v_entry_id, 'patient_checked_in', v_next_token, p_actor_user_id
    );

    RETURN jsonb_build_object(
        'id', p_appointment_id,
        'status', 'checked_in',
        'queueId', v_queue.id,
        'tokenNumber', v_next_token,
        'publicToken', p_public_token
    );
END;
$$;
