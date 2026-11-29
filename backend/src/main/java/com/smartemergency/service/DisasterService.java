package com.smartemergency.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartemergency.domain.AppSetting;
import com.smartemergency.domain.User;
import com.smartemergency.repo.AppSettingRepository;
import com.smartemergency.web.ApiException;
import com.smartemergency.web.Dto.DisasterStatus;

import java.time.Instant;

/**
 * Disaster Mode: declared by the administrator for a major event (earthquake, flood, explosion) with many victims.
 * While it is active every user sees a red banner with the scenario, and Smart Dispatch recommends up to
 * {@link DispatchRules#MAX_AMBULANCES_DISASTER} ambulances per incident instead of {@link DispatchRules#MAX_AMBULANCES}.
 * The state is kept in the app_setting table, so all the backend servers see the same value.
 */
@Service
public class DisasterService {
    static final String ACTIVE = "disaster_active";
    static final String SCENARIO = "disaster_scenario";
    static final String SINCE = "disaster_since";
    static final String BY = "disaster_by";

    private final AppSettingRepository settings;

    public DisasterService(AppSettingRepository settings) { this.settings = settings; }

    @Transactional(readOnly = true)
    public boolean isActive() {
        return "true".equals(value(ACTIVE));
    }

    @Transactional(readOnly = true)
    public DisasterStatus status() {
        if (!isActive()) return new DisasterStatus(false, null, null, null);
        String since = value(SINCE);
        return new DisasterStatus(true, value(SCENARIO), since != null ? Instant.parse(since) : null, value(BY));
    }

    @Transactional
    public DisasterStatus activate(User admin, String scenario) {
        String s = scenario == null ? "" : scenario.trim();
        if (s.isEmpty()) throw ApiException.badRequest("Describe the disaster scenario");
        if (isActive()) throw ApiException.conflict("Disaster mode is already active");
        put(SCENARIO, s.length() > 255 ? s.substring(0, 255) : s);
        put(SINCE, Instant.now().toString());
        put(BY, admin.getFullName());
        put(ACTIVE, "true");
        return status();
    }

    @Transactional
    public DisasterStatus deactivate() {
        if (!isActive()) throw ApiException.conflict("Disaster mode is not active");
        put(ACTIVE, "false");
        put(SCENARIO, null);
        put(SINCE, null);
        put(BY, null);
        return status();
    }

    private String value(String key) {
        return settings.findById(key).map(AppSetting::getValue).orElse(null);
    }

    private void put(String key, String value) {
        AppSetting s = settings.findById(key).orElseGet(() -> new AppSetting(key, null));
        s.setValue(value);
        settings.save(s);
    }
}
