-- Version 2: real-time events, radio channel between dispatcher and crews, phone call log.

-- Every change made through the API is written here. Each server instance reads the new rows every second
-- and pushes them to its WebSocket clients, so real-time updates also work with several servers.
CREATE TABLE app_event (
    id         BIGINT IDENTITY(1,1) PRIMARY KEY,
    area       NVARCHAR(20) NOT NULL,            -- patient, dispatcher, crew, doctor, admin
    path       NVARCHAR(255) NULL,
    created_at DATETIMEOFFSET(6) NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

-- Radio channel: text messages between the dispatcher and the crews assigned to one incident.
CREATE TABLE radio_message (
    id          BIGINT IDENTITY(1,1) PRIMARY KEY,
    incident_id BIGINT NOT NULL REFERENCES incident(id),
    sender_id   BIGINT NOT NULL REFERENCES app_user(id),
    text        NVARCHAR(500) NOT NULL,
    sent_at     DATETIMEOFFSET(6) NOT NULL DEFAULT SYSDATETIMEOFFSET()
);
CREATE INDEX ix_radio_message_incident ON radio_message(incident_id, sent_at);

-- Phone calls received by the dispatch center.
CREATE TABLE phone_call (
    id             BIGINT IDENTITY(1,1) PRIMARY KEY,
    caller_name    NVARCHAR(120) NULL,
    caller_phone   NVARCHAR(20)  NOT NULL,
    address        NVARCHAR(255) NULL,
    summary        NVARCHAR(1000) NOT NULL,
    outcome        NVARCHAR(20)  NOT NULL CHECK (outcome IN ('OPEN','INCIDENT_CREATED','ADVICE_GIVEN','NO_ACTION')),
    incident_id    BIGINT NULL REFERENCES incident(id),
    received_by_id BIGINT NOT NULL REFERENCES app_user(id),
    received_at    DATETIMEOFFSET(6) NOT NULL DEFAULT SYSDATETIMEOFFSET()
);
CREATE INDEX ix_phone_call_received ON phone_call(received_at);
