package com.smartemergency.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import com.smartemergency.domain.RadioMessage;

import java.util.List;

public interface RadioMessageRepository extends JpaRepository<RadioMessage, Long> {
    List<RadioMessage> findByIncidentIdOrderBySentAtAsc(Long incidentId);
}
