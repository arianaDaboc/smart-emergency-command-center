package com.smartemergency.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import com.smartemergency.domain.PhoneCall;

import java.util.List;

public interface PhoneCallRepository extends JpaRepository<PhoneCall, Long> {
    List<PhoneCall> findTop100ByOrderByReceivedAtDesc();
}
