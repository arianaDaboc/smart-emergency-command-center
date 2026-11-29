-- Version 3: Disaster Mode.
-- disaster_active and disaster_scenario already exist (V1); the time and the administrator who declared it are added.
INSERT INTO app_setting(setting_key, setting_value) VALUES ('disaster_since', NULL), ('disaster_by', NULL);
