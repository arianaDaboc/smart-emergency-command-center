package com.smartemergency.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartemergency.domain.*;
import com.smartemergency.repo.*;
import com.smartemergency.web.ApiException;
import com.smartemergency.web.Dto.*;

import java.util.List;

/**
 * Radio channel inside the application: text messages between the dispatcher and the crews assigned to an
 * incident. It replaces the separate radio: every message is stored, has a time and a sender, and appears
 * immediately on the other side (real-time events).
 */
@Service
public class RadioService {
    private final RadioMessageRepository messages;
    private final IncidentRepository incidents;
    private final ResourceRepository resources;
    private final AssignmentRepository assignments;

    public RadioService(RadioMessageRepository messages, IncidentRepository incidents,
                        ResourceRepository resources, AssignmentRepository assignments) {
        this.messages = messages;
        this.incidents = incidents;
        this.resources = resources;
        this.assignments = assignments;
    }

    @Transactional(readOnly = true)
    public RadioChannel channel(Long incidentId) {
        if (!incidents.existsById(incidentId)) throw ApiException.notFound("Incident");
        return new RadioChannel(incidentId, messages.findByIncidentIdOrderBySentAtAsc(incidentId).stream().map(this::view).toList());
    }

    @Transactional
    public RadioChannel send(Long incidentId, User sender, String text) {
        Incident i = incidents.findById(incidentId).orElseThrow(() -> ApiException.notFound("Incident"));
        if (!i.getStatus().isOpen()) throw ApiException.conflict("The incident is closed; the radio channel is read-only");
        RadioMessage m = new RadioMessage();
        m.setIncidentId(incidentId);
        m.setSender(sender);
        m.setText(text.trim());
        messages.save(m);
        return channel(incidentId);
    }

    /** Incident of the crew's active assignment, or null when the ambulance has no emergency. */
    @Transactional(readOnly = true)
    public Long crewIncident(User crew) {
        Resource amb = resources.findByCrewUserId(crew.getId())
                .orElseThrow(() -> ApiException.conflict("Your account is not linked to an ambulance"));
        return assignments.findFirstByResourceIdAndActiveTrue(amb.getId()).map(a -> a.getIncident().getId()).orElse(null);
    }

    private RadioMessageView view(RadioMessage m) {
        return new RadioMessageView(m.getId(), m.getIncidentId(), m.getSender().getFullName(), m.getSender().getRole(),
                m.getText(), m.getSentAt());
    }
}
