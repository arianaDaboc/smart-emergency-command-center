package com.smartemergency.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartemergency.domain.*;
import com.smartemergency.repo.*;
import com.smartemergency.web.ApiException;
import com.smartemergency.web.Dto.*;

import java.util.List;

/**
 * Phone call log of the dispatch center: every call is recorded (caller, phone, address, summary) and can be
 * turned into an incident, so phone emergencies are traceable like the SOS requests.
 */
@Service
public class CallService {
    private final PhoneCallRepository calls;
    private final IncidentRepository incidents;

    public CallService(PhoneCallRepository calls, IncidentRepository incidents) {
        this.calls = calls;
        this.incidents = incidents;
    }

    @Transactional(readOnly = true)
    public List<PhoneCallView> list() {
        return calls.findTop100ByOrderByReceivedAtDesc().stream().map(this::view).toList();
    }

    @Transactional
    public PhoneCallView create(PhoneCallRequest r, User dispatcher) {
        PhoneCall c = new PhoneCall();
        c.setCallerName(blankToNull(r.callerName()));
        c.setCallerPhone(r.callerPhone().trim());
        c.setAddress(blankToNull(r.address()));
        c.setSummary(r.summary().trim());
        c.setOutcome(r.outcome() == null || r.outcome() == CallOutcome.INCIDENT_CREATED ? CallOutcome.OPEN : r.outcome());
        c.setReceivedBy(dispatcher);
        return view(calls.save(c));
    }

    /** Changes the outcome, or links the call to the incident created from it. */
    @Transactional
    public PhoneCallView update(Long id, PhoneCallUpdate r) {
        PhoneCall c = calls.findById(id).orElseThrow(() -> ApiException.notFound("Call"));
        if (r.incidentId() != null) {
            if (!incidents.existsById(r.incidentId())) throw ApiException.notFound("Incident");
            c.setIncidentId(r.incidentId());
            c.setOutcome(CallOutcome.INCIDENT_CREATED);
        } else if (r.outcome() != null) {
            if (r.outcome() == CallOutcome.INCIDENT_CREATED && c.getIncidentId() == null) {
                throw ApiException.badRequest("Create the incident from the call first");
            }
            c.setOutcome(r.outcome());
        }
        return view(calls.save(c));
    }

    private PhoneCallView view(PhoneCall c) {
        return new PhoneCallView(c.getId(), c.getCallerName(), c.getCallerPhone(), c.getAddress(), c.getSummary(),
                c.getOutcome(), c.getIncidentId(), c.getReceivedBy().getFullName(), c.getReceivedAt());
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
