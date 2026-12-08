-- M3: Transactional Booking & Status Transition RPCs
-- Ensures book() and status transitions execute atomically in a single PostgreSQL transaction.

CREATE OR REPLACE FUNCTION book_appointment_tx(
    p_tenant_id UUID,
    p_branch_id UUID,
    p_patient_id UUID,
    p_doctor_id UUID,
    p_service_id UUID,
    p_starts_at TIMESTAMPTZ,
    p_ends_at TIMESTAMPTZ,
    p_initial_status TEXT,
    p_booking_reference TEXT,
    p_booking_source TEXT,
    p_notes TEXT,
    p_actor_user_id UUID,
    p_idempotency_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing RECORD;
    v_appointment RECORD;
    v_payload JSONB;
BEGIN
    IF p_initial_status NOT IN ('requested', 'confirmed') THEN
        RAISE EXCEPTION 'INVALID_INITIAL_STATUS';
    END IF;

    -- Check idempotency key first
    SELECT response_body INTO v_existing
    FROM idempotency_keys
    WHERE tenant_id = p_tenant_id
      AND operation = 'appointment.book'
      AND idempotency_key = p_idempotency_key
      AND expires_at > NOW();

    IF FOUND THEN
        RETURN v_existing.response_body;
    END IF;

    -- Insert appointment (protected by no_doctor_overlap exclusion constraint)
    INSERT INTO appointments (
        tenant_id, branch_id, patient_id, doctor_id, service_id,
        starts_at, ends_at, status, booking_reference, booking_source, notes
    ) VALUES (
        p_tenant_id, p_branch_id, p_patient_id, p_doctor_id, p_service_id,
        p_starts_at, p_ends_at, p_initial_status, p_booking_reference, p_booking_source, p_notes
    )
    RETURNING * INTO v_appointment;

    INSERT INTO appointment_status_history (
        tenant_id, appointment_id, from_status, to_status, changed_by, reason
    ) VALUES (
        p_tenant_id, v_appointment.id, NULL, p_initial_status, p_actor_user_id, 'Initial booking'
    );

    INSERT INTO appointment_reminders (
        tenant_id, appointment_id, channel, scheduled_at
    ) VALUES (
        p_tenant_id, v_appointment.id, 'email', p_starts_at - INTERVAL '2 hours'
    );

    v_payload := jsonb_build_object(
        'id', v_appointment.id,
        'booking_reference', v_appointment.booking_reference,
        'status', v_appointment.status,
        'starts_at', v_appointment.starts_at,
        'ends_at', v_appointment.ends_at,
        'doctor_id', v_appointment.doctor_id,
        'patient_id', v_appointment.patient_id
    );

    INSERT INTO idempotency_keys (
        tenant_id, operation, idempotency_key, response_status, response_body
    ) VALUES (
        p_tenant_id, 'appointment.book', p_idempotency_key, 201, v_payload
    );

    RETURN v_payload;
END;
$$;
